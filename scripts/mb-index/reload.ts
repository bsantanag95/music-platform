// Recarga programada del índice de búsqueda de MusicBrainz (openspec: add-mb-search-index-phase3, ADR 0108): baja el último volcado sin
// guardarlo, arma el índice en una base temporal, comprueba filas y aciertos, y publica solo las tablas terminadas en la de producción.
//
//   npx tsx scripts/mb-index/reload.ts --dry-run      todo menos publicar
//   npx tsx scripts/mb-index/reload.ts                publica en MB_INDEX_PUBLISH_URL
//
// MB_INDEX_DATABASE_URL es la base donde se arma; MB_INDEX_PUBLISH_URL, la que recibe (dirección directa, no la del pool: el candado
// es de la sesión). Las dos deben llevar `mbindex` en el nombre. `--from <url>` cambia el origen de los volcados, para probar.
// Lo corre `.github/workflows/mb-index.yml`; pasos y permisos en docs/06-operations/deployment.md.

import { appendFileSync } from "node:fs";
import { judgeMbIndexDb, type MbIndexTarget } from "./lib/guard";
import { loadMbIndex, publishMbIndex, servedTimestamp } from "./lib/load";
import { alreadyServed, download, DUMPS_URL, latestDump } from "./lib/remote";
import { streamSource } from "./lib/source";
import { assertAccurate, measureAccuracy } from "./eval/accuracy";

const started = Date.now();
const report = (line: string) => {
  console.log(line);
  // Resumen de la corrida en la página de GitHub Actions. Nunca lleva direcciones de bases.
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${line}\n\n`);
};
const minutes = (since: number) => `${((Date.now() - since) / 60_000).toFixed(1)} min`;

function targetOf(variable: "MB_INDEX_DATABASE_URL" | "MB_INDEX_PUBLISH_URL"): MbIndexTarget {
  const verdict = judgeMbIndexDb({ MB_INDEX_DATABASE_URL: process.env[variable], DATABASE_URL: process.env.DATABASE_URL });
  if (!verdict.ok) throw new Error(verdict.reason.replaceAll("MB_INDEX_DATABASE_URL", variable));
  return verdict.target;
}

async function main(): Promise<void> {
  // Con Node 24 y 25 en Windows, escribir y leer a la vez de un proceso hijo bloquea el proceso para siempre (reproducido con `cat`, ADR 0108).
  if (process.platform === "win32" && Number(process.versions.node.split(".")[0]) > 22) {
    throw new Error(`Node ${process.versions.node} se bloquea en Windows al descomprimir la descarga: usa la versión de .nvmrc.`);
  }
  const dryRun = process.argv.includes("--dry-run");
  const fromAt = process.argv.indexOf("--from");
  const base = (fromAt === -1 ? undefined : process.argv[fromAt + 1]) ?? DUMPS_URL;

  const build = targetOf("MB_INDEX_DATABASE_URL");
  const destination = dryRun ? null : targetOf("MB_INDEX_PUBLISH_URL");
  if (destination && destination.url === build.url) throw new Error("La base donde se arma y la que recibe son la misma.");

  const dump = await latestDump(base);
  if (destination && alreadyServed(await servedTimestamp(destination), dump)) {
    report(`✓ El volcado ${dump.folder} ya está en servicio: no hay nada que hacer.`);
    return;
  }

  report(`→ volcado ${dump.folder}`);
  let bytes = 0;
  let downloadedAt = started;
  async function* counted() {
    for await (const part of download(dump.url, { onRetry: (line) => console.log(`  ${line}`) })) {
      bytes += part.length;
      yield part;
    }
    downloadedAt = Date.now();
  }
  const log = (line: string) => console.log(`  ${line} · ${(bytes / 1e9).toFixed(1)} GB bajados`);
  const { rows, timestamp, peakBytes } = await loadMbIndex(build, streamSource(counted(), dump.sha256), log);
  const seconds = (downloadedAt - started) / 1000;
  report(`Descarga y copia: ${(seconds / 60).toFixed(1)} min (${(bytes / 1e6 / seconds).toFixed(1)} MB/s). Índice armado a los ${minutes(started)}. Mayor tamaño de la base: ${(peakBytes / 1e9).toFixed(1)} GB.`);
  report(`Filas: ${rows.artist} artistas, ${rows.artist_alias} alias, ${rows.release_group} discos (${timestamp ?? "sin fecha"}).`);

  const accuracy = await measureAccuracy(build.url);
  report(`Aciertos: ${accuracy.artists}/${accuracy.artistCases} artistas, ${accuracy.albums}/${accuracy.albumCases} discos.`);
  assertAccurate(accuracy);

  if (!destination) {
    report(`✓ Corrida de prueba terminada en ${minutes(started)}: no se publicó nada.`);
    return;
  }
  const publishing = Date.now();
  await publishMbIndex(build, destination, (line) => console.log(`  ${line}`));
  report(`✓ Publicado en ${minutes(publishing)}; ${minutes(started)} en total.`);
}

main().catch((error: unknown) => {
  report(`❌ ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
});
