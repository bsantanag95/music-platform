// Orquestador de las pruebas de carga (change add-load-tests, ADR 0095, docs/06-operations/load-testing.md).
//
//   pnpm run load -- --setup [--reset]   crea la base dedicada `…loadtest…`, la migra y siembra el catálogo (LOAD_SCALE=s|m)
//   pnpm run load -- <escenario>         smoke | load | stress | spike | soak
//
// Una corrida: compila (salvo LOAD_SKIP_BUILD=1), levanta `next start` sin salida a internet sobre la base dedicada, corre
// k6, lee `/api/metrics` cada 10 s y guarda todo en load/.results/<escenario>-<fecha>/. Sale con el código de k6.

import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { randomBytes } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { cpus, totalmem } from "node:os";
import { join, resolve } from "node:path";
import { loadE2eEnv, serverEnv } from "../../e2e/lib/env";
import { loadDbTarget } from "./db";
import { parseMetricsText, parseRunArgs, resultDirName, type Scenario } from "./lib/run-args";
import { TARGETS_FILE, seedFromEnv, seedLoadDb, type LoadTargets } from "./seed";

const PORT = Number(process.env.LOAD_PORT ?? "3190");
const METRICS_EVERY_MS = 10_000;
const READY_TIMEOUT_MS = 180_000;
const IS_WINDOWS = process.platform === "win32";

function k6Binary(): string {
  if (process.env.K6_BIN) return process.env.K6_BIN;
  const onPath = spawnSync("k6", ["version"], { stdio: "ignore", shell: IS_WINDOWS });
  if (onPath.status === 0) return "k6";
  // winget instala en Program Files y la terminal abierta antes de instalar no ve el PATH nuevo.
  const programFiles = "C:\\Program Files\\k6\\k6.exe";
  if (IS_WINDOWS && existsSync(programFiles)) return programFiles;
  throw new Error("No se encontró k6. Instálalo (winget install GrafanaLabs.k6, o https://grafana.com/docs/k6/latest/set-up/install-k6/) o define K6_BIN.");
}

/** El tipo de `process.env` del proyecto exige NODE_ENV; el entorno del hijo lo hereda de `serverEnv()`. */
function childEnv(env: Record<string, string>): NodeJS.ProcessEnv {
  return env as unknown as NodeJS.ProcessEnv;
}

function run(command: string, args: string[], env: Record<string, string>): number {
  return spawnSync(command, args, { env: childEnv(env), stdio: "inherit", shell: IS_WINDOWS }).status ?? 1;
}

/** Detiene el servidor y sus hijos (`pnpm exec` → node): en Windows con taskkill, en el resto matando el grupo. */
function stopServer(server: ChildProcess): void {
  if (server.exitCode !== null || server.pid === undefined) return;
  if (IS_WINDOWS) spawnSync("taskkill", ["/pid", String(server.pid), "/T", "/F"], { stdio: "ignore" });
  else {
    try {
      process.kill(-server.pid, "SIGTERM");
    } catch {
      server.kill("SIGTERM");
    }
  }
}

async function waitForReady(baseUrl: string, server: ChildProcess): Promise<void> {
  const deadline = Date.now() + READY_TIMEOUT_MS;
  while (Date.now() < deadline) {
    if (server.exitCode !== null) throw new Error(`El servidor terminó antes de estar listo (código ${server.exitCode})`);
    try {
      const res = await fetch(`${baseUrl}/api/health/ready`);
      if (res.status === 200) return;
    } catch {
      // Todavía no escucha.
    }
    await new Promise((done) => setTimeout(done, 1000));
  }
  throw new Error(`El servidor no respondió /api/health/ready en ${READY_TIMEOUT_MS / 1000} s`);
}

function gitCommit(): string | null {
  const out = spawnSync("git", ["rev-parse", "--short", "HEAD"], { encoding: "utf8" });
  return out.status === 0 ? out.stdout.trim() : null;
}

async function runScenario(scenario: Scenario): Promise<number> {
  const target = loadDbTarget();
  if (!existsSync(TARGETS_FILE)) throw new Error("Falta load/.data/targets.json: siembra primero con `pnpm run load -- --setup`.");
  const targets = JSON.parse(readFileSync(TARGETS_FILE, "utf8")) as LoadTargets;
  const k6 = k6Binary();

  const startedAt = new Date();
  const dir = resolve("load", ".results", resultDirName(scenario, startedAt));
  mkdirSync(dir, { recursive: true });
  const baseUrl = process.env.LOAD_BASE_URL ?? `http://127.0.0.1:${PORT}`;
  const metricsToken = randomBytes(24).toString("hex");
  const env: Record<string, string> = {
    ...serverEnv(),
    DATABASE_URL: target.url,
    // Un proxy de confianza: cada usuario virtual manda su IP en X-Forwarded-For y los límites por IP trabajan (D6).
    AUTH_TRUSTED_PROXY: "1",
    METRICS_TOKEN: metricsToken,
  };

  let server: ChildProcess | null = null;
  let sampler: NodeJS.Timeout | null = null;
  try {
    if (!process.env.LOAD_BASE_URL) {
      if (process.env.LOAD_SKIP_BUILD !== "1") {
        console.log("→ next build");
        if (run("pnpm", ["exec", "next", "build"], env) !== 0) throw new Error("next build falló");
      }
      console.log(`→ next start -p ${PORT} sobre ${target.database}`);
      server = spawn("pnpm", ["exec", "next", "start", "-p", String(PORT)], {
        env: childEnv(env),
        shell: IS_WINDOWS,
        detached: !IS_WINDOWS,
        stdio: ["ignore", "ignore", "pipe"],
      });
      server.stderr?.on("data", (chunk: Buffer) => appendFileSync(join(dir, "server-stderr.log"), chunk));
      await waitForReady(baseUrl, server);
    }

    // Lecturas de /api/metrics durante la prueba (una línea JSON por lectura). Con un servidor externo solo si trae su token.
    const token = process.env.LOAD_BASE_URL ? process.env.LOAD_METRICS_TOKEN : metricsToken;
    const sample = async () => {
      if (!token) return;
      try {
        const res = await fetch(`${baseUrl}/api/metrics`, { headers: { Authorization: `Bearer ${token}` } });
        if (res.ok) appendFileSync(join(dir, "metrics.jsonl"), `${JSON.stringify({ at: new Date().toISOString(), samples: parseMetricsText(await res.text()) })}\n`);
      } catch {
        // Una lectura perdida no invalida la corrida.
      }
    };
    await sample();
    sampler = setInterval(() => void sample(), METRICS_EVERY_MS);

    console.log(`→ k6 run ${scenario} (catálogo «${targets.scale}», semilla ${targets.seed})`);
    const k6Exit = await new Promise<number>((done) => {
      const child = spawn(
        k6,
        [
          "run",
          "--summary-export",
          join(dir, "summary.json"),
          "-e",
          `LOAD_BASE_URL=${baseUrl}`,
          "-e",
          `LOAD_TARGETS=${TARGETS_FILE}`,
          ...Object.entries(process.env)
            .filter(([key]) => /^LOAD_(VUS|DURATION|STEPS|STEP_VUS|STEP_DURATION|SIGNED_IN_SHARE|THINK_MIN|THINK_MAX|TIME_THRESHOLDS)$/.test(key))
            .flatMap(([key, value]) => ["-e", `${key}=${value}`]),
          resolve("load", `${scenario}.js`),
        ],
        { stdio: "inherit" },
      );
      child.on("exit", (code) => done(code ?? 1));
      child.on("error", () => done(1));
    });
    await sample();

    writeFileSync(
      join(dir, "meta.json"),
      `${JSON.stringify(
        {
          scenario,
          startedAt: startedAt.toISOString(),
          finishedAt: new Date().toISOString(),
          k6Exit,
          commit: gitCommit(),
          database: target.database,
          scale: targets.scale,
          seed: targets.seed,
          baseUrl,
          // k6 y el servidor comparten la máquina salvo con LOAD_BASE_URL: los tiempos son de este equipo.
          machine: { cpus: cpus().length, cpuModel: cpus()[0]?.model ?? null, memoryGb: Math.round(totalmem() / 2 ** 30), platform: process.platform },
        },
        null,
        2,
      )}\n`,
    );
    console.log(`\nResultados en ${dir}`);
    return k6Exit;
  } finally {
    if (sampler) clearInterval(sampler);
    if (server) stopServer(server);
  }
}

async function main(): Promise<number> {
  loadE2eEnv();
  const command = parseRunArgs(process.argv.slice(2));
  if (command.kind === "error") {
    console.error(command.message);
    return 2;
  }
  if (command.kind === "setup") {
    await seedLoadDb({ ...seedFromEnv(), reset: command.reset });
    return 0;
  }
  return runScenario(command.scenario);
}

main().then(
  (code) => process.exit(code),
  (error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  },
);
