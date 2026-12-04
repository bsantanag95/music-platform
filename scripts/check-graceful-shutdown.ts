// Chequeo del drenaje ante SIGTERM (ADR 0069) contra el servidor de producción real, sobre un `next build` ya hecho.
// Comprueba lo que ningún test unitario puede: que el manejador de la app queda ordenado respecto del de `next start`
// (si una versión de Next cambia cuándo registra el suyo, este chequeo falla). Dos escenarios:
//   1. Con aviso previo: tras la señal, el readiness responde 503 y la instancia sigue atendiendo durante el aviso;
//      después Next cierra y el proceso sale con código 0, antes del plazo.
//   2. Sin aviso: el proceso sale con código 0 enseguida, sin llegar al plazo.
// No necesita base de datos (el readiness en drenaje no la consulta). Lo corre el job `build` del CI:
//   pnpm run build && pnpm run check:shutdown

import { spawn, type ChildProcess } from "node:child_process";
import { resolve } from "node:path";

const PORT = Number(process.env.SHUTDOWN_CHECK_PORT ?? 3419);
const BASE = `http://127.0.0.1:${PORT}`;
const WINDOWS = process.platform === "win32";

let failures = 0;
function check(condition: boolean, message: string) {
  console.log(`${condition ? "✅" : "❌"} ${message}`);
  if (!condition) failures++;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function get(path: string): Promise<{ status: number; body: unknown } | null> {
  try {
    const res = await fetch(`${BASE}${path}`, { signal: AbortSignal.timeout(10_000) });
    return { status: res.status, body: await res.json().catch(() => null) };
  } catch {
    return null;
  }
}

function start(env: Record<string, string>): { child: ChildProcess; output: () => string } {
  const fullEnv = {
    ...process.env,
    NODE_ENV: "production",
    PORT: String(PORT),
    AUTH_TRUSTED_PROXY: "0",
    // El readiness en drenaje no toca la base; la URL solo evita que `@/db` lance al importarse.
    DATABASE_URL: process.env.DATABASE_URL ?? "postgres://check:check@127.0.0.1:1/check",
    MUSICBRAINZ_USER_AGENT: "",
    WIKIMEDIA_USER_AGENT: "",
    LISTENBRAINZ_USER_AGENT: "",
    NEXT_TELEMETRY_DISABLED: "1",
    ...env,
  } as NodeJS.ProcessEnv;
  const child = WINDOWS
    ? spawn(process.execPath, [resolve("scripts/shutdown-check/child.mjs")], { env: fullEnv, stdio: ["ignore", "pipe", "pipe", "ipc"] })
    : spawn(process.execPath, [resolve("node_modules/next/dist/bin/next"), "start", "-p", String(PORT), "-H", "127.0.0.1"], {
        env: fullEnv,
        stdio: ["ignore", "pipe", "pipe"],
      });
  let output = "";
  child.stdout?.on("data", (chunk) => (output += chunk));
  child.stderr?.on("data", (chunk) => (output += chunk));
  return { child, output: () => output };
}

function sendTerm(child: ChildProcess) {
  if (WINDOWS) child.send("SIGTERM");
  else child.kill("SIGTERM");
}

function waitExit(child: ChildProcess, maxMs: number): Promise<number | null | "timeout"> {
  return new Promise((done) => {
    if (child.exitCode !== null) return done(child.exitCode);
    const timer = setTimeout(() => done("timeout"), maxMs);
    child.once("exit", (code) => {
      clearTimeout(timer);
      done(code);
    });
  });
}

async function waitAlive(): Promise<boolean> {
  for (let i = 0; i < 120; i++) {
    if ((await get("/api/health"))?.status === 200) return true;
    await sleep(500);
  }
  return false;
}

async function scenario(name: string, delayMs: number, timeoutMs: number) {
  console.log(`\n— ${name} (aviso ${delayMs} ms, plazo ${timeoutMs} ms)`);
  const { child, output } = start({ SHUTDOWN_DRAIN_DELAY_MS: String(delayMs), SHUTDOWN_TIMEOUT_MS: String(timeoutMs) });
  try {
    if (!(await waitAlive())) {
      check(false, `el servidor arranca\n${output()}`);
      return;
    }
    check((await get("/api/health"))?.status === 200, "antes de la señal, liveness 200");
    // Calienta el readiness: la primera petición a una ruta carga su módulo y no debe caer dentro del aviso. Sin base
    // responde 503 (no llega a Postgres); lo que importa es que ya no está frío.
    await get("/api/health/ready");

    const t0 = Date.now();
    sendTerm(child);
    if (delayMs > 0) {
      await sleep(Math.min(500, delayMs / 3));
      const ready = await get("/api/health/ready");
      check(
        ready?.status === 503 && (ready.body as { status?: string } | null)?.status === "shutting_down",
        `durante el aviso, readiness 503 shutting_down (${ready?.status ?? "sin respuesta"})`,
      );
      check((await get("/api/health"))?.status === 200, "durante el aviso, la instancia sigue atendiendo");
    }
    const code = await waitExit(child, timeoutMs + 5000);
    const elapsed = Date.now() - t0;
    check(code === 0, `sale con código 0 (${code})`);
    if (delayMs > 0) check(elapsed >= delayMs, `no cierra antes del aviso (${elapsed} ms)`);
    check(elapsed < timeoutMs, `sale antes del plazo, sin salida forzada (${elapsed} ms)`);
    check(output().includes("[shutdown] SIGTERM: drenando"), "registra el inicio del drenaje");
  } finally {
    if (child.exitCode === null) child.kill("SIGKILL");
  }
}

async function main() {
  await scenario("con aviso previo", 3000, 15_000);
  await scenario("sin aviso previo", 0, 15_000);
  console.log(failures === 0 ? "\n✅ check-graceful-shutdown: todo en orden." : `\n❌ ${failures} comprobaciones fallaron.`);
  process.exit(failures === 0 ? 0 : 1);
}

void main();
