// `test` de los E2E con el contrato de la API activo (docs/06-operations/contract-testing.md): cada respuesta `/api/` que
// recibe el navegador se guarda en `CONTRACT_SAMPLES` y el teardown global la valida contra el esquema zod con que el
// cliente la parsea (`e2e/lib/contracts-cli.ts`). Una respuesta que el cliente rechazaría hace fallar la corrida aunque la
// pantalla no lo muestre. Los flujos importan `test` y `expect` de aquí, no de `@playwright/test`.

import { appendFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { test as base, expect, type Response } from "@playwright/test";
import { DEVICE } from "./device";
import { CONTRACT_SAMPLES } from "./fixtures";

export interface ContractSample {
  test: string;
  method: string;
  pathname: string;
  status: number;
  contentType: string | null;
  bodyText: string;
}

async function sampleOf(response: Response, title: string): Promise<ContractSample | null> {
  const url = new URL(response.url());
  if (!url.pathname.startsWith("/api/")) return null;
  let bodyText = "";
  try {
    bodyText = await response.text();
  } catch {
    // Redirecciones o respuestas que el navegador ya descartó: sin cuerpo que validar.
    return null;
  }
  // WebKit entrega vacío, sin error, el cuerpo que descartó al cambiar de página. Un cuerpo vacío de verdad lo detecta la corrida en Chromium.
  if (bodyText === "" && response.status() !== 204 && DEVICE.browser.name() === "webkit") return null;
  return {
    test: title,
    method: response.request().method(),
    pathname: url.pathname,
    status: response.status(),
    contentType: response.headers()["content-type"] ?? null,
    bodyText,
  };
}

export const test = base.extend<{ apiContract: void }>({
  apiContract: [
    async ({ page }, use, testInfo) => {
      const pending: Promise<ContractSample | null>[] = [];
      page.on("response", (response) => pending.push(sampleOf(response, testInfo.titlePath.join(" › "))));
      await use();
      const samples = (await Promise.all(pending)).filter((s): s is ContractSample => s !== null);
      if (samples.length === 0) return;
      mkdirSync(dirname(CONTRACT_SAMPLES), { recursive: true });
      appendFileSync(CONTRACT_SAMPLES, samples.map((s) => JSON.stringify(s)).join("\n") + "\n");
    },
    { auto: true },
  ],
});

export { expect };
