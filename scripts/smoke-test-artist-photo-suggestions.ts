export {};

// Smoke test del cambio add-artist-photo-suggestions contra Postgres REAL (el SQL que las pruebas unitarias no cubren):
// los CHECK y el único parcial de la migración 0106, sugerir (requisitos, motivos de rechazo, repetidos y tope), la
// cola, publicar (permiso, doble publicación, aviso, auditoría y archivo que deja de servir), la actualización desde
// Wikimedia con una foto elegida (con y sin Wikidata), la vuelta a la automática, el retiro a pedido y la exportación.
// Commons y Wikidata están simulados: no sale a internet.
// Escribe artistas sintéticos (MBID `5e0ce000-0000-4000-8000-fa00000000*`) y usuarios `smoke_photo_*`, y los borra al
// terminar (también si falla). Si se interrumpió, volver a correrlo (limpia antes de empezar).
// Necesita la migración 0106. Correr contra una BD de scratch:
//   ALLOW_SMOKE_ON_REAL_DB=1 npx tsx --env-file=.env scripts/smoke-test-artist-photo-suggestions.ts

import { randomUUID } from "node:crypto";
import { and, eq, inArray, like, sql } from "drizzle-orm";
import { assertSmokeAllowed } from "./assert-smoke-allowed";
import { runSmoke } from "./smoke-lib/run";
import { db } from "../src/db";
import { appUser, artist, catalogCurationAction, catalogReport, userRole } from "../src/db/schema";
import { pgErrorCode } from "../src/db/errors";

assertSmokeAllowed();

const PREFIX = "5e0ce000-0000-4000-8000-fa00000000";
const WIKIDATA_ID = "Q990000106";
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

// ----- Wikimedia simulado -----

interface FakeFile {
  license?: string;
  mime?: string;
  side?: number;
}

const commons = {
  files: new Map<string, FakeFile>([
    ["Smoke elegida.jpg", {}],
    ["Smoke otra.jpg", {}],
    ["Smoke automatica.jpg", {}],
    ["Smoke sin wikidata.jpg", {}],
    ["Smoke retiro.jpg", {}],
    ["Smoke no comercial.jpg", { license: "CC BY-NC 4.0" }],
    ["Smoke audio.ogg", { mime: "audio/ogg" }],
    ["Smoke chica.jpg", { side: 200 }],
  ]),
  down: false,
};

const thumbOf = (name: string) => `https://upload.wikimedia.org/wikipedia/commons/thumb/a/a4/${encodeURIComponent(name)}/500px.jpg`;
const pageOf = (name: string) => `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(name.replace(/ /g, "_"))}`;

function commonsResponse(title: string): unknown {
  const name = title.replace(/^File:/, "").replace(/_/g, " ");
  const file = commons.files.get(name);
  if (!file) return { query: { pages: [{ title: `File:${name}`, missing: true }] } };
  const side = file.side ?? 1200;
  return {
    query: {
      pages: [
        {
          title: `File:${name}`,
          imageinfo: [
            {
              thumburl: thumbOf(name),
              url: thumbOf(name),
              descriptionurl: pageOf(name),
              mime: file.mime ?? "image/jpeg",
              width: side,
              height: side,
              extmetadata: {
                LicenseShortName: { value: file.license ?? "CC BY-SA 4.0" },
                LicenseUrl: { value: "https://creativecommons.org/licenses/by-sa/4.0" },
                Artist: { value: "<a href='#'>Ana Rojas</a>" },
              },
            },
          ],
        },
      ],
    },
  };
}

const wikidataResponse = () => ({
  entities: {
    [WIKIDATA_ID]: {
      id: WIKIDATA_ID,
      claims: { P18: [{ rank: "normal", mainsnak: { datavalue: { value: "Smoke automatica.jpg" } } }] },
      descriptions: {},
      sitelinks: {},
    },
  },
});

async function cleanup() {
  const users = (await db.select({ id: appUser.id }).from(appUser).where(like(appUser.username, "smoke_photo_%"))).map(
    (u) => u.id,
  );
  if (users.length) {
    await db.delete(catalogCurationAction).where(inArray(catalogCurationAction.actorId, users));
    await db.delete(appUser).where(inArray(appUser.id, users));
  }
  await db.delete(artist).where(sql`${artist.mbid}::text LIKE ${`${PREFIX}%`}`);
}

runSmoke({
  name: "artist-photo-suggestions",
  cleanup,
  async run({ check }) {
    process.env.WIKIMEDIA_USER_AGENT ||= "SmokeTest/1.0 (smoke@example.test)";
    const realFetch = global.fetch;
    global.fetch = (async (input: RequestInfo | URL) => {
      const url = new URL(input.toString());
      const json = (body: unknown) =>
        new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });
      if (url.hostname === "commons.wikimedia.org") {
        return commons.down ? new Response("{}", { status: 500 }) : json(commonsResponse(url.searchParams.get("titles") ?? ""));
      }
      if (url.hostname === "www.wikidata.org") return json(wikidataResponse());
      throw new Error(`salida inesperada a ${url.hostname}`);
    }) as typeof fetch;

    const { createCatalogReport, previewPhotoSuggestion } = await import("../src/services/catalog-reports/create");
    const { publishPhotoSuggestion, revertArtistPhoto } = await import("../src/services/catalog-reports/photo-curation");
    const curation = await import("../src/services/catalog-reports/curation");
    const { enrichArtistFromWikimedia, setArtistPhotoBlocked } = await import("../src/services/catalog/artist-wikimedia");
    const { CreateCatalogReportRequestSchema } = await import("../src/lib/api/schemas/catalog-reports");
    const { PHOTO_PREVIEW_LIMIT_PER_HOUR } = await import("../src/lib/catalog-reports");
    const { consumeRateLimitKey } = await import("../src/db/shared-limits");
    const { listNotificationGroups } = await import("../src/services/notifications/read");
    const { buildDataExport } = await import("../src/services/profiles/data-export");

    const newUser = (label: string, verified = true) => ({
      id: randomUUID(),
      username: `smoke_photo_${label}_${suffix}`,
      email: `smoke_photo_${label}_${suffix}@example.test`,
      emailVerifiedAt: verified ? new Date() : null,
    });
    const ana = newUser("ana");
    const admin = newUser("admin");
    const nuevo = newUser("sinverificar", false);
    const pesado = newUser("tope");
    await db.insert(appUser).values([ana, admin, nuevo, pesado]);
    await db.insert(userRole).values({ userId: admin.id, role: "admin" });

    const newArtist = async (n: number, values: Partial<typeof artist.$inferInsert> = {}) => {
      const [row] = await db
        .insert(artist)
        .values({ mbid: `${PREFIX}0${n}`, name: `Smoke Photo ${n}`, type: "group", ...values })
        .returning();
      return row!;
    };
    const conWikidata = await newArtist(1, { wikidataId: WIKIDATA_ID });
    const sinWikidata = await newArtist(2);
    const read = async (id: string) => (await db.select().from(artist).where(eq(artist.id, id)))[0]!;
    const reportOf = async (userId: string, file: string) =>
      (
        await db
          .select()
          .from(catalogReport)
          .where(and(eq(catalogReport.reporterId, userId), eq(catalogReport.proposedPhotoFile, file)))
      )[0]!;

    const link = (name: string) => pageOf(name);
    const suggest = (userId: string, artistId: string, name: string) =>
      createCatalogReport(
        userId,
        CreateCatalogReportRequestSchema.parse({ kind: "photo_suggestion", artistId, fileUrl: link(name), confirmed: true }),
      );
    const preview = (userId: string, artistId: string, fileUrl: string) => previewPhotoSuggestion(userId, { artistId, fileUrl });

    // ----- Restricciones de la base -----
    const raw = (values: Partial<typeof catalogReport.$inferInsert>) =>
      db.insert(catalogReport).values({ reporterId: ana.id, kind: "photo_suggestion", ...values });
    const proposed = { proposedPhotoFile: "Smoke cruda.jpg", proposedPhoto: { file: "Smoke cruda.jpg" } };
    check(
      (await constraintOf(() => db.update(artist).set({ photoOrigin: "curated" }).where(eq(artist.id, conWikidata.id)))) ===
        "chk_artist_photo_curated",
      "la base exige una foto en un origen elegido",
    );
    check(
      (await constraintOf(() => db.update(artist).set({ photoOrigin: "subida" as never }).where(eq(artist.id, conWikidata.id)))) ===
        "chk_artist_photo_origin",
      "la base rechaza un origen desconocido",
    );
    check(
      (await constraintOf(() => raw({ artistId: conWikidata.id }))) === "chk_catalog_report_photo",
      "la base exige el archivo propuesto en una sugerencia",
    );
    check(
      (await constraintOf(() => raw(proposed))) === "chk_catalog_report_target",
      "la base exige el artista en una sugerencia",
    );
    check(
      (await constraintOf(() =>
        raw({ artistId: conWikidata.id, ...proposed, status: "resolved", resolutionCode: "corrected", resolvedAt: new Date() }),
      )) === "chk_catalog_report_photo_not_corrected",
      "la base no deja cerrar una sugerencia como corregida",
    );
    check(
      (await constraintOf(() =>
        raw({
          kind: "wrong_data",
          artistId: conWikidata.id,
          field: "photo",
          details: "x",
          status: "resolved",
          resolutionCode: "photo_applied",
          resolvedAt: new Date(),
        }),
      )) === "chk_catalog_report_photo_applied",
      "photo_applied es solo de una sugerencia",
    );

    // ----- Vista previa -----
    check(
      (await codeOf(() => preview(nuevo.id, conWikidata.id, link("Smoke elegida.jpg")))) === "EMAIL_NOT_VERIFIED",
      "sin email verificado no se sugiere",
    );
    check(
      (await codeOf(() => preview(ana.id, conWikidata.id, "https://example.test/foto.jpg"))) === "PHOTO_LINK_INVALID",
      "un enlace de otro sitio se rechaza",
    );
    const reasons: [string, string][] = [
      ["Smoke inexistente.jpg", "PHOTO_FILE_NOT_FOUND"],
      ["Smoke no comercial.jpg", "PHOTO_LICENSE_NOT_FREE"],
      ["Smoke audio.ogg", "PHOTO_FORMAT_UNSUPPORTED"],
      ["Smoke chica.jpg", "PHOTO_TOO_SMALL"],
    ];
    for (const [name, code] of reasons) {
      check((await codeOf(() => preview(ana.id, conWikidata.id, link(name)))) === code, `${name}: ${code}`);
    }
    commons.down = true;
    check(
      (await codeOf(() => preview(ana.id, conWikidata.id, link("Smoke elegida.jpg")))) === "PHOTO_SOURCE_UNAVAILABLE",
      "si Commons falla, se dice",
    );
    commons.down = false;
    const seen = await preview(ana.id, conWikidata.id, link("Smoke elegida.jpg"));
    check(
      seen.file === "Smoke elegida.jpg" && seen.author === "Ana Rojas" && seen.license === "CC BY-SA 4.0",
      "la vista previa trae archivo, autoría y licencia",
    );
    check((await read(conWikidata.id)).photoFile === null, "y no escribe nada en el artista");

    for (let n = 0; n < PHOTO_PREVIEW_LIMIT_PER_HOUR; n++) {
      await consumeRateLimitKey(`photo-preview:${pesado.id}`, PHOTO_PREVIEW_LIMIT_PER_HOUR, 60 * 60 * 1000);
    }
    check(
      (await codeOf(() => preview(pesado.id, conWikidata.id, link("Smoke elegida.jpg")))) === "PHOTO_PREVIEW_LIMIT",
      "pasado el tope por hora no hay más vistas previas",
    );

    // ----- Sugerir -----
    check((await suggest(ana.id, conWikidata.id, "Smoke elegida.jpg")).created, "se crea la sugerencia");
    check(!(await suggest(ana.id, conWikidata.id, "Smoke elegida.jpg")).created, "la misma foto abierta no se repite");
    check((await suggest(ana.id, conWikidata.id, "Smoke otra.jpg")).created, "otra foto del mismo artista sí");
    const first = await reportOf(ana.id, "Smoke elegida.jpg");
    check(
      (await codeOf(() =>
        raw({ artistId: conWikidata.id, proposedPhotoFile: first.proposedPhotoFile, proposedPhoto: first.proposedPhoto }),
      )) === "23505",
      "el único de abiertos incluye el archivo",
    );

    // ----- Cola y publicación -----
    const queued = (await curation.listCatalogReports(admin.id, { status: "pending", kind: "photo_suggestion", page: 1 })).reports.find(
      (r) => r.id === first.id,
    );
    check(
      queued?.proposedPhoto?.file === "Smoke elegida.jpg" && queued.currentPhoto === null,
      "la cola trae la propuesta y la foto actual",
    );
    check((await codeOf(() => publishPhotoSuggestion(ana.id, first.id))) === "ROLE_REQUIRED", "sin permiso no se publica");
    check(
      (await codeOf(() => curation.updateCatalogReport(admin.id, first.id, { status: "resolved", code: "corrected", note: undefined }))) ===
        "VALIDATION_ERROR",
      "una sugerencia no se cierra como corregida",
    );
    const publications = await Promise.allSettled([
      publishPhotoSuggestion(admin.id, first.id),
      publishPhotoSuggestion(admin.id, first.id),
    ]);
    check(publications.filter((p) => p.status === "fulfilled").length === 1, "de dos publicaciones simultáneas entra una");
    let current = await read(conWikidata.id);
    check(
      current.photoOrigin === "curated" && current.photoFile === "Smoke elegida.jpg" && current.photoAuthor === "Ana Rojas",
      "la ficha muestra la foto elegida con su crédito",
    );
    const closed = await reportOf(ana.id, "Smoke elegida.jpg");
    check(closed.status === "resolved" && closed.resolutionCode === "photo_applied", "la sugerencia queda publicada");
    const notice = (await listNotificationGroups(ana.id)).groups.find((g) => g.kind === "catalog_report");
    check(
      notice?.target?.type === "catalog_report" && notice.target.code === "photo_applied" && notice.target.entity?.name === "Smoke Photo 1",
      "quien sugirió recibe el aviso con el artista",
    );
    check(
      (await codeOf(() => suggest(ana.id, conWikidata.id, "Smoke elegida.jpg"))) === "PHOTO_ALREADY_SET",
      "no se sugiere la foto que ya está",
    );

    const second = await reportOf(ana.id, "Smoke otra.jpg");
    commons.files.delete("Smoke otra.jpg");
    check((await codeOf(() => publishPhotoSuggestion(admin.id, second.id))) === "PHOTO_NO_LONGER_VALID", "un archivo borrado no se publica");
    check((await reportOf(ana.id, "Smoke otra.jpg")).status === "pending", "y la sugerencia sigue abierta");

    // ----- Actualización desde Wikimedia -----
    await enrichArtistFromWikimedia(conWikidata.id, { force: true });
    current = await read(conWikidata.id);
    check(current.photoFile === "Smoke elegida.jpg" && current.photoOrigin === "curated", "la actualización respeta la foto elegida");

    await revertArtistPhoto(admin.id, conWikidata.id);
    current = await read(conWikidata.id);
    check(current.photoFile === "Smoke automatica.jpg" && current.photoOrigin === "wikidata", "volver a la automática la recupera");
    check((await codeOf(() => revertArtistPhoto(admin.id, conWikidata.id))) === "PHOTO_NOT_CURATED", "sin foto elegida no hay a qué volver");

    commons.files.set("Smoke otra.jpg", {});
    await publishPhotoSuggestion(admin.id, second.id);
    commons.files.delete("Smoke otra.jpg");
    await enrichArtistFromWikimedia(conWikidata.id, { force: true });
    current = await read(conWikidata.id);
    check(
      current.photoFile === "Smoke automatica.jpg" && current.photoOrigin === "wikidata",
      "si la elegida desaparece, vuelve la de Wikidata",
    );

    await suggest(ana.id, sinWikidata.id, "Smoke sin wikidata.jpg");
    await publishPhotoSuggestion(admin.id, (await reportOf(ana.id, "Smoke sin wikidata.jpg")).id);
    await enrichArtistFromWikimedia(sinWikidata.id, { force: true });
    current = await read(sinWikidata.id);
    check(current.photoFile === "Smoke sin wikidata.jpg", "sin Wikidata la elegida también se conserva");
    commons.files.set("Smoke sin wikidata.jpg", { license: "CC BY-NC 4.0" });
    await enrichArtistFromWikimedia(sinWikidata.id, { force: true });
    current = await read(sinWikidata.id);
    check(current.photoFile === null && current.photoOrigin === "wikidata", "si deja de ser libre, se quita");

    // ----- Retiro a pedido -----
    commons.files.set("Smoke sin wikidata.jpg", {});
    await suggest(admin.id, sinWikidata.id, "Smoke sin wikidata.jpg");
    await publishPhotoSuggestion(admin.id, (await reportOf(admin.id, "Smoke sin wikidata.jpg")).id);
    await suggest(ana.id, sinWikidata.id, "Smoke retiro.jpg");
    await setArtistPhotoBlocked(sinWikidata.id, true);
    current = await read(sinWikidata.id);
    check(current.photoFile === null && current.photoOrigin === "wikidata", "el retiro quita la foto elegida");
    check(
      (await codeOf(async () => publishPhotoSuggestion(admin.id, (await reportOf(ana.id, "Smoke retiro.jpg")).id))) ===
        "ARTIST_PHOTO_BLOCKED",
      "con la foto retirada no se publica",
    );
    check(
      (await codeOf(() => suggest(ana.id, sinWikidata.id, "Smoke elegida.jpg"))) === "ARTIST_PHOTO_BLOCKED",
      "ni se sugiere",
    );

    // ----- Registro y datos propios -----
    const actions = await db
      .select({ action: catalogCurationAction.action })
      .from(catalogCurationAction)
      .where(eq(catalogCurationAction.actorId, admin.id));
    check(
      actions.filter((a) => a.action === "apply_artist_photo").length === 4 &&
        actions.filter((a) => a.action === "revert_artist_photo").length === 1,
      "cada publicación y cada vuelta quedan registradas",
    );
    const exported = await buildDataExport(ana.id);
    check(
      exported.catalogReports.some((r) => JSON.stringify(r).includes("Smoke retiro.jpg")),
      "la descarga de datos trae la foto sugerida",
    );

    global.fetch = realFetch;
  },
});
