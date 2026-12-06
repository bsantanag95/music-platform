// Borra los datos de los E2E (prefijo `e2e00000-` / usuarios `e2e_*`), también si los tests fallaron, y valida las respuestas
// `/api/` que vieron los flujos contra el contrato del cliente (e2e/lib/test.ts).

import { execFileSync } from "node:child_process";
import { assertScratchDatabase, loadE2eEnv } from "./lib/env";
import { runSeed } from "./lib/run-seed";

export default async function globalTeardown(): Promise<void> {
  loadE2eEnv();
  assertScratchDatabase();
  try {
    runSeed("cleanup");
  } finally {
    // Si falla, `execFileSync` lanza y Playwright marca la corrida como fallida.
    execFileSync(process.execPath, ["--import", "tsx", "e2e/lib/contracts-cli.ts"], { cwd: process.cwd(), stdio: "inherit", env: process.env });
  }
}
