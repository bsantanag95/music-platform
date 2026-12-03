export {}; // fuerza module scope
import { assertSmokeAllowed } from "./assert-smoke-allowed";
import { runSmoke, type SmokeContext } from "./smoke-lib/run";

assertSmokeAllowed();

// Smoke test del registro de eventos de seguridad (migración 0103, docs/06-operations/security.md) contra Postgres REAL: el
// intento fallido contra una cuenta que existe queda registrado y uno contra una cuenta inexistente no, el CHECK de tipos,
// la retención de 90 días y el borrado con la cuenta. También que un error de restricción envuelto por drizzle se lea con
// `pgErrorCode`.
// Crea usuarios `smoke_secev_*` y los borra al terminar (también si falla). Si se interrumpió, limpiar con
//   DELETE FROM app_user WHERE username LIKE 'smoke_secev_%';
// (el `ON DELETE CASCADE` borra sus eventos). Correr contra una BD de scratch:
//   ALLOW_SMOKE_ON_REAL_DB=1 npx tsx --env-file=.env scripts/smoke-test-security-events.ts

const PREFIX = "smoke_secev_";

async function main(ctx: SmokeContext) {
  const { randomUUID } = await import("node:crypto");
  const { and, eq } = await import("drizzle-orm");
  const { db } = await import("../src/db");
  const { appUser, securityEvent } = await import("../src/db/schema");
  const { pgErrorCode } = await import("../src/db/errors");
  const users = await import("../src/services/auth/users");
  const events = await import("../src/services/auth/security-events");

  const suffix = randomUUID().slice(0, 8);
  const user = await users.registerUser({
    username: `${PREFIX}${suffix}`,
    email: `smoke-secev-${suffix}@example.test`,
    password: "smoke-password-123",
  });
  if (!user) throw new Error("no se creó el usuario");

  const kindsOf = async (userId: string) =>
    (await db.select({ kind: securityEvent.kind, ip: securityEvent.ip }).from(securityEvent).where(eq(securityEvent.userId, userId))).map(
      (row) => row.kind,
    );

  // 1. Login fallido y correcto.
  ctx.check((await users.authenticateUser(user.username, "otra-clave")) === null, "una contraseña incorrecta no autentica");
  ctx.check((await kindsOf(user.id)).includes("login_failed"), "el intento fallido contra la cuenta queda registrado");
  ctx.check((await users.authenticateUser(user.username, "smoke-password-123"))?.id === user.id, "la contraseña correcta autentica");
  const before = await db.select({ id: securityEvent.id }).from(securityEvent);
  await users.authenticateUser(`no-existe-${suffix}@example.test`, "x");
  const after = await db.select({ id: securityEvent.id }).from(securityEvent);
  ctx.check(after.length === before.length, "un intento contra una cuenta inexistente no guarda nada");

  // 2. Fuera de una petición no hay IP ni dispositivo, y el evento se guarda igual.
  await events.recordSecurityEvent(user.id, "password_changed");
  const [changed] = await db
    .select({ ip: securityEvent.ip, userAgent: securityEvent.userAgent })
    .from(securityEvent)
    .where(and(eq(securityEvent.userId, user.id), eq(securityEvent.kind, "password_changed")));
  ctx.check(changed !== undefined && changed.ip === null && changed.userAgent === null, "sin petición se guarda sin IP ni dispositivo");

  // 3. El CHECK rechaza un tipo desconocido, y el código se lee aunque drizzle envuelva el error.
  let code: string | undefined;
  try {
    await db.insert(securityEvent).values({ userId: user.id, kind: "otro" as never });
  } catch (error) {
    code = pgErrorCode(error);
  }
  ctx.check(code === "23514", `el CHECK rechaza un tipo desconocido (${code})`);

  // 4. Retención: 90 días.
  const now = new Date();
  const days = (n: number) => new Date(now.getTime() - n * 24 * 60 * 60 * 1000);
  await db.insert(securityEvent).values([
    { userId: user.id, kind: "login_succeeded", createdAt: days(91) },
    { userId: user.id, kind: "login_succeeded", createdAt: days(89) },
  ]);
  const pruned = await events.pruneSecurityEvents(now);
  const remaining = await db
    .select({ createdAt: securityEvent.createdAt })
    .from(securityEvent)
    .where(eq(securityEvent.userId, user.id));
  ctx.check(pruned >= 1, `la retención borra los eventos de más de 90 días (${pruned})`);
  ctx.check(remaining.every((row) => row.createdAt.getTime() >= days(90).getTime()), "quedan solo los de los últimos 90 días");

  // 5. Se borran con la cuenta.
  await db.delete(appUser).where(eq(appUser.id, user.id));
  ctx.check((await kindsOf(user.id)).length === 0, "los eventos se borran con la cuenta");
}

async function cleanup() {
  const { like } = await import("drizzle-orm");
  const { db } = await import("../src/db");
  const { appUser } = await import("../src/db/schema");
  await db.delete(appUser).where(like(appUser.username, `${PREFIX}%`));
}

void runSmoke({ name: "security-events", cleanup, run: main });
