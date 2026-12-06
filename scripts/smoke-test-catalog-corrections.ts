export {};

// Smoke test del cambio add-protected-catalog-corrections contra Postgres REAL: la protección vive en la base (migración
// 0107, ADR 0071), así que las pruebas unitarias no la cubren. Corrige datos de un artista, un álbum y una canción y
// comprueba que ningún camino de escritura (upsert de créditos y búsquedas, ficha, discografía, ingesta de pistas, fecha
// canónica, actualización forzada) los pisa; que lo intentado queda como "visto en la fuente"; revisar, mantener, quitar,
// cerrar un reporte corrigiendo y lo que muestran las búsquedas. MusicBrainz está simulado: no sale a internet.
// Escribe artistas, álbumes y grabaciones sintéticos (MBID `5e0ce000-0000-4000-8000-00000c0ec7*`) y usuarios
// `smoke_cc_*`, y los borra al terminar (también si falla). Si se interrumpió, volver a correrlo (limpia antes de empezar).
// Necesita la migración 0107. Correr contra una BD de scratch:
//   ALLOW_SMOKE_ON_REAL_DB=1 npx tsx --env-file=.env scripts/smoke-test-catalog-corrections.ts

import { randomUUID } from "node:crypto";
import { and, eq, inArray, like, or, sql } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import { assertSmokeAllowed } from "./assert-smoke-allowed";
import { runSmoke } from "./smoke-lib/run";
import { db } from "../src/db";
import {
  appUser,
  artist,
  catalogCorrection,
  catalogCurationAction,
  catalogReport,
  credit,
  recording,
  release,
  releaseGroup,
  track,
  userRole,
} from "../src/db/schema";
import { pgErrorCode } from "../src/db/errors";

assertSmokeAllowed();

const PREFIX = "5e0ce000-0000-4000-8000-00000c0ec7";
const ARTIST = `${PREFIX}01`;
const ALBUM = `${PREFIX}10`;
const MANUAL_SOURCE = "https://example.test/manual";
const EDITION = `${PREFIX}20`;
const REC = `${PREFIX}30`;
const suffix = randomUUID().slice(0, 8);
const SOURCE = "https://example.test/respaldo";

async function constraintOf(fn: () => Promise<unknown>): Promise<string | null> {
  try {
    await fn();
    return null;
  } catch (error) {
    const e = error as { constraint_name?: string; cause?: { constraint_name?: string } };
    return e.constraint_name ?? e.cause?.constraint_name ?? "SIN_RESTRICCION";
  }
}

async function codeOf(fn: () => Promise<unknown>): Promise<string | null> {
  try {
    await fn();
    return null;
  } catch (error) {
    return pgErrorCode(error) ?? (error as { code?: string }).code ?? "SIN_CODIGO";
  }
}

// ----- MusicBrainz simulado -----

const world = {
  artistName: "Smoke CC Alfa",
  country: "CL",
  ended: "2001",
  albumTitle: "Smoke CC Disco",
  albumType: "Album",
  albumDate: "2021-05-04",
  trackTitle: "Smoke CC Cancion",
  trackLength: 200_000,
};

const credits = () => [{ name: world.artistName, joinphrase: "", artist: { id: ARTIST, name: world.artistName } }];

const group = () => ({
  id: ALBUM,
  title: world.albumTitle,
  "primary-type": world.albumType,
  "secondary-types": [],
  "first-release-date": world.albumDate,
  "artist-credit": credits(),
  relations: [],
});

const edition = () => ({
  id: EDITION,
  title: world.albumTitle,
  status: "Official",
  date: world.albumDate,
  media: [
    {
      position: 1,
      format: "CD",
      "track-count": 1,
      tracks: [
        {
          position: 1,
          recording: { id: REC, title: world.trackTitle, length: world.trackLength },
          "artist-credit": credits(),
        },
      ],
    },
  ],
  "release-group": { id: ALBUM, title: world.albumTitle, "primary-type": world.albumType, "first-release-date": world.albumDate },
  "label-info": [],
  relations: [],
});

function respond(url: URL): unknown {
  const path = url.pathname.replace("/ws/2", "");
  if (path === `/release-group/${ALBUM}`) return group();
  if (path === "/release" && url.searchParams.get("release-group") === ALBUM) return { "release-count": 1, releases: [edition()] };
  if (path === `/release/${EDITION}`) return edition();
  if (path === "/release-group" && url.searchParams.has("artist")) return { "release-group-count": 1, "release-groups": [group()] };
  if (path === `/artist/${ARTIST}`) {
    return {
      id: ARTIST,
      name: world.artistName,
      type: "Group",
      disambiguation: "smoke",
      country: world.country,
      "begin-area": { name: "Santiago" },
      "life-span": { begin: "1990", end: world.ended, ended: true },
      relations: [],
    };
  }
  if (path === "/recording") {
    return {
      count: 1,
      recordings: [{ id: REC, title: world.trackTitle, length: world.trackLength, score: 100, "artist-credit": credits(), releases: [] }],
    };
  }
  if (path === "/artist") return { count: 0, artists: [] };
  return null;
}

async function cleanup() {
  const users = (await db.select({ id: appUser.id }).from(appUser).where(like(appUser.username, "smoke_cc_%"))).map((u) => u.id);
  const mbidLike = (column: typeof artist.mbid | typeof releaseGroup.mbid | typeof recording.mbid) =>
    sql`${column}::text LIKE ${`${PREFIX}%`}`;
  const ids = async (table: typeof artist | typeof releaseGroup | typeof recording) =>
    (await db.select({ id: table.id }).from(table).where(mbidLike(table.mbid))).map((row) => row.id);
  const [artists, albums, songs] = await Promise.all([ids(artist), ids(releaseGroup), ids(recording)]);
  const manual = (await db.select({ id: releaseGroup.id }).from(releaseGroup).where(eq(releaseGroup.sourceUrl, MANUAL_SOURCE))).map(
    (row) => row.id,
  );
  // Las correcciones retienen a las fichas (`RESTRICT`): van primero.
  const targets = [
    artists.length ? inArray(catalogCorrection.artistId, artists) : undefined,
    albums.length ? inArray(catalogCorrection.releaseGroupId, albums) : undefined,
    songs.length ? inArray(catalogCorrection.recordingId, songs) : undefined,
  ].filter((condition) => condition !== undefined);
  if (targets.length) await db.delete(catalogCorrection).where(or(...targets));
  if (users.length) {
    await db.delete(catalogCurationAction).where(inArray(catalogCurationAction.actorId, users));
    await db.delete(appUser).where(inArray(appUser.id, users));
  }
  if (manual.length) await db.delete(releaseGroup).where(inArray(releaseGroup.id, manual));
  await db.delete(releaseGroup).where(mbidLike(releaseGroup.mbid));
  await db.delete(recording).where(mbidLike(recording.mbid));
  await db.delete(artist).where(mbidLike(artist.mbid));
}

runSmoke({
  name: "catalog-corrections",
  cleanup,
  async run({ check }) {
    const realFetch = global.fetch;
    global.fetch = (async (input: RequestInfo | URL) => {
      const url = new URL(input.toString());
      if (url.hostname !== "musicbrainz.org") throw new Error(`salida inesperada a ${url.hostname}`);
      const body = respond(url);
      return body === null
        ? new Response("{}", { status: 400 })
        : new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });
    }) as typeof fetch;

    const corrections = await import("../src/services/catalog-reports/corrections");
    const curation = await import("../src/services/catalog-reports/curation");
    const { createCatalogReport } = await import("../src/services/catalog-reports/create");
    const { CreateCatalogReportRequestSchema } = await import("../src/lib/api/schemas/catalog-reports");
    const { upsertArtistFromMb } = await import("../src/services/catalog/artist-upsert");
    const { syncArtistProfileFacts } = await import("../src/services/catalog/artist-profile");
    const { syncArtistDiscography } = await import("../src/services/catalog/ingest-discography");
    const { persistCanonicalReleaseDate, writeTracks } = await import("../src/services/catalog/ingest-release");
    const { searchSongs } = await import("../src/services/catalog/search/songs");
    const { listNotificationGroups } = await import("../src/services/notifications/read");

    const newUser = (label: string) => ({
      id: randomUUID(),
      username: `smoke_cc_${label}_${suffix}`,
      email: `smoke_cc_${label}_${suffix}@example.test`,
      emailVerifiedAt: new Date(),
    });
    const ana = newUser("ana");
    const admin = newUser("admin");
    await db.insert(appUser).values([ana, admin]);
    await db.insert(userRole).values({ userId: admin.id, role: "admin" });

    const [alfa] = await db
      .insert(artist)
      .values({ mbid: ARTIST, name: "Smoke CC Alfa", type: "group", country: "CL", lifeEnd: "2001", lifeEnded: true })
      .returning();
    const [album] = await db
      .insert(releaseGroup)
      .values({ mbid: ALBUM, title: "Smoke CC Disco", category: "studio", primaryType: "Album", secondaryTypes: [], firstReleaseDate: "2021-05-04", firstReleaseYear: 2021 })
      .returning();
    const [manualAlbum] = await db
      .insert(releaseGroup)
      .values({ title: "Smoke CC Manual", category: "studio", origin: "manual", sourceUrl: MANUAL_SOURCE })
      .returning();
    await db.insert(credit).values({ artistId: alfa!.id, releaseGroupId: album!.id, position: 0, role: "primary" });
    const [ed] = await db.insert(release).values({ mbid: EDITION, releaseGroupId: album!.id, isRepresentative: true }).returning();
    const [song] = await db.insert(recording).values({ mbid: REC, title: "Smoke CC Cancion", durationSec: 200 }).returning();
    await db.insert(track).values({ releaseId: ed!.id, recordingId: song!.id, position: 1 });
    await db.insert(credit).values({ artistId: alfa!.id, recordingId: song!.id, position: 0, role: "primary" });

    const readArtist = async () => (await db.select().from(artist).where(eq(artist.id, alfa!.id)))[0]!;
    const readAlbum = async () => (await db.select().from(releaseGroup).where(eq(releaseGroup.id, album!.id)))[0]!;
    const readSong = async () => (await db.select().from(recording).where(eq(recording.id, song!.id)))[0]!;
    const active = async (field: string, column: AnyPgColumn, id: string) =>
      (
        await db
          .select()
          .from(catalogCorrection)
          .where(and(eq(column, id), eq(catalogCorrection.field, field as never), sql`${catalogCorrection.removedAt} IS NULL`))
      )[0];

    const artistRef = { type: "artist" as const, id: alfa!.id };
    const albumRef = { type: "release_group" as const, id: album!.id };
    const songRef = { type: "recording" as const, id: song!.id };
    const apply = (ref: Parameters<typeof corrections.applyCorrection>[1], field: string, value: unknown, reportId?: string) =>
      corrections.applyCorrection(admin.id, ref, field, { value, sourceUrl: SOURCE, reportId });

    // ----- Restricciones de la base -----
    const raw = (values: Partial<typeof catalogCorrection.$inferInsert>) =>
      db.insert(catalogCorrection).values({ field: "title", value: {}, replacedValue: {}, sourceUrl: SOURCE, ...values } as never);
    check(
      (await constraintOf(() => raw({ artistId: alfa!.id }))) === "chk_catalog_correction_field",
      "la base rechaza un campo que no es de la ficha",
    );
    check(
      (await constraintOf(() => raw({ releaseGroupId: album!.id, sourceUrl: "ftp://x" }))) === "chk_catalog_correction_source_url",
      "la base exige una fuente http o https",
    );

    // ----- Rechazos -----
    check(
      (await codeOf(() => corrections.applyCorrection(ana.id, albumRef, "title", { value: "x", sourceUrl: SOURCE }))) === "ROLE_REQUIRED",
      "sin permiso no se corrige",
    );
    check(
      (await codeOf(() => apply({ type: "release_group", id: manualAlbum!.id }, "title", "x"))) === "CATALOG_CORRECTION_UNAVAILABLE",
      "un disco cargado a mano no se corrige aquí",
    );
    check((await codeOf(() => apply(albumRef, "title", "Smoke CC Disco"))) === "VALIDATION_ERROR", "un valor sin cambios se rechaza");
    check((await codeOf(() => apply(albumRef, "tracklist", "x"))) === "VALIDATION_ERROR", "las canciones no se corrigen");
    check((await readAlbum()).correctedFields.length === 0, "los rechazos no marcan la ficha");

    // ----- Corregir -----
    await apply(artistRef, "name", "Smoke CC Álfa");
    await apply(artistRef, "country", "AR");
    await apply(artistRef, "life_end", { date: null, ended: false });
    await apply(albumRef, "title", "Smoke CC Disco 3:33");
    await apply(albumRef, "type", "ep");
    await apply(albumRef, "date", "2020-02-02");
    await apply(songRef, "title", "Smoke CC Corregida");
    await apply(songRef, "duration", "3:33");

    let a = await readArtist();
    let g = await readAlbum();
    let s = await readSong();
    check(a.name === "Smoke CC Álfa" && a.country === "AR" && a.lifeEnd === null && a.lifeEnded === false, "el artista muestra lo corregido");
    check(a.correctedFields.join() === "country,life_end,name", "la fila queda marcada");
    check(a.searchText?.includes("smoke cc alfa") === true, "la búsqueda indexa el nombre corregido");
    check(g.title === "Smoke CC Disco 3:33" && g.category === "single_ep" && g.primaryType === "EP" && g.firstReleaseDate === "2020-02-02", "el disco también");
    check(s.title === "Smoke CC Corregida" && s.durationSec === 213, "y la canción");

    // ----- Nada lo pisa -----
    await upsertArtistFromMb(ARTIST, world.artistName, "Group", "otra desambiguación");
    a = await readArtist();
    check(a.name === "Smoke CC Álfa" && a.disambiguation === "otra desambiguación", "el upsert de créditos conserva el nombre y actualiza lo demás");
    check((await active("name", catalogCorrection.artistId, alfa!.id))?.sourceValue?.name === "Smoke CC Alfa", "y guarda lo que dijo la fuente");

    await syncArtistProfileFacts(alfa!.id, { force: true });
    a = await readArtist();
    check(a.country === "AR" && a.lifeEnd === null && a.lifeEnded === false, "la ficha cada 30 días conserva país y fin");
    check(a.lifeBegin === "1990" && a.beginAreaName === "Santiago", "y actualiza las fechas sin corregir");

    await syncArtistDiscography(alfa!.id, { mode: "full", forceFullWalk: true, ignoreFreshness: true });
    g = await readAlbum();
    check(g.title === "Smoke CC Disco 3:33" && g.category === "single_ep" && g.secondaryTypes?.length === 0, "la discografía conserva título y tipo");

    await persistCanonicalReleaseDate(album!.id, "2019");
    g = await readAlbum();
    check(g.firstReleaseDate === "2020-02-02" && g.firstReleaseYear === 2020, "la fecha canónica no pisa la fecha");
    const seenDate = (await active("date", catalogCorrection.releaseGroupId, album!.id))?.sourceValue;
    check(seenDate?.first_release_date === null && seenDate.first_release_year === 2019, "y lo visto es solo el año que dio la fuente");

    world.trackTitle = "Smoke CC Cancion (otra)";
    world.trackLength = 250_000;
    await writeTracks(ed!.id, edition() as never);
    await writeTracks(ed!.id, edition() as never, { replace: true });
    s = await readSong();
    check(s.title === "Smoke CC Corregida" && s.durationSec === 213, "ingerir la edición conserva la canción");

    world.albumTitle = "Smoke CC Disco renombrado";
    const refreshed = await curation.refreshFromCuration(admin.id, { target: "release_group", id: album!.id });
    g = await readAlbum();
    check(
      refreshed.target === "release_group" && !refreshed.titleChanged && g.title === "Smoke CC Disco 3:33" && g.firstReleaseDate === "2020-02-02",
      "la actualización forzada del álbum respeta y no informa un cambio de título",
    );
    world.artistName = "Smoke CC Álfa";
    world.country = "PE";
    await curation.refreshFromCuration(admin.id, { target: "artist", id: alfa!.id });
    a = await readArtist();
    check(a.name === "Smoke CC Álfa" && a.country === "AR", "la actualización forzada del artista también");

    const found = await searchSongs("Smoke CC Cancion");
    const first = found.results[0];
    check(
      first?.kind === "song" && first.title === "Smoke CC Corregida" && first.durationSec === 213,
      "la búsqueda muestra la canción corregida aunque MusicBrainz diga otra cosa",
    );

    // ----- Revisar, mantener y quitar -----
    let list = await corrections.listCorrections(admin.id, { attention: false, page: 1 });
    const mine = () => list.corrections.filter((c) => [alfa!.id, album!.id, song!.id].includes(c.target.id));
    const by = (id: string, field: string) => mine().find((c) => c.target.id === id && c.field === field)!;
    check(by(alfa!.id, "name").state === "source_matches", "la fuente que pasa a coincidir se señala");
    check(by(alfa!.id, "country").state === "source_changed" && by(alfa!.id, "country").source?.value === "PE", "y la que dice otra cosa");
    check(mine()[0]!.state !== "active", "las que piden decisión van primero");
    const attention = await corrections.listCorrections(admin.id, { attention: true, page: 1 });
    check(attention.corrections.every((c) => c.state !== "active") && attention.attentionTotal === attention.total, "el filtro trae solo esas");

    await corrections.keepCorrection(admin.id, by(alfa!.id, "country").id);
    list = await corrections.listCorrections(admin.id, { attention: false, page: 1 });
    check(by(alfa!.id, "country").state === "active" && by(alfa!.id, "country").replacedValue === "PE", "mantener toma lo visto como referencia");
    check((await codeOf(() => corrections.keepCorrection(admin.id, by(alfa!.id, "country").id))) === "VALIDATION_ERROR", "sin novedad no hay nada que mantener");

    await apply(artistRef, "country", "UY");
    list = await corrections.listCorrections(admin.id, { attention: false, page: 1 });
    check(
      (await readArtist()).country === "UY" && by(alfa!.id, "country").replacedValue === "PE",
      "corregir de nuevo rige y conserva la referencia a la fuente",
    );
    const history = await db.select().from(catalogCorrection).where(and(eq(catalogCorrection.artistId, alfa!.id), eq(catalogCorrection.field, "country")));
    check(history.length === 2 && history.filter((row) => row.removedAt === null).length === 1, "la anterior queda en el historial");

    const countryId = by(alfa!.id, "country").id;
    await corrections.removeCorrection(admin.id, countryId);
    a = await readArtist();
    check(a.country === "PE" && !a.correctedFields.includes("country"), "quitar devuelve lo último visto en la fuente");
    check((await codeOf(() => corrections.removeCorrection(admin.id, countryId))) === "CATALOG_CORRECTION_NOT_FOUND", "no se quita dos veces");
    world.country = "BO";
    await syncArtistProfileFacts(alfa!.id, { force: true });
    check((await readArtist()).country === "BO", "y desde ahí vuelve a actualizarse");
    const lifeEndId = (await active("life_end", catalogCorrection.artistId, alfa!.id))!.id;
    await corrections.removeCorrection(admin.id, lifeEndId);
    a = await readArtist();
    check(a.lifeEnd === "2001" && a.lifeEnded === true, "las dos columnas de un campo vuelven juntas");

    // ----- Desde un reporte -----
    const report = async (field: string, target: { type: "artist" | "release_group"; id: string }) => {
      await createCatalogReport(ana.id, CreateCatalogReportRequestSchema.parse({ kind: "wrong_data", target, field, details: "Está mal" }));
      const [row] = await db
        .select()
        .from(catalogReport)
        .where(and(eq(catalogReport.reporterId, ana.id), eq(catalogReport.field, field as never)));
      return row!;
    };
    const places = await report("dates_place", artistRef);
    check((await codeOf(() => apply(artistRef, "name", "Otro nombre", places.id))) === "VALIDATION_ERROR", "un reporte de otro dato no sirve");
    check((await readArtist()).name === "Smoke CC Álfa", "y el dato no cambia");
    check(
      (await codeOf(() => curation.updateCatalogReport(admin.id, places.id, { status: "resolved", code: "corrected_here" as never, note: undefined }))) !== null,
      "corregido aquí no se alcanza desde el cierre genérico",
    );
    await apply(artistRef, "begin_area", "Valparaíso", places.id);
    const [closed] = await db.select().from(catalogReport).where(eq(catalogReport.id, places.id));
    check(closed!.status === "resolved" && closed!.resolutionCode === "corrected_here", "corregir desde el reporte lo cierra");
    const notice = (await listNotificationGroups(ana.id)).groups.find((item) => item.kind === "catalog_report");
    check(notice?.target?.type === "catalog_report" && notice.target.code === "corrected_here" && notice.target.entity !== null, "y avisa a quien reportó");
    check((await codeOf(() => apply(artistRef, "begin_area", "Concepción", places.id))) === "CATALOG_REPORT_CLOSED", "un reporte cerrado no se usa otra vez");

    const publicList = await corrections.publicCorrections("artist", await readArtist());
    check(publicList.map((item) => item.field).join() === "name,begin_area" && publicList.every((item) => item.sourceUrl === SOURCE), "la ficha dice qué se corrigió y su fuente");

    const actions = await db.select().from(catalogCurationAction).where(eq(catalogCurationAction.actorId, admin.id));
    check(
      ["apply_correction", "keep_correction", "remove_correction"].every((name) => actions.some((row) => row.action === name)) &&
        actions.some((row) => row.action === "apply_correction" && row.recordingId === song!.id),
      "cada acción queda registrada, también las de canciones",
    );
    check(
      (await codeOf(() => db.delete(recording).where(eq(recording.id, song!.id)))) !== null,
      "una ficha con correcciones no se borra",
    );

    global.fetch = realFetch;
  },
});
