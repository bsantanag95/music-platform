export {}; // fuerza module scope
import { assertSmokeAllowed } from "./assert-smoke-allowed";
import { runSmoke, type SmokeContext } from "./smoke-lib/run";
import { captureAfter, finishOrder, installFaultyFetch, isErrorBody, trackUnhandledRejections } from "./smoke-lib/chaos";

assertSmokeAllowed();

// Tolerancia a fallos de las APIs externas (auditoría de testing, fase 2; ADR 0074). Con MusicBrainz y Wikimedia
// respondiendo 503, sin red o colgados, y con la cola de MusicBrainz saturada, comprueba que la app degrada como
// promete docs/04-api/errors.md y el ADR 0065, a través de los route handlers reales:
//   1. Búsqueda con coincidencia local → 200 con `remoteFailed: true` y sin caché; sin coincidencia → 502 `{ error, code }`.
//   2. Los reintentos están acotados (3 intentos por petición, ADR 0065), también con un error de red.
//   3. Con MusicBrainz colgado, la búsqueda termina por el timeout del cliente y degrada; la ficha de un artista ya
//      cacheado responde antes, sin esperar a MusicBrainz.
//   4. La ficha de un artista cacheado responde 200 con todo caído, y la actualización del perfil en segundo plano
//      (MusicBrainz + Wikimedia caídos) termina sin lanzar ni dejar rechazos sin atrapar, y sin tocar la ficha.
//   5. Cola saturada: lo que no cabe en la espera de primer plano se rechaza al momento (502) sin llegar a MusicBrainz.
// No mide milisegundos: compara el orden en que terminan las peticiones.
//
// Crea un artista sintético (MBID `5e0ce000-0000-4000-8000-0000000c4a02`, nombre «Zyxqchaos Ensemble») y lo borra al terminar,
// también si falla. Si se interrumpió:
//   DELETE FROM artist WHERE mbid = '5e0ce000-0000-4000-8000-0000000c4a02';
// Correr contra una BD de scratch:
//   ALLOW_SMOKE_ON_REAL_DB=1 npx tsx --env-file=.env scripts/smoke-test-chaos-external.ts

const FIXTURE_MBID = "5e0ce000-0000-4000-8000-0000000c4a02";
const FIXTURE_NAME = "Zyxqchaos Ensemble";
const ORIGIN = "http://localhost:3000";

// Antes de importar código de la app: `after` captura el segundo plano y `fetch` decide cada fallo.
const background = captureAfter();
const faults = installFaultyFetch();
faults.okBody = ({ url }) => (url.pathname.endsWith("/artist") ? { artists: [], count: 0, offset: 0 } : {});

async function cleanup() {
  const { eq } = await import("drizzle-orm");
  const { db } = await import("../src/db");
  const { artist } = await import("../src/db/schema");
  await db.delete(artist).where(eq(artist.mbid, FIXTURE_MBID));
}

async function main(ctx: SmokeContext) {
  const { NextRequest } = await import("next/server");
  const { eq } = await import("drizzle-orm");
  const { db } = await import("../src/db");
  const { artist } = await import("../src/db/schema");
  const search = await import("../src/app/api/catalog/search/route");
  const artistRoute = await import("../src/app/api/catalog/artist/[id]/route");
  const unhandled = trackUnhandledRejections();

  // Artista ya cacheado: discografía y membresías sincronizadas, perfil pendiente (la visita programa su actualización).
  const now = new Date();
  const [fixture] = await db
    .insert(artist)
    .values({
      mbid: FIXTURE_MBID,
      name: FIXTURE_NAME,
      type: "group",
      wikidataId: "Q999999991",
      discographySyncedAt: now,
      membershipsSyncedAt: now,
    })
    .returning();
  if (!fixture) throw new Error("no se pudo crear el artista de prueba");

  const searchFor = (q: string) =>
    search.GET(new NextRequest(`${ORIGIN}/api/catalog/search?type=artist&q=${encodeURIComponent(q)}`));
  const openArtist = () =>
    artistRoute.GET(new NextRequest(`${ORIGIN}/api/catalog/artist/${fixture.id}`), {
      params: Promise.resolve({ id: fixture.id }),
    });

  // 1–2. MusicBrainz responde 503 (con `Retry-After: 1`) a todo.
  console.log("1) MusicBrainz responde 503...");
  faults.mode.musicbrainz = "http503";
  faults.retryAfterSeconds = 1;
  let mark = faults.calls.length;
  const degraded = await searchFor("Zyxqchaos");
  const degradedBody = (await degraded.json()) as { remoteFailed?: boolean; results?: { id: string }[] };
  ctx.check(
    degraded.status === 200 && degradedBody.remoteFailed === true && !!degradedBody.results?.some((r) => r.id === fixture.id),
    `con coincidencia local la búsqueda degrada a 200 con remoteFailed (HTTP ${degraded.status})`,
  );
  ctx.check(degraded.headers.get("Cache-Control") === "no-store", "la respuesta degradada no se cachea");
  ctx.check(faults.callsTo("musicbrainz", mark).length === 3, `3 intentos a MusicBrainz, no más (${faults.callsTo("musicbrainz", mark).length})`);

  mark = faults.calls.length;
  const failed = await searchFor("Qqnomatch vwplk uno");
  const failedBody = await failed.json();
  ctx.check(
    failed.status === 502 && isErrorBody(failedBody, "INTERNAL_ERROR"),
    `sin coincidencia local: 502 con { error, code } (HTTP ${failed.status})`,
  );
  ctx.check(faults.callsTo("musicbrainz", mark).length === 3, "también 3 intentos sin coincidencia local");

  console.log("2) MusicBrainz sin red...");
  faults.mode.musicbrainz = "network";
  mark = faults.calls.length;
  const offline = await searchFor("Qqnomatch vwplk dos");
  ctx.check(
    offline.status === 502 && isErrorBody(await offline.json(), "INTERNAL_ERROR"),
    `error de red: 502 con { error, code } (HTTP ${offline.status})`,
  );
  ctx.check(faults.callsTo("musicbrainz", mark).length === 3, "un error de red se reintenta 3 veces, no más");

  // 3. MusicBrainz no responde nunca: la búsqueda espera el timeout del cliente en cada intento. Mientras tanto, la
  //    ficha del artista cacheado no depende de MusicBrainz y responde antes.
  console.log("3) MusicBrainz colgado (cada intento espera el timeout del cliente; tarda ~35 s)...");
  faults.mode.musicbrainz = "hang";
  faults.mode.wikimedia = "network";
  mark = faults.calls.length;
  const order = finishOrder();
  const [hung, cached] = await Promise.all([order.track(searchFor("Zyxqchaos")), order.track(openArtist())]);
  const hungBody = (await hung.value.json()) as { remoteFailed?: boolean };
  ctx.check(
    hung.value.status === 200 && hungBody.remoteFailed === true,
    `con MusicBrainz colgado la búsqueda termina y degrada (HTTP ${hung.value.status})`,
  );
  ctx.check(faults.callsTo("musicbrainz", mark).length === 3, "colgado: 3 intentos, cada uno cortado por su timeout");
  ctx.check(cached.value.status === 200, `la ficha cacheada responde con MusicBrainz colgado (HTTP ${cached.value.status})`);
  ctx.check(cached.position < hung.position, "la ficha cacheada no espera a la búsqueda colgada");

  // 4. Todo caído: la ficha responde y el segundo plano falla en silencio, sin escribir.
  console.log("4) MusicBrainz y Wikimedia caídos, ficha + segundo plano...");
  faults.mode.musicbrainz = "http503";
  faults.mode.wikimedia = "http503";
  await background.drain(); // lo programado por la visita del paso 3, para empezar de cero
  const page = await openArtist();
  const pageBody = (await page.json()) as { artist?: { id: string } };
  ctx.check(page.status === 200 && pageBody.artist?.id === fixture.id, `la ficha cacheada responde 200 (HTTP ${page.status})`);
  ctx.check(background.pending > 0, "la visita programó la actualización del perfil en segundo plano");
  mark = faults.calls.length;
  const backgroundErrors = await background.drain();
  ctx.check(backgroundErrors.length === 0, `el segundo plano termina sin lanzar (${backgroundErrors.length} errores)`);
  ctx.check(
    faults.callsTo("musicbrainz", mark).length > 0 && faults.callsTo("wikimedia", mark).length > 0,
    "el segundo plano sí intentó MusicBrainz y Wikimedia",
  );
  const [after] = await db.select().from(artist).where(eq(artist.id, fixture.id));
  ctx.check(
    after?.name === FIXTURE_NAME && after.profileSyncedAt === null && after.wikimediaSyncedAt === null,
    "la ficha queda intacta y sin marca de sincronización (la próxima visita reintenta)",
  );

  // 5. Cola saturada: 25 búsquedas a la vez, sin coincidencia local. La cola acepta lo que cabe en su espera máxima de
  //    primer plano y rechaza el resto al momento; lo rechazado no llega a MusicBrainz.
  console.log("5) Cola de MusicBrainz saturada (25 búsquedas a la vez; tarda ~15 s)...");
  faults.mode.musicbrainz = "ok";
  mark = faults.calls.length;
  const burst = finishOrder();
  const results = await Promise.all(
    Array.from({ length: 25 }, (_, i) => burst.track(searchFor(`Qqsaturada${i} plmkvw`))),
  );
  const accepted = results.filter((r) => r.value.status === 200);
  const rejected = results.filter((r) => r.value.status === 502);
  const rejectedBodies = await Promise.all(rejected.map((r) => r.value.json()));
  ctx.check(
    accepted.length > 0 && rejected.length > 0 && accepted.length + rejected.length === results.length,
    `la cola acepta parte y rechaza el resto (${accepted.length} aceptadas, ${rejected.length} rechazadas)`,
  );
  ctx.check(rejectedBodies.every((body) => isErrorBody(body, "INTERNAL_ERROR")), "lo rechazado responde { error, code }");
  ctx.check(
    faults.callsTo("musicbrainz", mark).length === accepted.length,
    `solo lo aceptado llega a MusicBrainz (${faults.callsTo("musicbrainz", mark).length} llamadas)`,
  );
  const lastAccepted = Math.max(...accepted.map((r) => r.position));
  ctx.check(
    rejected.every((r) => r.position < lastAccepted),
    "lo rechazado responde sin esperar turno (antes que lo último aceptado)",
  );

  await background.drain();
  // Un rechazo sin atrapar llega en el siguiente ciclo del event loop.
  await new Promise((resolve) => setImmediate(resolve));
  unhandled.stop();
  ctx.check(unhandled.rejections.length === 0, `ningún rechazo sin atrapar (${unhandled.rejections.length})`);
  faults.restore();
}

void runSmoke({ name: "chaos-external", cleanup, run: main });
