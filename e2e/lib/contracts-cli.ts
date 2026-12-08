// Valida las respuestas `/api/` que guardaron los E2E (`e2e/lib/test.ts`) contra el contrato del cliente. Corre con `tsx`
// (resuelve el alias `@/` de los módulos de esquemas); lo invoca el teardown global de Playwright.
//
//   node --import tsx e2e/lib/contracts-cli.ts

import { existsSync, readFileSync } from "node:fs";
import { contractProblems } from "../../src/lib/api/contracts/check";
import { CONTRACT_SAMPLES } from "./fixtures";
import type { ContractSample } from "./test";

async function main(): Promise<void> {
  if (!existsSync(CONTRACT_SAMPLES)) {
    console.log("[e2e] Contrato de la API: no hubo respuestas /api/ que validar.");
    return;
  }
  const samples = readFileSync(CONTRACT_SAMPLES, "utf-8")
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line) as ContractSample);
  const load = (module: string) => import(module) as Promise<Record<string, unknown>>;
  const problems: string[] = [];
  for (const sample of samples) {
    for (const problem of await contractProblems(sample, load)) problems.push(`${sample.test}\n    ${problem}`);
  }
  if (problems.length > 0) {
    console.error(`[e2e] Contrato de la API incumplido (${problems.length}):\n  ${problems.join("\n  ")}`);
    process.exitCode = 1;
    return;
  }
  console.log(`[e2e] Contrato de la API: ${samples.length} respuestas /api/ validadas.`);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
