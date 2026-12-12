export {}; // fuerza module scope
import { assertSmokeAllowed } from "./assert-smoke-allowed";
import { runSmoke, type SmokeContext } from "./smoke-lib/run";
import { captureAfter, finishOrder, installFaultyFetch, isErrorBody } from "./smoke-lib/chaos";

assertSmokeAllowed();

// Tolerancia a fallos de Postgres (auditoría de testing, fase 2; ADR 0074). Provoca los fallos con SQL real desde una
// conexión aparte y comprueba, a través de los route handlers reales, que la instancia degrada y se recupera sola:
//   1. Pool agotado: readiness responde 503 y liveness 200; una petición normal espera su conexión y termina bien al
//      liberarse el pool; readiness vuelve a 200.
//   2. `statement_timeout`: una sentencia descontrolada se cancela (57014) y la conexión vuelve a servir.
//   3. `lock_timeout`: con una tabla bloqueada por otra transacción, la ficha que la lee falla con `{ error, code }` en
//      vez de colgarse, readiness sigue en 200 (la instancia atiende lo demás) y al soltar el bloqueo la ficha vuelve.
//   4. Conexiones terminadas (`pg_terminate_backend`, como un failover o un reinicio de Postgres): las ociosas se
//      reemplazan sin que falle nada; las consultas en curso fallan y las siguientes funcionan (ADR 0087).
// No mide milisegundos: los límites se bajan por entorno (pool 2, sentencia 2 s, bloqueo 1 s) y se compara el resultado.
//
// Crea un artista sintético (MBID `5e0ce000-0000-4000-8000-0000000c4a01`) y lo borra al terminar, también si falla. Si se
// interrumpió:
//   DELETE FROM artist WHERE mbid = '5e0ce000-0000-4000-8000-0000000c4a01';
// Correr contra una BD de scratch (toma un bloqueo exclusivo de `artist` durante ~1 s):
//   ALLOW_SMOKE_ON_REAL_DB=1 npx tsx --env-file=.env scripts/smoke-test-chaos-db.ts

const FIXTURE_MBID = "5e0ce000-0000-4000-8000-0000000c4a01";
const ORIGIN = "http://localhost:3000";

// Límites bajos para provocar cada fallo rápido; se leen al importar `@/db`, así que van antes de cualquier import.
process.env.DATABASE_POOL_MAX = "2";
process.env.DATABASE_STATEMENT_TIMEOUT_MS = "2000";
process.env.DATABASE_LOCK_TIMEOUT_MS = "1000";

captureAfter(); // la ficha no programa nada (todo sincronizado), pero fuera de Next `after` no existe
const faults = installFaultyFetch();
faults.mode = { musicbrainz: "network", wikimedia: "network", listenbrainz: "network" }; // nada de esto sale a la red

/** Una barrera que el script abre cuando quiere. */
function gate() {
  let open!: () => void;
  const opened = new Promise<void>((resolve) => (open = resolve));
  return { open, opened };
}

/** Rondas de peticiones que se esperan, como mucho, hasta que el pool reemplace sus conexiones muertas. */
const HEAL_ROUNDS = 10;
/** Transacciones que se cortan en plena consulta: dos por cada conexión del pool. */
const KILLED_TRANSACTIONS = 4;

/** Marca de una espera que no terminó. El tope solo convierte un cuelgue en un fallo legible; no mide rendimiento. */
const HUNG = Symbol("colgada");
const HUNG_AFTER_MS = 15_000;
async function orHung<T>(promise: Promise<T>): Promise<T | typeof HUNG> {
  let timer: NodeJS.Timeout | undefined;
  const limit = new Promise<typeof HUNG>((resolve) => (timer = setTimeout(() => resolve(HUNG), HUNG_AFTER_MS)));
  return Promise.race([promise, limit]).finally(() => clearTimeout(timer));
}

/**
 * Repite una ronda de peticiones hasta que todas respondan 200. Devuelve en qué ronda ocurrió (`null` si nunca) y si los
 * fallos intermedios tuvieron la forma correcta (503 de readiness o `{ error, code }`). Cuenta rondas, no milisegundos.
 */
async function untilHealthy(round: () => Promise<Response[]>): Promise<{ rounds: number | null; wellFormed: boolean }> {
  let wellFormed = true;
  for (let i = 1; i <= HEAL_ROUNDS; i++) {
    const responses = await round();
    if (responses.every((response) => response.status === 200)) return { rounds: i, wellFormed };
    for (const response of responses) {
      if (response.status === 200) continue;
      const body = (await response.json()) as { status?: string };
      if (!(response.status === 503 && body.status === "unavailable") && !isErrorBody(body)) wellFormed = false;
    }
    // Deja al cliente procesar el cierre de los sockets antes de la ronda siguiente.
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  return { rounds: null, wellFormed };
}

async function cleanup() {
  const { eq } = await import("drizzle-orm");
  const { db } = await import("../src/db");
  const { artist } = await import("../src/db/schema");
  await db.delete(artist).where(eq(artist.mbid, FIXTURE_MBID));
}

async function main(ctx: SmokeContext) {
  const { NextRequest } = await import("next/server");
  const postgres = (await import("postgres")).default;
  const { eq, sql } = await import("drizzle-orm");
  const { db } = await import("../src/db");
  const { artist } = await import("../src/db/schema");
  const { pgErrorCode } = await import("../src/db/errors");
  const ready = await import("../src/app/api/health/ready/route");
  const live = await import("../src/app/api/health/route");
  const artistRoute = await import("../src/app/api/catalog/artist/[id]/route");

  // Conexión aparte, fuera del pool de la app: la que provoca los fallos.
  const admin = postgres(process.env.DATABASE_URL!, { max: 2, connection: { application_name: "smoke-chaos-admin" } });
  try {
    const now = new Date();
    const [fixture] = await db
      .insert(artist)
      .values({
        mbid: FIXTURE_MBID,
        name: "Chaosdb Fixture",
        type: "group",
        discographySyncedAt: now,
        membershipsSyncedAt: now,
        profileSyncedAt: now,
        lineupSyncedAt: now,
        wikimediaSyncedAt: now,
      })
      .returning();
    if (!fixture) throw new Error("no se pudo crear el artista de prueba");

    // Sin argumentos: los handlers de salud no leen la petición.
    const readiness = () => ready.GET();
    const liveness = () => live.GET();
    const openArtist = () =>
      artistRoute.GET(new NextRequest(`${ORIGIN}/api/catalog/artist/${fixture.id}`), {
        params: Promise.resolve({ id: fixture.id }),
      });

    /** Abre una transacción que retiene una conexión del pool hasta que `release` se abra; devuelve su pid. */
    function holdConnection(release: Promise<void>) {
      const started = gate();
      let pid = 0;
      const done = db.transaction(async (tx) => {
        const [row] = await tx.execute<{ pid: number }>(sql`SELECT pg_backend_pid() AS pid`);
        pid = Number(row?.pid);
        started.open();
        await release;
      });
      return { started: started.opened, done, pid: () => pid };
    }

    // 1. Pool agotado.
    console.log("1) Pool agotado (2 de 2 conexiones retenidas)...");
    const release = gate();
    const holders = [holdConnection(release.opened), holdConnection(release.opened)];
    await Promise.all(holders.map((h) => h.started));
    // La ficha pide conexión primero; readiness, después, agota su tope esperando la suya y responde 503.
    const order = finishOrder();
    const waiting = order.track(openArtist());
    const busy = await order.track(readiness());
    const busyBody = (await busy.value.json()) as { status?: string };
    ctx.check(
      busy.value.status === 503 && busyBody.status === "unavailable",
      `readiness 503 con el pool agotado (HTTP ${busy.value.status})`,
    );
    const alive = await liveness();
    ctx.check(alive.status === 200, `liveness sigue en 200 (HTTP ${alive.status})`);
    release.open();
    await Promise.all(holders.map((h) => h.done));
    const page = await waiting;
    ctx.check(page.value.status === 200, `la ficha esperó su conexión y respondió 200 al liberarse (HTTP ${page.value.status})`);
    ctx.check(busy.position < page.position, "la ficha siguió esperando mientras readiness daba 503 (esperó, no falló)");
    const recovered = await readiness();
    ctx.check(recovered.status === 200, `readiness vuelve a 200 (HTTP ${recovered.status})`);

    // 2. statement_timeout.
    console.log("2) Sentencia descontrolada (pg_sleep(10) con statement_timeout de 2 s)...");
    const slow = await db.execute(sql`SELECT pg_sleep(10)`).then(
      () => null,
      (error: unknown) => error,
    );
    ctx.check(pgErrorCode(slow) === "57014", `la sentencia se cancela por statement_timeout (código ${pgErrorCode(slow)})`);
    const [afterTimeout] = await db.execute<{ ok: number }>(sql`SELECT 1 AS ok`);
    ctx.check(Number(afterTimeout?.ok) === 1, "la conexión sirve después de la cancelación");

    // 3. lock_timeout.
    console.log("3) Tabla artist bloqueada por otra transacción...");
    const unlock = gate();
    const locked = gate();
    const lockHolder = admin.begin(async (tx) => {
      await tx`LOCK TABLE artist IN ACCESS EXCLUSIVE MODE`;
      locked.open();
      await unlock.opened;
    });
    await locked.opened;
    const blocked = await openArtist();
    const blockedBody = await blocked.json();
    ctx.check(
      blocked.status === 500 && isErrorBody(blockedBody, "INTERNAL_ERROR"),
      `la ficha falla con { error, code } en vez de colgarse (HTTP ${blocked.status})`,
    );
    const direct = await db.select().from(artist).where(eq(artist.id, fixture.id)).then(
      () => null,
      (error: unknown) => error,
    );
    ctx.check(pgErrorCode(direct) === "55P03", `la espera se corta por lock_timeout (código ${pgErrorCode(direct)})`);
    const readyWhileLocked = await readiness();
    ctx.check(readyWhileLocked.status === 200, `readiness sigue en 200 con una tabla bloqueada (HTTP ${readyWhileLocked.status})`);
    unlock.open();
    await lockHolder;
    const unlocked = await openArtist();
    ctx.check(unlocked.status === 200, `al soltar el bloqueo la ficha vuelve (HTTP ${unlocked.status})`);

    // 4. Conexiones terminadas.
    console.log("4) Conexiones del pool terminadas por Postgres...");
    const idleRelease = gate();
    const idle = [holdConnection(idleRelease.opened), holdConnection(idleRelease.opened)];
    await Promise.all(idle.map((h) => h.started));
    idleRelease.open();
    await Promise.all(idle.map((h) => h.done));
    const idlePids = idle.map((h) => h.pid());
    const [terminated] = await admin<{ count: number }[]>`
      SELECT count(*)::int AS count FROM (SELECT pg_terminate_backend(pid) AS done FROM unnest(${idlePids}::int[]) AS pid) t
      WHERE done`;
    ctx.check(terminated?.count === 2, `Postgres terminó las 2 conexiones ociosas del pool (${terminated?.count})`);
    // Las peticiones que llegan justo después pueden caer en una conexión muerta que el cliente aún no detectó
    // (`ECONNRESET` y luego el `57P01` que mandó Postgres al terminarla): postgres.js no reintenta. Lo que se exige es que
    // fallen con la forma estándar y que el pool se cure solo, sin reiniciar la instancia.
    const healed = await untilHealthy(() => Promise.all([readiness(), openArtist()]));
    ctx.check(healed.wellFormed, "mientras tanto, los fallos responden 503 (readiness) o { error, code }");
    ctx.check(
      healed.rounds !== null,
      `el pool reemplaza las conexiones muertas solo (sano en la ronda ${healed.rounds ?? "—"} de ${HEAL_ROUNDS})`,
    );

    // Se corta cada conexión del pool más de una vez: el `ROLLBACK` de la transacción cortada llega cuando el socket ya murió, y
    // sin el parche de postgres.js (ADR 0087) eso tira el proceso o deja la conexión reabierta sin responder nunca.
    let cutOff = 0;
    for (let i = 0; i < KILLED_TRANSACTIONS; i++) {
      const inFlight = gate();
      let inFlightPid = 0;
      const killed = db
        .transaction(async (tx) => {
          const [row] = await tx.execute<{ pid: number }>(sql`SELECT pg_backend_pid() AS pid`);
          inFlightPid = Number(row?.pid);
          inFlight.open();
          await tx.execute(sql`SELECT pg_sleep(1.5)`);
        })
        .then(
          () => null,
          (error: unknown) => error,
        );
      // Si la transacción falla antes de abrir la barrera, no hay a quién terminar.
      if ((await orHung(Promise.race([inFlight.opened, killed]))) === HUNG) break;
      if (inFlightPid > 0) await admin`SELECT pg_terminate_backend(${inFlightPid}::int)`;
      const killedError = await orHung(killed);
      if (inFlightPid > 0 && killedError !== null && killedError !== HUNG) cutOff++;
    }
    ctx.check(
      cutOff === KILLED_TRANSACTIONS,
      `las consultas en curso de una conexión terminada fallan, no quedan colgadas (${cutOff} de ${KILLED_TRANSACTIONS})`,
    );
    const healedAfterKill = await orHung(untilHealthy(() => Promise.all([readiness(), openArtist(), openArtist()])));
    ctx.check(
      healedAfterKill !== HUNG && healedAfterKill.wellFormed && healedAfterKill.rounds !== null,
      `y las siguientes vuelven a funcionar (${healedAfterKill === HUNG ? "colgadas" : `sano en la ronda ${healedAfterKill.rounds ?? "—"}`})`,
    );
  } finally {
    await admin.end({ timeout: 2 });
    faults.restore();
  }
}

void runSmoke({ name: "chaos-db", cleanup, run: main });
