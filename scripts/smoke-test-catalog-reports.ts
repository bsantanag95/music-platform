export {};

// Smoke test del cambio add-catalog-data-reports contra Postgres REAL (el SQL que las pruebas unitarias no cubren): los
// CHECK y el único parcial de la migración 0101, los requisitos y el tope para reportar (también con envíos
// simultáneos), la cola, el cierre (permiso, aviso, doble cierre), la exportación de datos y la actualización forzada de
// un álbum y de un artista (pistas y créditos reemplazados, grabación valorada conservada, fusión y fallo sin
// escrituras). MusicBrainz está simulado: no sale a internet.
// Escribe artistas, álbumes y grabaciones sintéticos (MBID `5e0ce000-0000-4000-8000-00000ca7a0*`) y usuarios
// `smoke_cr_*`, y los borra al terminar (también si falla). Si se interrumpió, volver a correrlo (limpia antes de empezar).
// Necesita la migración 0101. Correr contra una BD de scratch:
//   ALLOW_SMOKE_ON_REAL_DB=1 npx tsx --env-file=.env scripts/smoke-test-catalog-reports.ts

import { randomUUID } from "node:crypto";
import { and, eq, inArray, like, or, sql } from "drizzle-orm";
import { assertSmokeAllowed } from "./assert-smoke-allowed";
import { runSmoke } from "./smoke-lib/run";
import { db } from "../src/db";
import {
  appUser,
  artist,
  catalogCurationAction,
  catalogReport,
  credit,
  notification,
  rating,
  recording,
  release,
  releaseGroup,
  track,
  userRole,
} from "../src/db/schema";
import { pgErrorCode } from "../src/db/errors";

assertSmokeAllowed();

const PREFIX = "5e0ce000-0000-4000-8000-00000ca7a0";
const ARTIST_A = `${PREFIX}01`;
const ARTIST_B = `${PREFIX}02`;
const ALBUM = `${PREFIX}10`;
const NEW_ALBUM = `${PREFIX}11`;
const EDITION = `${PREFIX}20`;
const REC = (n: number) => `${PREFIX}3${n}`;
const suffix = randomUUID().slice(0, 8);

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
  albumTitle: "Smoke Album",
  albumArtist: { id: ARTIST_A, name: "Smoke CR Alfa" },
  /** Grabaciones de la edición, en orden. */
  tracks: [1, 2, 3],
  artistName: "Smoke CR Alfa",
  releaseGroups: [ALBUM],
  fail: null as string | null,
  mergedInto: null as string | null,
};

const creditOf = (who: { id: string; name: string }) => [{ name: who.name, joinphrase: "", artist: who }];

function respond(url: URL): unknown {
  const path = url.pathname.replace("/ws/2", "");
  if (world.fail && path.startsWith(world.fail)) return null;
  if (path === `/release-group/${ALBUM}`) {
    return {
      id: world.mergedInto ?? ALBUM,
      title: world.albumTitle,
      "primary-type": "Album",
      "secondary-types": [],
      "first-release-date": "2021-05-04",
      "artist-credit": creditOf(world.albumArtist),
      relations: [],
    };
  }
  if (path === "/release" && url.searchParams.get("release-group") === ALBUM) {
    return {
      "release-count": 1,
      releases: [
        {
          id: EDITION,
          title: world.albumTitle,
          status: "Official",
          date: "2021-05-04",
          media: [{ position: 1, format: "CD", "track-count": world.tracks.length }],
          "release-group": { id: ALBUM, "first-release-date": "2021-05-04" },
          "label-info": [],
        },
      ],
    };
  }
  if (path === `/release/${EDITION}`) {
    return {
      id: EDITION,
      title: world.albumTitle,
      date: "2021-05-04",
      media: [
        {
          position: 1,
          tracks: world.tracks.map((n, index) => ({
            position: index + 1,
            recording: { id: REC(n), title: `Pista ${n}`, length: 200000 },
            "artist-credit": creditOf(world.albumArtist),
          })),
        },
      ],
      relations: [],
    };
  }
  if (path === "/release-group" && url.searchParams.has("artist")) {
    const own = url.searchParams.get("artist") === ARTIST_A;
    const groups = own ? world.releaseGroups : [];
    return {
      "release-group-count": groups.length,
      "release-groups": groups.map((id) => ({
        id,
        title: id === ALBUM ? world.albumTitle : "Smoke Album Nuevo",
        "primary-type": "Album",
        "secondary-types": [],
        "first-release-date": "2021-05-04",
        "artist-credit": creditOf({ id: ARTIST_A, name: world.artistName }),
        relations: [],
      })),
    };
  }
  const artistId = /^\/artist\/([^/]+)$/.exec(path)?.[1];
  if (artistId) {
    return {
      id: artistId,
      name: artistId === ARTIST_A ? world.artistName : "Smoke CR Beta",
      type: "Group",
      disambiguation: "smoke",
      "life-span": {},
      relations: [],
    };
  }
  return null;
}

async function cleanup() {
  const users = (await db.select({ id: appUser.id }).from(appUser).where(like(appUser.username, "smoke_cr_%"))).map((u) => u.id);
  if (users.length) {
    await db.delete(catalogCurationAction).where(inArray(catalogCurationAction.actorId, users));
    await db.delete(appUser).where(inArray(appUser.id, users));
  }
  const mbidLike = (column: typeof artist.mbid | typeof releaseGroup.mbid | typeof recording.mbid) =>
    sql`${column}::text LIKE ${`${PREFIX}%`}`;
  await db.delete(releaseGroup).where(mbidLike(releaseGroup.mbid));
  await db.delete(recording).where(mbidLike(recording.mbid));
  await db.delete(artist).where(mbidLike(artist.mbid));
}

runSmoke({
  name: "catalog-reports",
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

    const { createCatalogReport } = await import("../src/services/catalog-reports/create");
    const curation = await import("../src/services/catalog-reports/curation");
    const { CreateCatalogReportRequestSchema } = await import("../src/lib/api/schemas/catalog-reports");
    const { listNotificationGroups, countUnseen } = await import("../src/services/notifications/read");
    const { buildDataExport } = await import("../src/services/profiles/data-export");

    const newUser = (label: string, verified = true) => ({
      id: randomUUID(),
      username: `smoke_cr_${label}_${suffix}`,
      email: `smoke_cr_${label}_${suffix}@example.test`,
      emailVerifiedAt: verified ? new Date() : null,
    });
    const ana = newUser("ana");
    const admin = newUser("admin");
    const nuevo = newUser("sinverificar", false);
    await db.insert(appUser).values([ana, admin, nuevo]);
    await db.insert(userRole).values({ userId: admin.id, role: "admin" });

    const [alfa] = await db.insert(artist).values({ mbid: ARTIST_A, name: "Smoke CR Alfa", type: "group" }).returning();
    const [album] = await db
      .insert(releaseGroup)
      .values({ mbid: ALBUM, title: "Smoke Album", category: "studio" })
      .returning();
    await db.insert(credit).values({ artistId: alfa!.id, releaseGroupId: album!.id, position: 0, role: "primary" });
    const [edition] = await db
      .insert(release)
      .values({ mbid: EDITION, releaseGroupId: album!.id, isRepresentative: true })
      .returning();
    const recordings = await db
      .insert(recording)
      .values([1, 2, 3].map((n) => ({ mbid: REC(n), title: `Pista ${n}` })))
      .returning();
    await db
      .insert(track)
      .values(recordings.map((r, index) => ({ releaseId: edition!.id, recordingId: r.id, position: index + 1 })));
    const rated = recordings.find((r) => r.mbid === REC(2))!;
    await db.insert(rating).values({ userId: ana.id, recordingId: rated.id, stars: "4.0" });

    const request = (raw: unknown) => CreateCatalogReportRequestSchema.parse(raw);
    const target = { type: "release_group" as const, id: album!.id };

    // ----- Restricciones de la base -----
    const raw = (values: Partial<typeof catalogReport.$inferInsert>) =>
      db.insert(catalogReport).values({ reporterId: ana.id, kind: "wrong_data", ...values });
    check(
      (await constraintOf(() => raw({ releaseGroupId: album!.id, field: "genre" as never, details: "x" }))) ===
        "chk_catalog_report_field",
      "la base rechaza un campo fuera de la lista (géneros)",
    );
    check(
      (await constraintOf(() => raw({ releaseGroupId: album!.id, field: "members", details: "x" }))) ===
        "chk_catalog_report_field",
      "la base rechaza un campo de artista en un álbum",
    );
    check(
      (await constraintOf(() => raw({ kind: "missing_release", artistId: alfa!.id, proposedName: "X", proposedReleaseType: "album" }))) ===
        "chk_catalog_report_data",
      "la base exige la fuente en un disco que falta",
    );
    check(
      (await constraintOf(() =>
        raw({ releaseGroupId: album!.id, field: "title", details: "x", status: "rejected", resolutionCode: "no_evidence", resolvedAt: new Date() }),
      )) === "chk_catalog_report_resolution",
      "la base exige una nota al rechazar",
    );
    check(
      (await constraintOf(() =>
        raw({ releaseGroupId: album!.id, field: "title", details: "x", status: "resolved", resolvedAt: new Date() }),
      )) === "chk_catalog_report_resolution",
      "la base rechaza un resuelto con el código nulo",
    );
    check(
      (await constraintOf(() =>
        db.insert(notification).values({ recipientId: ana.id, kind: "catalog_report", groupKey: "x" }),
      )) === "chk_notification_catalog_report",
      "la base exige el reporte en su aviso",
    );

    // ----- Reportar -----
    const wrongTitle = request({ kind: "wrong_data", target, field: "title", details: "Es otro título" });
    check((await codeOf(() => createCatalogReport(nuevo.id, wrongTitle))) === "EMAIL_NOT_VERIFIED", "sin email verificado no se reporta");
    check((await createCatalogReport(ana.id, wrongTitle)).created, "se crea un reporte");
    check(!(await createCatalogReport(ana.id, wrongTitle)).created, "el reporte abierto no se repite");

    const missing = (title: string) =>
      request({ kind: "missing_release", artistId: alfa!.id, title, releaseType: "album", year: 2022, sourceUrl: "https://example.test/disco" });
    check((await createCatalogReport(ana.id, missing("Tres Treinta y Tres"))).created, "se reporta un disco que falta");
    check(!(await createCatalogReport(ana.id, missing("TRES treinta y trés"))).created, "el título normalizado cuenta como repetido");
    const twice = await Promise.all([
      createCatalogReport(ana.id, missing("Simultáneo")),
      createCatalogReport(ana.id, missing("Simultáneo")),
    ]);
    check(twice.filter((r) => r.created).length === 1, "dos envíos simultáneos crean un solo reporte");

    for (let n = 0; n < 7; n++) await createCatalogReport(ana.id, missing(`Relleno ${n}`));
    check((await codeOf(() => createCatalogReport(ana.id, missing("Once")))) === "CATALOG_REPORT_LIMIT", "el undécimo del día se rechaza");
    check(!(await createCatalogReport(ana.id, wrongTitle)).created, "un repetido no gasta ni choca con el tope");

    // ----- Curación -----
    check(
      (await codeOf(() => curation.listCatalogReports(ana.id, { status: "pending", page: 1 }))) === "ROLE_REQUIRED",
      "sin permiso no se ve la cola",
    );
    const queue = await curation.listCatalogReports(admin.id, { status: "pending", page: 1 });
    const mine = queue.reports.filter((r) => r.reporter.username === ana.username);
    check(mine.length === 10, "la cola lista los diez reportes");
    const first = mine.find((r) => r.kind === "wrong_data")!;
    check(first.target?.name === "Smoke Album" && first.targetArtist?.name === "Smoke CR Alfa", "la cola nombra la ficha y su artista");
    const wanted = mine.filter((r) => r.kind === "missing_release");
    check(wanted[0]!.otherOpen === wanted.length - 1, "cuenta los otros reportes abiertos de la misma ficha");

    await curation.updateCatalogReport(admin.id, first.id, { status: "on_hold", note: "Corregido en MusicBrainz" });
    check((await countUnseen(ana.id)) === 0, "poner en espera no avisa");
    const closes = await Promise.allSettled([
      curation.updateCatalogReport(admin.id, first.id, { status: "resolved", code: "corrected", note: undefined }),
      curation.updateCatalogReport(admin.id, first.id, { status: "resolved", code: "corrected", note: undefined }),
    ]);
    check(closes.filter((c) => c.status === "fulfilled").length === 1, "de dos cierres simultáneos entra uno");
    check(
      (await codeOf(() => curation.updateCatalogReport(admin.id, first.id, { status: "pending", note: undefined }))) ===
        "CATALOG_REPORT_CLOSED",
      "un reporte cerrado no se reabre",
    );
    const page = await listNotificationGroups(ana.id);
    const notice = page.groups.find((g) => g.kind === "catalog_report");
    check(
      notice?.target?.type === "catalog_report" &&
        notice.target.status === "resolved" &&
        notice.target.note === "Corregido en MusicBrainz" &&
        notice.target.entity?.name === "Smoke Album" &&
        notice.actors.length === 0,
      "quien reportó recibe un solo aviso, con la nota, la ficha y sin actor",
    );
    check(page.groups.filter((g) => g.kind === "catalog_report").length === 1 && (await countUnseen(ana.id)) === 1, "el aviso suma una vez al contador");

    await curation.updateCatalogReport(admin.id, wanted[0]!.id, { status: "duplicate", duplicateOfId: wanted[1]!.id, note: undefined });
    check(
      (await codeOf(() =>
        curation.updateCatalogReport(admin.id, wanted[1]!.id, { status: "duplicate", duplicateOfId: wanted[1]!.id, note: undefined }),
      )) === "VALIDATION_ERROR",
      "un reporte no es duplicado de sí mismo",
    );
    await createCatalogReport(admin.id, wrongTitle);
    const own = (await curation.listCatalogReports(admin.id, { status: "pending", page: 1 })).reports.find(
      (r) => r.reporter.username === admin.username,
    )!;
    await curation.updateCatalogReport(admin.id, own.id, { status: "rejected", code: "not_an_error", note: "Está bien" });
    check((await countUnseen(admin.id)) === 0, "cerrar un reporte propio no avisa");

    const exported = await buildDataExport(ana.id);
    check(exported.catalogReports.length === 10, "la descarga de datos trae los reportes propios");
    check(!JSON.stringify(exported.catalogReports).includes(admin.id), "sin nombrar a quien los cerró");

    // ----- Actualizar un álbum -----
    const titles = async () =>
      (
        await db
          .select({ mbid: recording.mbid })
          .from(track)
          .innerJoin(recording, eq(recording.id, track.recordingId))
          .where(eq(track.releaseId, edition!.id))
          .orderBy(track.position)
      ).map((r) => r.mbid);

    world.albumTitle = "Smoke Album Corregido";
    world.albumArtist = { id: ARTIST_B, name: "Smoke CR Beta" };
    world.tracks = [3, 1, 4];

    world.fail = `/release/${EDITION}`;
    check((await codeOf(() => curation.refreshFromCuration(admin.id, { target: "release_group", id: album!.id }))) !== null, "una fuente caída falla");
    const [untouched] = await db.select().from(releaseGroup).where(eq(releaseGroup.id, album!.id));
    check(untouched!.title === "Smoke Album" && (await titles()).join() === [REC(1), REC(2), REC(3)].join(), "y no escribe nada");
    world.fail = null;

    world.mergedInto = `${PREFIX}99`;
    check(
      (await codeOf(() => curation.refreshFromCuration(admin.id, { target: "release_group", id: album!.id }))) ===
        "CATALOG_REFRESH_UNAVAILABLE",
      "una fusión en la fuente no se aplica",
    );
    world.mergedInto = null;

    const refreshed = await curation.refreshFromCuration(admin.id, { target: "release_group", id: album!.id, reportId: wanted[2]!.id });
    check(
      refreshed.target === "release_group" && refreshed.titleChanged && refreshed.tracksAdded === 1 && refreshed.tracksRemoved === 1,
      "el resumen dice qué cambió",
    );
    const [updated] = await db.select().from(releaseGroup).where(eq(releaseGroup.id, album!.id));
    check(updated!.title === "Smoke Album Corregido" && updated!.firstReleaseDate === "2021-05-04", "título y fecha quedan como en la fuente");
    check((await titles()).join() === [REC(3), REC(1), REC(4)].join(), "las pistas quedan en el orden de la fuente, sin sobrantes");
    const credits = await db
      .select({ mbid: artist.mbid })
      .from(credit)
      .innerJoin(artist, eq(artist.id, credit.artistId))
      .where(eq(credit.releaseGroupId, album!.id));
    check(credits.length === 1 && credits[0]!.mbid === ARTIST_B, "la atribución a un homónimo se corrige");
    const [kept] = await db
      .select({ id: rating.id })
      .from(rating)
      .where(and(eq(rating.userId, ana.id), eq(rating.recordingId, rated.id)));
    check(Boolean(kept), "la valoración de la pista que salió se conserva");
    const again = await curation.refreshFromCuration(admin.id, { target: "release_group", id: album!.id });
    check(again.target === "release_group" && again.tracksAdded === 0 && again.tracksRemoved === 0 && !again.titleChanged, "repetir no cambia nada");
    const [open] = await db.select({ status: catalogReport.status }).from(catalogReport).where(eq(catalogReport.id, wanted[2]!.id));
    check(open!.status === "pending", "actualizar no cierra el reporte");

    // ----- Actualizar un artista -----
    await db.insert(credit).values({ artistId: alfa!.id, releaseGroupId: album!.id, position: 1, role: "featured" }).onConflictDoNothing();
    world.artistName = "Smoke CR Alfa Renombrado";
    world.releaseGroups = [ALBUM, NEW_ALBUM];
    const artistResult = await curation.refreshFromCuration(admin.id, { target: "artist", id: alfa!.id });
    check(
      artistResult.target === "artist" &&
        artistResult.profile === "updated" &&
        artistResult.discography === "updated" &&
        artistResult.wikimedia === "skipped" &&
        artistResult.added === 1,
      "el artista se actualiza y el resumen informa el disco nuevo",
    );
    const [renamed] = await db.select().from(artist).where(eq(artist.id, alfa!.id));
    check(renamed!.name === "Smoke CR Alfa Renombrado" && renamed!.disambiguation === "smoke", "el nombre se actualiza");

    const actions = await db
      .select({ action: catalogCurationAction.action })
      .from(catalogCurationAction)
      .where(or(eq(catalogCurationAction.actorId, admin.id)));
    check(
      ["status_change", "refresh_release_group", "refresh_artist"].every((a) => actions.some((row) => row.action === a)),
      "cada acción queda registrada",
    );

    await db.delete(appUser).where(eq(appUser.id, ana.id));
    const left = await db.select({ id: catalogReport.id }).from(catalogReport).where(eq(catalogReport.reporterId, ana.id));
    check(left.length === 0, "al eliminar la cuenta se borran sus reportes");

    global.fetch = realFetch;
  },
});
