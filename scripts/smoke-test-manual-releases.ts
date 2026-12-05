export {};

// Smoke test del cambio add-manual-releases contra Postgres REAL: los CHECK de la migración 0104, el alta de un disco a
// mano (sin salir a la fuente), la edición que conserva las canciones valoradas, borrar y ocultar, el cierre de un
// "Falta un disco" con el disco creado, que la sincronización no lo toque, las coincidencias y la vinculación con
// MusicBrainz (vista previa sin escrituras, homónimo, ficha duplicada con y sin contenido, fallo de la actualización).
// MusicBrainz está simulado: no sale a internet.
// Escribe artistas y discos sintéticos (MBID `5e0ce000-0000-4000-8000-00000da7a0*` y los discos acreditados a esos
// artistas) y usuarios `smoke_mr_*`, y los borra al terminar (también si falla). Si se interrumpió, volver a correrlo
// (limpia antes de empezar). Necesita la migración 0104. Correr contra una BD de scratch:
//   ALLOW_SMOKE_ON_REAL_DB=1 npx tsx --env-file=.env scripts/smoke-test-manual-releases.ts

import { randomUUID } from "node:crypto";
import { and, asc, eq, inArray, like, sql } from "drizzle-orm";
import { assertSmokeAllowed } from "./assert-smoke-allowed";
import { runSmoke } from "./smoke-lib/run";
import { db } from "../src/db";
import { pgConstraintName } from "../src/db/errors";
import {
  appUser,
  artist,
  catalogCurationAction,
  catalogReport,
  credit,
  rating,
  recording,
  release,
  releaseGroup,
  track,
  userRole,
} from "../src/db/schema";

assertSmokeAllowed();

const PREFIX = "5e0ce000-0000-4000-8000-00000da7a0";
const ARTIST = `${PREFIX}01`;
const OTHER_ARTIST = `${PREFIX}02`;
const LINK_ALBUM = `${PREFIX}10`;
const LINK_EDITION = `${PREFIX}20`;
const REC = (n: number) => `${PREFIX}3${n}`;
const suffix = randomUUID().slice(0, 8);

async function constraintOf(fn: () => Promise<unknown>): Promise<string | null> {
  try {
    await fn();
    return null;
  } catch (error) {
    return pgConstraintName(error) ?? "SIN_RESTRICCION";
  }
}

async function codeOf(fn: () => Promise<unknown>): Promise<string | null> {
  try {
    await fn();
    return null;
  } catch (error) {
    return (error as { code?: string }).code ?? "SIN_CODIGO";
  }
}

// ----- MusicBrainz simulado -----

const world = {
  linkArtist: ARTIST,
  /** Grabaciones de la edición de la fuente: [número, título]. */
  tracks: [[1, "Uno"], [2, "Dos"], [4, "Cuatro"]] as [number, string][],
  /** Si es un número, cuántas lecturas del release-group se admiten antes de fallar. */
  groupReadsLeft: null as number | null,
  requests: 0,
};

const creditOf = (id: string) => [{ name: "Smoke MR", joinphrase: "", artist: { id, name: "Smoke MR" } }];

function respond(url: URL): unknown {
  const path = url.pathname.replace("/ws/2", "");
  if (path === `/release-group/${LINK_ALBUM}`) {
    if (world.groupReadsLeft !== null && world.groupReadsLeft-- <= 0) return null;
    return {
      id: LINK_ALBUM,
      title: "Tres Treinta y Tres",
      "primary-type": "Album",
      "secondary-types": [],
      "first-release-date": "2021-06-11",
      "artist-credit": creditOf(world.linkArtist),
      relations: [],
    };
  }
  if (path === "/release" && url.searchParams.get("release-group") === LINK_ALBUM) {
    return {
      "release-count": 1,
      releases: [
        {
          id: LINK_EDITION,
          title: "Tres Treinta y Tres",
          status: "Official",
          date: "2021-06-11",
          media: [{ position: 1, format: "CD", "track-count": world.tracks.length }],
          "release-group": { id: LINK_ALBUM, "first-release-date": "2021-06-11" },
          "label-info": [],
        },
      ],
    };
  }
  if (path === `/release/${LINK_EDITION}`) {
    return {
      id: LINK_EDITION,
      title: "Tres Treinta y Tres",
      date: "2021-06-11",
      media: [
        {
          position: 1,
          tracks: world.tracks.map(([n, title], index) => ({
            position: index + 1,
            recording: { id: REC(n), title, length: 180000 },
            "artist-credit": creditOf(ARTIST),
          })),
        },
      ],
      relations: [],
    };
  }
  if (path === "/release-group" && url.searchParams.get("artist") === ARTIST) {
    return {
      "release-group-count": 1,
      "release-groups": [
        {
          id: LINK_ALBUM,
          title: "Tres Treinta y Tres",
          "primary-type": "Album",
          "secondary-types": [],
          "first-release-date": "2021-06-11",
          "artist-credit": creditOf(ARTIST),
          relations: [],
        },
      ],
    };
  }
  const artistId = /^\/artist\/([^/]+)$/.exec(path)?.[1];
  if (artistId) return { id: artistId, name: "Smoke MR", type: "Person", "life-span": {}, relations: [] };
  return null;
}

async function cleanup() {
  const users = (await db.select({ id: appUser.id }).from(appUser).where(like(appUser.username, "smoke_mr_%"))).map((u) => u.id);
  if (users.length) {
    await db.delete(catalogCurationAction).where(inArray(catalogCurationAction.actorId, users));
    await db.delete(appUser).where(inArray(appUser.id, users));
  }
  const artists = (await db.select({ id: artist.id }).from(artist).where(sql`${artist.mbid}::text LIKE ${`${PREFIX}%`}`)).map((a) => a.id);
  if (artists.length === 0) return;
  const credits = await db
    .select({ rg: credit.releaseGroupId, rec: credit.recordingId })
    .from(credit)
    .where(inArray(credit.artistId, artists));
  const groups = [...new Set(credits.flatMap((c) => c.rg ?? []))];
  const recordings = [...new Set(credits.flatMap((c) => c.rec ?? []))];
  if (groups.length) await db.delete(releaseGroup).where(inArray(releaseGroup.id, groups));
  await db.delete(releaseGroup).where(sql`${releaseGroup.mbid}::text LIKE ${`${PREFIX}%`}`);
  if (recordings.length) await db.delete(recording).where(inArray(recording.id, recordings));
  await db.delete(recording).where(sql`${recording.mbid}::text LIKE ${`${PREFIX}%`}`);
  await db.delete(artist).where(inArray(artist.id, artists));
}

runSmoke({
  name: "manual-releases",
  cleanup,
  async run({ check }) {
    global.fetch = (async (input: RequestInfo | URL) => {
      const url = new URL(input.toString());
      if (url.hostname !== "musicbrainz.org") throw new Error(`salida inesperada a ${url.hostname}`);
      world.requests++;
      const body = respond(url);
      return body === null
        ? new Response("{}", { status: 400 })
        : new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });
    }) as typeof fetch;

    const manual = await import("../src/services/catalog/manual-releases");
    const linking = await import("../src/services/catalog/manual-release-linking");
    const curation = await import("../src/services/catalog-reports/curation");
    const { createCatalogReport } = await import("../src/services/catalog-reports/create");
    const { getAlbumDetail } = await import("../src/services/catalog/album-detail");
    const { findOrIngestTracklist } = await import("../src/services/catalog/ingest-release");
    const { readArtistDiscography } = await import("../src/services/catalog/ingest-discography");
    const { listNotificationGroups } = await import("../src/services/notifications/read");
    const { CreateManualReleaseRequestSchema, UpdateManualReleaseRequestSchema } = await import(
      "../src/lib/api/schemas/manual-releases"
    );
    const { CreateCatalogReportRequestSchema } = await import("../src/lib/api/schemas/catalog-reports");

    const newUser = (label: string) => ({
      id: randomUUID(),
      username: `smoke_mr_${label}_${suffix}`,
      email: `smoke_mr_${label}_${suffix}@example.test`,
      emailVerifiedAt: new Date(),
    });
    const ana = newUser("ana");
    const admin = newUser("admin");
    await db.insert(appUser).values([ana, admin]);
    await db.insert(userRole).values({ userId: admin.id, role: "admin" });
    const [singer] = await db
      .insert(artist)
      .values({ mbid: ARTIST, name: "Smoke MR", type: "person", discographySyncedAt: new Date(), discographyCompleteAt: new Date() })
      .returning();
    await db.insert(artist).values({ mbid: OTHER_ARTIST, name: "Smoke MR Homónimo", type: "person" });

    // ----- Restricciones -----
    check(
      (await constraintOf(() => db.insert(releaseGroup).values({ title: "x", category: "studio", origin: "manual" }))) ===
        "chk_release_group_manual",
      "un disco manual exige la fuente",
    );
    check(
      (await constraintOf(() =>
        db.insert(releaseGroup).values({ title: "x", category: "studio", origin: "manual", mbid: randomUUID(), sourceUrl: "https://x.test" }),
      )) === "chk_release_group_manual",
      "y no puede tener identificador de MusicBrainz",
    );
    check(
      (await constraintOf(() => db.insert(releaseGroup).values({ title: "x", category: "studio", origin: "otro" as never }))) ===
        "chk_release_group_origin",
      "el origen es de la lista",
    );
    check(
      (await constraintOf(() =>
        db.insert(catalogReport).values({
          reporterId: ana.id, kind: "wrong_data", artistId: singer!.id, field: "name", details: "x",
          status: "resolved", resolutionCode: "added_manually", resolvedAt: new Date(),
        }),
      )) === "chk_catalog_report_added_manually",
      "«agregado a mano» solo cierra un disco que falta",
    );

    // ----- Alta -----
    const fields = (title: string, titles: string[]) => ({
      artistId: singer!.id,
      title,
      releaseType: "album" as const,
      date: "2021",
      sourceUrl: "https://example.test/disco",
      tracks: titles.map((t) => ({ title: t, durationSec: 100 })),
    });
    const create = (title: string, titles: string[], extra: object = {}) =>
      manual.createManualRelease(admin.id, CreateManualReleaseRequestSchema.parse({ ...fields(title, titles), ...extra }));

    check(
      (await codeOf(() => manual.createManualRelease(ana.id, CreateManualReleaseRequestSchema.parse(fields("No", ["a"]))))) === "ROLE_REQUIRED",
      "sin permiso no se carga un disco",
    );
    const first = await create("Tres Treinta y Tres", ["Uno", "Dos", "Tres"]);
    check(first.created, "se crea el disco");
    const albumId = first.created ? first.id : "";
    const again = await create("tres treinta y trés", ["Uno"]);
    check(!again.created && again.duplicate.id === albumId, "avisa si ya hay uno con ese título");
    const other = await create("Tres Treinta y Tres", ["Sola"], { confirmDuplicate: true });
    check(other.created, "confirmado, se crea el otro");

    world.requests = 0;
    const detail = await getAlbumDetail(albumId);
    check(
      detail.kind === "ok" && detail.detail.tracks.map((t) => t.title).join() === "Uno,Dos,Tres" && detail.detail.primaryArtist?.id === singer!.id,
      "la página del disco trae su lista y su artista",
    );
    check(world.requests === 0, "sin consultar MusicBrainz");
    check((await readArtistDiscography(singer!.id)).some((row) => row.id === albumId), "aparece en la discografía");

    // ----- Edición, borrar y ocultar -----
    const tracksOf = async (id: string) =>
      db
        .select({ id: recording.id, title: recording.title, mbid: recording.mbid })
        .from(track)
        .innerJoin(release, eq(release.id, track.releaseId))
        .innerJoin(recording, eq(recording.id, track.recordingId))
        .where(and(eq(release.releaseGroupId, id), eq(release.isRepresentative, true)))
        .orderBy(asc(track.position));
    const before = await tracksOf(albumId);
    const rated = before[1]!;
    await db.insert(rating).values({ userId: ana.id, recordingId: rated.id, stars: "4.0" });
    await db.insert(rating).values({ userId: ana.id, releaseGroupId: albumId, stars: "5.0" });

    const update = (titles: string[]) =>
      manual.updateManualRelease(admin.id, albumId, UpdateManualReleaseRequestSchema.parse(fields("Tres Treinta y Tres", titles)));
    await update(["Tres", "Nueva", "Uno"]);
    const afterRemove = await tracksOf(albumId);
    check(afterRemove.map((t) => t.title).join() === "Tres,Nueva,Uno", "la edición reordena, agrega y quita");
    check(afterRemove[2]!.id === before[0]!.id && afterRemove[0]!.id === before[2]!.id, "las que siguen conservan su ficha");
    const [kept] = await db.select({ id: recording.id }).from(recording).where(eq(recording.id, rated.id));
    check(Boolean(kept), "la canción valorada que sale conserva su ficha");
    await update(["Uno", "Dos", "Tres"]);
    const [orphan] = await db.select({ id: recording.id }).from(recording).where(eq(recording.id, afterRemove[1]!.id));
    check(!orphan, "una quitada sin contenido se borra");

    check((await codeOf(() => manual.deleteManualRelease(admin.id, albumId))) === "MANUAL_RELEASE_HAS_CONTENT", "con valoraciones no se borra");
    check((await tracksOf(albumId)).length === 3, "y queda intacto");
    await manual.setManualReleaseHidden(admin.id, albumId, true);
    check(!(await readArtistDiscography(singer!.id)).some((row) => row.id === albumId), "oculto sale de la discografía");
    await manual.setManualReleaseHidden(admin.id, albumId, false);
    const otherId = other.created ? other.id : "";
    const otherRecording = (await tracksOf(otherId))[0]!.id;
    await manual.deleteManualRelease(admin.id, otherId);
    const [goneGroup] = await db.select({ id: releaseGroup.id }).from(releaseGroup).where(eq(releaseGroup.id, otherId));
    const [goneRecording] = await db.select({ id: recording.id }).from(recording).where(eq(recording.id, otherRecording));
    check(!goneGroup && !goneRecording, "sin contenido se borra con sus canciones");

    // ----- Cierre de un "Falta un disco" -----
    await createCatalogReport(
      ana.id,
      CreateCatalogReportRequestSchema.parse({
        kind: "missing_release", artistId: singer!.id, title: "Tres Treinta y Tres", releaseType: "album", sourceUrl: "https://example.test/d",
      }),
    );
    const queued = (await curation.listCatalogReports(admin.id, { status: "pending", page: 1 })).reports.find(
      (r) => r.reporter.username === ana.username,
    )!;
    check(queued.manualReleases.some((r) => r.id === albumId), "la cola ofrece el disco cargado para cerrar");
    check(
      (await codeOf(() => curation.updateCatalogReport(admin.id, queued.id, { status: "resolved", code: "added_manually", note: undefined }))) ===
        "VALIDATION_ERROR",
      "no se cierra como agregado sin decir cuál",
    );
    await curation.updateCatalogReport(admin.id, queued.id, {
      status: "resolved", code: "added_manually", note: undefined, resultReleaseGroupId: albumId,
    });
    const notice = (await listNotificationGroups(ana.id)).groups.find((g) => g.kind === "catalog_report");
    check(
      notice?.target?.type === "catalog_report" && notice.target.entity?.id === albumId && notice.target.entity.type === "release_group",
      "el aviso lleva al disco creado",
    );

    // ----- La sincronización no lo toca y aparece la coincidencia -----
    const synced = await curation.refreshFromCuration(admin.id, { target: "artist", id: singer!.id });
    const [afterSync] = await db.select().from(releaseGroup).where(eq(releaseGroup.id, albumId));
    check(synced.target === "artist" && afterSync!.discographyUnlistedAt === null && afterSync!.origin === "manual", "la sincronización no toca el disco manual");
    check(
      (await codeOf(() => curation.refreshFromCuration(admin.id, { target: "release_group", id: albumId }))) === "CATALOG_REFRESH_UNAVAILABLE",
      "un disco manual no se actualiza desde la fuente",
    );
    const [duplicate] = await db.select().from(releaseGroup).where(eq(releaseGroup.mbid, LINK_ALBUM));
    const candidates = async () => (await linking.listLinkCandidates(admin.id)).filter((c) => c.manual.id === albumId);
    check((await candidates())[0]?.candidate.id === duplicate!.id, "la cola muestra la coincidencia");
    await linking.dismissLinkCandidate(admin.id, albumId, duplicate!.id);
    check((await candidates()).length === 0, "descartada no vuelve");

    // La visita a la ficha duplicada ingiere su lista.
    await findOrIngestTracklist(duplicate!.id, LINK_ALBUM);
    check((await tracksOf(duplicate!.id)).length === 3, "la ficha duplicada tiene su lista");

    // ----- Vinculación -----
    const url = `https://musicbrainz.org/release-group/${LINK_ALBUM}`;
    check((await codeOf(() => linking.previewLink(admin.id, albumId, "https://example.test/x"))) === "VALIDATION_ERROR", "otro enlace no sirve");
    world.linkArtist = OTHER_ARTIST;
    check((await codeOf(() => linking.previewLink(admin.id, albumId, url))) === "MANUAL_LINK_ARTIST_MISMATCH", "el disco de un homónimo no se vincula");
    world.linkArtist = ARTIST;

    await db.insert(rating).values({ userId: ana.id, releaseGroupId: duplicate!.id, stars: "3.0" });
    const blocked = await linking.previewLink(admin.id, albumId, url);
    check(blocked.blocked, "la vista previa dice que la otra ficha tiene contenido");
    check((await codeOf(() => linking.linkManualRelease(admin.id, albumId, LINK_ALBUM))) === "MANUAL_LINK_HAS_CONTENT", "y no se puede vincular");
    await db.delete(rating).where(and(eq(rating.userId, ana.id), eq(rating.releaseGroupId, duplicate!.id)));

    const preview = await linking.previewLink(admin.id, albumId, url);
    check(
      !preview.blocked && preview.duplicate?.id === duplicate!.id && preview.manual.map((m) => `${m.title}:${m.pair}:${m.conflict}`).join() ===
        "Uno:0:false,Dos:1:false,Tres:2:false",
      "la vista previa empareja por título y por posición",
    );
    const [untouched] = await db.select().from(releaseGroup).where(eq(releaseGroup.id, albumId));
    const [stillThere] = await db.select({ id: releaseGroup.id }).from(releaseGroup).where(eq(releaseGroup.id, duplicate!.id));
    check(untouched!.origin === "manual" && untouched!.mbid === null && Boolean(stillThere), "sin escribir nada");

    // "Tres" ya no tiene pareja: la fuente lista "Cuatro" en otro orden.
    world.tracks = [[2, "Dos"], [1, "Uno"], [4, "Cuatro"], [5, "Cinco"]];
    const manualIds = await tracksOf(albumId);
    // La actualización posterior falla: falla la segunda lectura del release-group.
    world.groupReadsLeft = 1;
    const linked = await linking.linkManualRelease(admin.id, albumId, url);
    check(linked.ok && !linked.refreshed, "vincula aunque la actualización falle");
    check((await tracksOf(albumId)).length === 3, "y sigue mostrando su lista");
    world.groupReadsLeft = null;
    await curation.refreshFromCuration(admin.id, { target: "release_group", id: albumId });

    const [final] = await db.select().from(releaseGroup).where(eq(releaseGroup.id, albumId));
    check(final!.mbid === LINK_ALBUM && final!.origin === "musicbrainz", "la ficha conserva su id y toma el de la fuente");
    const finalTracks = await tracksOf(albumId);
    check(finalTracks.map((t) => t.title).join() === "Dos,Uno,Cuatro,Cinco", "la lista viene de la fuente, sin repetir");
    check(
      finalTracks[0]!.id === manualIds[1]!.id && finalTracks[1]!.id === manualIds[0]!.id && finalTracks[0]!.mbid === REC(2),
      "las canciones emparejadas conservan su ficha",
    );
    const releases = await db.select({ mbid: release.mbid }).from(release).where(eq(release.releaseGroupId, albumId));
    check(releases.length === 1 && releases[0]!.mbid === LINK_EDITION, "la edición cargada a mano se reemplaza");
    const [dup] = await db.select({ id: releaseGroup.id }).from(releaseGroup).where(eq(releaseGroup.id, duplicate!.id));
    check(!dup, "queda una sola ficha");
    const [unpaired] = await db.select({ id: recording.id }).from(recording).where(eq(recording.id, manualIds[2]!.id));
    check(Boolean(unpaired), "la canción sin pareja conserva su ficha");
    const ratings = await db.select({ id: rating.id }).from(rating).where(eq(rating.userId, ana.id));
    check(ratings.length === 2, "las valoraciones siguen en el disco y la canción");
    check((await codeOf(() => manual.updateManualRelease(admin.id, albumId, UpdateManualReleaseRequestSchema.parse(fields("x", ["a"]))))) === "MANUAL_RELEASE_NOT_MANUAL", "vinculado ya no se edita a mano");

    const actions = (await db.select({ action: catalogCurationAction.action }).from(catalogCurationAction).where(eq(catalogCurationAction.actorId, admin.id))).map((a) => a.action);
    check(
      ["create_manual_release", "edit_manual_release", "hide_manual_release", "delete_manual_release", "dismiss_link_candidate", "link_manual_release"].every((a) => actions.includes(a as never)),
      "cada acción queda registrada",
    );
  },
});
