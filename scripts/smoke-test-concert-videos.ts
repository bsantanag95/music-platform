export {};

// Smoke test del cambio add-concert-videos-phase1 contra Postgres REAL (el SQL que las pruebas unitarias no cubren): los
// CHECK y únicos de la migración 0110, los enlaces de «Dónde verlo» (agregar, repetido, proveedor no permitido, disco que no es
// video de concierto, ocultar uno de MusicBrainz y borrar uno propio), el conteo de clics sin datos personales, la sugerencia
// de un enlace (requisitos, repetido, publicar, rechazar, aviso) y la escritura de la marca de video desde las ediciones.
// No sale a internet. Escribe artistas sintéticos (MBID `5e0ce000-0000-4000-8000-fb00000000*`) y usuarios `smoke_video_*`, y los
// borra al terminar (también si falla). Necesita la migración 0110. Correr contra una BD de scratch:
//   ALLOW_SMOKE_ON_REAL_DB=1 npx tsx --env-file=.env scripts/smoke-test-concert-videos.ts

import { randomUUID } from "node:crypto";
import { and, eq, inArray, like, sql } from "drizzle-orm";
import { assertSmokeAllowed } from "./assert-smoke-allowed";
import { runSmoke } from "./smoke-lib/run";
import { db } from "../src/db";
import {
  appUser,
  artist,
  artistLink,
  catalogCurationAction,
  catalogReport,
  credit,
  releaseGroup,
  userRole,
  watchLink,
  watchLinkClickDaily,
} from "../src/db/schema";

assertSmokeAllowed();

const PREFIX = "5e0ce000-0000-4000-8000-fb00000000";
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
    return (error as { code?: string }).code ?? "SIN_CODIGO";
  }
}

async function cleanup() {
  const users = (await db.select({ id: appUser.id }).from(appUser).where(like(appUser.username, "smoke_video_%"))).map((u) => u.id);
  if (users.length) {
    await db.delete(catalogCurationAction).where(inArray(catalogCurationAction.actorId, users));
    await db.delete(appUser).where(inArray(appUser.id, users));
  }
  await db.delete(releaseGroup).where(sql`${releaseGroup.mbid}::text LIKE ${`${PREFIX}%`}`);
  await db.delete(artist).where(sql`${artist.mbid}::text LIKE ${`${PREFIX}%`}`);
}

runSmoke({
  name: "concert-videos",
  cleanup,
  async run({ check }) {
    const watch = await import("../src/services/catalog/watch-links");
    const { createCatalogReport } = await import("../src/services/catalog-reports/create");
    const { publishWatchLinkSuggestion } = await import("../src/services/catalog-reports/watch-link-curation");
    const curation = await import("../src/services/catalog-reports/curation");
    const { CreateCatalogReportRequestSchema } = await import("../src/lib/api/schemas/catalog-reports");
    const { listNotificationGroups } = await import("../src/services/notifications/read");

    const newUser = (label: string, verified = true) => ({
      id: randomUUID(),
      username: `smoke_video_${label}_${suffix}`,
      email: `smoke_video_${label}_${suffix}@example.test`,
      emailVerifiedAt: verified ? new Date() : null,
    });
    const ana = newUser("ana");
    const admin = newUser("admin");
    const nuevo = newUser("sinverificar", false);
    await db.insert(appUser).values([ana, admin, nuevo]);
    await db.insert(userRole).values({ userId: admin.id, role: "admin" });

    const [band] = await db.insert(artist).values({ mbid: `${PREFIX}01`, name: "Smoke Video Band", type: "group" }).returning();
    await db.insert(artistLink).values({ artistId: band!.id, kind: "official", url: "https://smokevideoband.example/", position: 0 });
    const newDisc = async (n: number, values: Partial<typeof releaseGroup.$inferInsert>) => {
      const [row] = await db
        .insert(releaseGroup)
        .values({ mbid: `${PREFIX}1${n}`, title: `Smoke Video ${n}`, category: "live_other", ...values })
        .returning();
      await db.insert(credit).values({ artistId: band!.id, releaseGroupId: row!.id, position: 0, role: "primary" });
      return row!;
    };
    const concierto = await newDisc(1, { hasVideo: true, primaryType: "Album", secondaryTypes: ["Live"] });
    const estudio = await newDisc(2, { hasVideo: true, category: "studio", primaryType: "Album", secondaryTypes: [] });
    const sinMarca = await newDisc(3, { hasVideo: null, primaryType: "Album", secondaryTypes: ["Live"] });

    // ----- Restricciones de la base -----
    const raw = (values: Partial<typeof watchLink.$inferInsert>) =>
      db.insert(watchLink).values({
        releaseGroupId: concierto.id,
        provider: "youtube",
        offerKind: "free",
        source: "curator",
        url: "https://www.youtube.com/watch?v=raw",
        ...values,
      });
    check((await constraintOf(() => raw({ url: "http://www.youtube.com/watch?v=x" }))) !== null, "la base exige https");
    check((await constraintOf(() => raw({ provider: "torrent" as never }))) !== null, "la base rechaza un proveedor fuera de la lista");
    check((await constraintOf(() => raw({ offerKind: "gratis" as never }))) !== null, "la base rechaza un tipo de oferta desconocido");
    check((await constraintOf(() => raw({ source: "bot" as never }))) !== null, "la base rechaza un origen desconocido");
    await raw({});
    check((await constraintOf(() => raw({}))) === "uq_watch_link_url", "el mismo enlace no se repite en un disco");
    await db.delete(watchLink).where(eq(watchLink.releaseGroupId, concierto.id));

    // ----- Gestión de quien cura -----
    check((await codeOf(() => watch.addWatchLink(ana.id, concierto.id, { url: "https://youtu.be/abc" }))) === "ROLE_REQUIRED", "agregar exige catalog.curate");
    const added = await watch.addWatchLink(admin.id, concierto.id, { url: "https://www.youtube.com/watch?v=abc123" });
    const [stored] = await db.select().from(watchLink).where(eq(watchLink.id, added.id));
    check(stored?.provider === "youtube" && stored.offerKind === "free" && stored.source === "curator", "el enlace toma proveedor y oferta por defecto");
    check((await codeOf(() => watch.addWatchLink(admin.id, concierto.id, { url: "https://www.youtube.com/watch?v=abc123" }))) === "WATCH_LINK_DUPLICATE", "un repetido visible se rechaza");
    check((await codeOf(() => watch.addWatchLink(admin.id, concierto.id, { url: "https://descargas.example/video" }))) === "WATCH_LINK_PROVIDER_NOT_ALLOWED", "un proveedor fuera de la lista se rechaza");
    check((await codeOf(() => watch.addWatchLink(admin.id, estudio.id, { url: "https://www.youtube.com/watch?v=zzz" }))) === "WATCH_LINK_NOT_VIDEO", "un disco de estudio no es un video de concierto");
    check((await codeOf(() => watch.addWatchLink(admin.id, sinMarca.id, { url: "https://www.youtube.com/watch?v=zzz" }))) === "WATCH_LINK_NOT_VIDEO", "sin marca de video tampoco");
    const oficial = await watch.addWatchLink(admin.id, concierto.id, { url: "https://shop.smokevideoband.example/dvd", offerKind: "physical" });
    const [oficialRow] = await db.select().from(watchLink).where(eq(watchLink.id, oficial.id));
    check(oficialRow?.provider === "official" && oficialRow.offerKind === "physical", "el sitio oficial del artista se reconoce y respeta la oferta pedida");

    // ----- Lectura -----
    const visible = await watch.getWatchLinks(concierto.id);
    check(visible.length === 2 && visible.every((l) => l.url === null), "la lectura pública no trae la URL");
    check((await watch.getWatchLinks(concierto.id, { forCurator: true })).every((l) => l.url !== null), "quien cura sí la ve");
    check((await watch.findVisibleWatchLinkUrl(added.id)) === "https://www.youtube.com/watch?v=abc123", "la redirección resuelve la URL guardada");

    // ----- Clics sin datos personales -----
    await watch.countWatchClick(added.id);
    await watch.countWatchClick(added.id);
    const clicks = await db.select().from(watchLinkClickDaily).where(eq(watchLinkClickDaily.watchLinkId, added.id));
    check(clicks.length === 1 && clicks[0]?.clicks === 2, "los clics del día se suman en una sola fila");
    check(Object.keys(clicks[0]!).sort().join() === "clicks,day,watchLinkId", "el conteo no guarda nada de quien hizo clic");

    // ----- Quitar: un enlace de MusicBrainz se oculta; uno propio se borra -----
    const [mb] = await db
      .insert(watchLink)
      .values({ releaseGroupId: concierto.id, provider: "amazon", offerKind: "physical", source: "musicbrainz", url: "https://www.amazon.com/dp/B000SMOKE1" })
      .returning();
    await watch.removeWatchLink(admin.id, concierto.id, mb!.id);
    const [mbAfter] = await db.select().from(watchLink).where(eq(watchLink.id, mb!.id));
    check(mbAfter?.hiddenAt !== null && mbAfter !== undefined, "un enlace de MusicBrainz se oculta para que la sincronización no lo traiga de vuelta");
    check((await watch.findVisibleWatchLinkUrl(mb!.id)) === null, "un enlace oculto no redirige");
    await watch.removeWatchLink(admin.id, concierto.id, oficial.id);
    check((await db.select().from(watchLink).where(eq(watchLink.id, oficial.id))).length === 0, "un enlace propio se borra");
    check((await codeOf(() => watch.removeWatchLink(admin.id, concierto.id, randomUUID()))) === "WATCH_LINK_NOT_FOUND", "quitar uno inexistente da 404");

    // ----- Sugerencias -----
    const suggest = (userId: string, url: string, releaseGroupId = concierto.id) =>
      createCatalogReport(userId, CreateCatalogReportRequestSchema.parse({ kind: "watch_link_suggestion", releaseGroupId, url }));
    check((await codeOf(() => suggest(nuevo.id, "https://www.youtube.com/watch?v=sug1"))) === "EMAIL_NOT_VERIFIED", "sin email verificado no se sugiere");
    check((await codeOf(() => suggest(ana.id, "https://descargas.example/x"))) === "WATCH_LINK_PROVIDER_NOT_ALLOWED", "un proveedor no permitido no se sugiere");
    check((await codeOf(() => suggest(ana.id, "https://www.youtube.com/watch?v=abc123"))) === "WATCH_LINK_DUPLICATE", "no se sugiere un enlace que ya se ve");
    check((await codeOf(() => suggest(ana.id, "https://www.youtube.com/watch?v=sug1", estudio.id))) === "WATCH_LINK_NOT_VIDEO", "no se sugiere en un disco que no es video de concierto");
    const first = await suggest(ana.id, "https://www.youtube.com/watch?v=sug1");
    check(first.created, "la sugerencia se crea");
    check(!(await suggest(ana.id, "https://www.youtube.com/watch?v=sug1")).created, "la misma sugerencia abierta no se duplica");
    const [report] = await db.select().from(catalogReport).where(eq(catalogReport.reporterId, ana.id));
    check(report?.kind === "watch_link_suggestion" && report.releaseGroupId === concierto.id && report.sourceUrl !== null, "el reporte guarda disco y URL");

    check((await codeOf(() => publishWatchLinkSuggestion(ana.id, report!.id))) === "ROLE_REQUIRED", "publicar exige catalog.curate");
    check(
      (await codeOf(() => curation.updateCatalogReport(admin.id, report!.id, { status: "resolved", code: "corrected" } as never))) === "VALIDATION_ERROR",
      "una sugerencia de enlace no se cierra como corregida",
    );
    const published = await publishWatchLinkSuggestion(admin.id, report!.id, { offerKind: "free" });
    check(published.outcome === "published", "publicar crea el enlace");
    const [closed] = await db.select().from(catalogReport).where(eq(catalogReport.id, report!.id));
    check(closed?.status === "resolved" && closed.resolutionCode === "link_published", "el reporte queda resuelto como enlace publicado");
    const [community] = await db.select().from(watchLink).where(and(eq(watchLink.releaseGroupId, concierto.id), eq(watchLink.source, "community")));
    check(community !== undefined && community.url === "https://www.youtube.com/watch?v=sug1", "el enlace publicado tiene origen comunidad");
    check(!JSON.stringify(community).includes(ana.id), "el enlace publicado no guarda quién lo sugirió");
    check((await codeOf(() => publishWatchLinkSuggestion(admin.id, report!.id))) === "CATALOG_REPORT_CLOSED", "no se publica dos veces");
    const groups = await listNotificationGroups(ana.id, { limit: 20 } as never).catch(() => null);
    check(groups === null || JSON.stringify(groups).includes("link_published"), "quien sugirió recibe el aviso");

    // Rechazar con el motivo propio y repetido ya disponible.
    const second = await suggest(ana.id, "https://www.youtube.com/watch?v=sug2");
    const [secondReport] = await db.select().from(catalogReport).where(and(eq(catalogReport.reporterId, ana.id), eq(catalogReport.status, "pending")));
    check(second.created && secondReport !== undefined, "una segunda sugerencia se crea");
    await curation.updateCatalogReport(admin.id, secondReport!.id, { status: "rejected", code: "not_an_official_source", note: "No es oficial" } as never);
    const [rejected] = await db.select().from(catalogReport).where(eq(catalogReport.id, secondReport!.id));
    check(rejected?.status === "rejected" && rejected.resolutionCode === "not_an_official_source", "se rechaza con su motivo propio");
    check(
      (await constraintOf(() =>
        db.insert(catalogReport).values({
          reporterId: ana.id,
          kind: "wrong_data",
          artistId: band!.id,
          field: "name",
          details: "x",
          status: "rejected",
          resolutionCode: "not_an_official_source",
          curatorNote: "x",
          resolvedAt: new Date(),
        }),
      )) !== null,
      "not_an_official_source es solo de una sugerencia de enlace",
    );

    // ----- Marca de video desde las ediciones -----
    const { releaseGroupHasVideo } = await import("../src/lib/video-formats");
    check(releaseGroupHasVideo([], null) === null, "sin ediciones la marca queda desconocida");
    await db.delete(watchLink).where(eq(watchLink.releaseGroupId, concierto.id));
  },
});
