// Carga el índice de búsqueda de MusicBrainz desde un volcado (openspec: add-mb-search-index-phase1).
//
//   npx tsx --env-file=.env scripts/mb-index/run.ts --archive <ruta>/mbdump.tar.bz2     (con SHA256SUMS en la misma carpeta)
//   npx tsx --env-file=.env scripts/mb-index/run.ts --folder <carpeta con las tablas extraídas>
//
// Escribe solo en MB_INDEX_DATABASE_URL, cuya base debe llevar `mbindex` en el nombre. Volcados:
// https://data.metabrainz.org/pub/musicbrainz/data/fullexport/ (mbdump.tar.bz2, CC0). Guía: docs/06-operations/catalog-scripts.md.

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { judgeMbIndexDb } from "./lib/guard";
import { loadMbIndex } from "./lib/load";
import { archiveSource, folderSource, verifySha256, type DumpSource } from "./lib/source";

function option(name: string): string | undefined {
  const index = process.argv.indexOf(name);
  return index === -1 ? undefined : process.argv[index + 1];
}

async function resolveSource(): Promise<DumpSource> {
  const archive = option("--archive");
  const folder = option("--folder");
  if (folder && !archive) return folderSource(folder);
  if (!archive || folder) throw new Error("Indica --archive <mbdump.tar.bz2> o --folder <carpeta extraída>.");
  const sums = path.join(path.dirname(archive), "SHA256SUMS");
  if (!existsSync(sums)) throw new Error(`Falta ${sums}: bájalo de la misma carpeta que el volcado.`);
  console.log("→ comprobando la suma SHA-256");
  await verifySha256(archive, readFileSync(sums, "utf8"));
  return archiveSource(archive);
}

async function main(): Promise<void> {
  const verdict = judgeMbIndexDb({ MB_INDEX_DATABASE_URL: process.env.MB_INDEX_DATABASE_URL, DATABASE_URL: process.env.DATABASE_URL });
  if (!verdict.ok) throw new Error(verdict.reason);
  const source = await resolveSource();
  console.log(`→ cargando en ${verdict.target.database}`);
  const { timestamp, rows } = await loadMbIndex(verdict.target, source, (line) => console.log(`  ${line}`));
  console.log(`✓ volcado del ${timestamp ?? "(sin fecha)"}: ${rows.artist} artistas, ${rows.artist_alias} alias, ${rows.release_group} discos`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
