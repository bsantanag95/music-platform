export {}; // fuerza module scope
import { assertSmokeAllowed } from "./assert-smoke-allowed";
import { runSmoke, type SmokeContext } from "./smoke-lib/run";

assertSmokeAllowed();

// Smoke test de los límites compartidos entre instancias (migración 0105, ADR 0067) contra Postgres REAL: la ventana
// deslizante de `consume_rate_limit` (admite hasta el máximo, rechaza sin anotar, vuelve a admitir al pasar la ventana),
// que la clave se guarda como SHA-256 y nunca en claro, la limpieza de vencidos y el borrado por clave; y que
// `reserve_rate_slot` reparte turnos espaciados entre reservas simultáneas, como harían varias instancias.
// Crea claves `smoke_shared:*` (guardadas por hash) y servicios `smoke_shared_*`; los borra al terminar (también si falla).
// Si se interrumpió, limpiar con
//   DELETE FROM external_rate_slot WHERE service LIKE 'smoke_shared_%';
//   DELETE FROM auth_rate_limit WHERE expires_at < now();   -- las claves del smoke vencen en segundos
// Correr contra una BD de scratch:
//   ALLOW_SMOKE_ON_REAL_DB=1 npx tsx --env-file=.env scripts/smoke-test-shared-limits.ts

const KEY_PREFIX = "smoke_shared:";
const SERVICE_PREFIX = "smoke_shared_";
const created: string[] = [];

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function cleanup() {
  const { sql } = await import("drizzle-orm");
  const { db } = await import("../src/db");
  const limits = await import("../src/db/shared-limits");
  await db.execute(sql`DELETE FROM external_rate_slot WHERE service LIKE ${`${SERVICE_PREFIX}%`}`);
  await limits.deleteRateLimitKeys(created);
}

async function main(ctx: SmokeContext) {
  const { randomUUID } = await import("node:crypto");
  const { sql } = await import("drizzle-orm");
  const { db } = await import("../src/db");
  const limits = await import("../src/db/shared-limits");
  const { consumeAuthAttempt } = await import("../src/services/auth/rate-limit");

  const suffix = randomUUID().slice(0, 8);
  const key = `${KEY_PREFIX}ip:${suffix}`;
  created.push(key);
  const WINDOW_MS = 1000;

  const rowFor = async (k: string) =>
    (
      await db.execute<{ attempts: number; bytes: number }>(
        sql`SELECT cardinality(attempts) AS attempts, octet_length(key_hash) AS bytes FROM auth_rate_limit
            WHERE key_hash = ${limits.rateLimitKeyHash(k)}`,
      )
    )[0];

  // 1. Ventana deslizante: 3 admitidos, el 4º rechazado y sin anotar.
  const admitted: boolean[] = [];
  for (let i = 0; i < 4; i++) admitted.push(await limits.consumeRateLimitKey(key, 3, WINDOW_MS));
  ctx.check(admitted.join() === "true,true,true,false", `con máximo 3 admite 3 y rechaza el 4º (${admitted.join()})`);
  const row = await rowFor(key);
  ctx.check(Number(row?.attempts) === 3, `el intento rechazado no se anota (${row?.attempts} anotados)`);
  ctx.check(Number(row?.bytes) === 32, "la clave se guarda como SHA-256 (32 bytes)");
  const plain = await db.execute<{ n: number }>(
    sql`SELECT count(*)::int AS n FROM auth_rate_limit WHERE position(convert_to(${suffix}, 'UTF8') IN key_hash) > 0`,
  );
  ctx.check(Number(plain[0]?.n) === 0, "la clave en claro no aparece en la tabla");

  // 2. Pasada la ventana: la limpieza borra la fila vencida y la clave vuelve a admitir.
  await sleep(WINDOW_MS + 300);
  await limits.pruneExpiredRateLimits();
  ctx.check((await rowFor(key)) === undefined, "la limpieza borra la clave cuya ventana terminó");
  ctx.check(await limits.consumeRateLimitKey(key, 3, WINDOW_MS), "pasada la ventana vuelve a admitir");

  // 3. Borrado por clave (inicio de sesión correcto).
  await limits.deleteRateLimitKeys([key]);
  ctx.check((await rowFor(key)) === undefined, "deleteRateLimitKeys olvida la clave");

  // 4. A través del servicio: clave principal + secundaria contra la base real.
  const ipKey = `${KEY_PREFIX}login:ip:${suffix}`;
  const emailKey = `${KEY_PREFIX}login:email:${suffix}`;
  created.push(ipKey, emailKey);
  const viaService: boolean[] = [];
  for (let i = 0; i < 3; i++) viaService.push(await consumeAuthAttempt([ipKey, emailKey], { max: 2, windowMs: 60_000 }));
  ctx.check(viaService.join() === "true,true,false", `consumeAuthAttempt respeta el máximo en la base (${viaService.join()})`);

  // 5. Turnos: cinco reservas simultáneas (como cinco instancias) salen espaciadas por el intervalo.
  const service = `${SERVICE_PREFIX}${suffix}`;
  const INTERVAL_MS = 1000;
  const waits = (await Promise.all(Array.from({ length: 5 }, () => limits.reserveRateSlot(service, INTERVAL_MS)))).sort(
    (a, b) => a - b,
  );
  const gaps = waits.slice(1).map((w, i) => w - waits[i]!);
  ctx.check(waits[0] === 0, `la primera reserva no espera (${waits[0]} ms)`);
  ctx.check(gaps.every((g) => g > INTERVAL_MS / 2), `las reservas simultáneas salen espaciadas (esperas ${waits.join(", ")} ms)`);
  const next = await limits.reserveRateSlot(service, INTERVAL_MS);
  ctx.check(next > waits[4]!, `la siguiente reserva queda detrás de todas (${next} ms)`);
}

void runSmoke({ name: "shared-limits", cleanup, run: main });
