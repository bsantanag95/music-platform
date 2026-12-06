// Genera `src/lib/api/contracts/manifest.json`: qué esquema zod usa el cliente para cada ruta y método de la API propia
// (docs/06-operations/contract-testing.md). Correr tras añadir o cambiar una llamada a `apiFetch`:
//
//   pnpm run api:contracts
//
// `--check` no escribe: falla si el archivo quedó viejo (lo mismo que `src/lib/api/contracts/manifest.test.ts`).
import * as fs from "fs";
import * as path from "path";
import { analyzeApiContracts, MANIFEST_RELATIVE_PATH, serializeContractManifest } from "../src/lib/api/contracts/analysis";

const root = process.cwd();
const check = process.argv.includes("--check");
const manifest = analyzeApiContracts(root);
const serialized = serializeContractManifest(manifest);
const target = path.join(root, MANIFEST_RELATIVE_PATH);

console.log(`${manifest.contracts.length} contratos (ruta + método), ${manifest.unresolved.length} llamadas sin acotar:`);
for (const u of manifest.unresolved) console.log(`  - ${u.caller}: ${u.reason}`);

if (check) {
  // En Windows git puede dejar el archivo con CRLF: se compara el contenido, no los fines de línea.
  const current = fs.existsSync(target) ? fs.readFileSync(target, "utf-8").replace(/\r\n/g, "\n") : "";
  if (current !== serialized) {
    console.error(`${MANIFEST_RELATIVE_PATH} quedó viejo: corre \`pnpm run api:contracts\`.`);
    process.exit(1);
  }
} else {
  fs.writeFileSync(target, serialized);
  console.log(`Escrito ${MANIFEST_RELATIVE_PATH}`);
}
