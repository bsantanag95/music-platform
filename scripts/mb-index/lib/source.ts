// De dónde salen las tablas: el `mbdump.tar.bz2` publicado, o una carpeta con sus tablas ya extraídas (para repetir la carga
// mientras se ajusta el índice, sin volver a descomprimir 7,9 GB).

import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { createReadStream, existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { readTar } from "./tar";

/** Tablas del volcado principal (CC0) que usa el índice. */
export const DUMP_TABLES = [
  "area",
  "artist",
  "artist_alias",
  "artist_credit_name",
  "artist_type",
  "iso_3166_1",
  "l_area_area",
  "release",
  "release_country",
  "release_group",
  "release_group_primary_type",
  "release_group_secondary_type",
  "release_group_secondary_type_join",
  "release_unknown_country",
] as const;
export type DumpTable = (typeof DUMP_TABLES)[number];

/** Tablas que solo trae `mbdump-derived` (CC BY-NC-SA, sin uso comercial): su presencia dice que el archivo no es el correcto. */
const DERIVED_TABLES = new Set(["artist_meta", "artist_tag", "release_group_meta", "release_group_tag", "release_meta", "recording_meta", "tag"]);

export interface DumpFile {
  table: DumpTable;
  body: AsyncIterable<Buffer>;
}

export interface DumpSource {
  /** Fecha del volcado (`TIMESTAMP`), cuando ya se leyó. */
  timestamp: () => string | null;
  files: () => AsyncGenerator<DumpFile>;
}

const isDumpTable = (name: string): name is DumpTable => (DUMP_TABLES as readonly string[]).includes(name);

export function rejectDerived(table: string): void {
  if (DERIVED_TABLES.has(table)) {
    throw new Error(`El archivo trae «${table}», del volcado derivado (CC BY-NC-SA, sin uso comercial). Usa mbdump.tar.bz2.`);
  }
}

function assertComplete(seen: Set<string>): void {
  const missing = DUMP_TABLES.filter((table) => !seen.has(table));
  if (missing.length > 0) throw new Error(`Faltan tablas en el volcado: ${missing.join(", ")}`);
}

export function folderSource(folder: string): DumpSource {
  const base = existsSync(path.join(folder, "mbdump")) ? path.join(folder, "mbdump") : folder;
  const stamp = path.join(folder, "TIMESTAMP");
  return {
    timestamp: () => (existsSync(stamp) ? readFileSync(stamp, "utf8").trim() || null : null),
    async *files() {
      for (const table of DERIVED_TABLES) if (existsSync(path.join(base, table))) rejectDerived(table);
      assertComplete(new Set(DUMP_TABLES.filter((table) => existsSync(path.join(base, table)))));
      for (const table of DUMP_TABLES) yield { table, body: createReadStream(path.join(base, table), { highWaterMark: 1 << 20 }) };
    },
  };
}

/** `lbzip2` descomprime con todos los núcleos; `bzip2`, con uno. `BZIP2_BIN` elige otro. */
function decompressor(): string {
  const candidates = process.env.BZIP2_BIN ? [process.env.BZIP2_BIN] : ["lbzip2", "bzip2"];
  // `--help` y no `--version`: con la salida redirigida, `bzip2 --version` se queda esperando datos.
  const found = candidates.find((bin) => spawnSync(bin, ["--help"], { stdio: "ignore", timeout: 10_000 }).error === undefined);
  if (!found) throw new Error("No se encontró lbzip2 ni bzip2: instala uno o indica su ruta en BZIP2_BIN.");
  return found;
}

export function archiveSource(file: string): DumpSource {
  let stamp: string | null = null;
  return {
    timestamp: () => stamp,
    async *files() {
      const child = spawn(decompressor(), ["-dc", file], { stdio: ["ignore", "pipe", "inherit"] });
      const exited = new Promise<number | null>((resolve, reject) => {
        child.once("error", reject);
        child.once("close", resolve);
      });
      exited.catch(() => {});
      const seen = new Set<string>();
      try {
        for await (const entry of readTar(child.stdout as AsyncIterable<Buffer>)) {
          const name = path.posix.basename(entry.name);
          if (name === "TIMESTAMP") {
            const parts: Buffer[] = [];
            for await (const part of entry.body) parts.push(part);
            stamp = Buffer.concat(parts).toString("utf8").trim() || null;
            continue;
          }
          if (!entry.name.startsWith("mbdump/")) continue;
          rejectDerived(name);
          if (!isDumpTable(name)) continue;
          seen.add(name);
          yield { table: name, body: entry.body };
          // Ya están todas: no hace falta descomprimir el resto.
          if (seen.size === DUMP_TABLES.length) return;
        }
        const code = await exited;
        if (code !== 0) throw new Error(`La descompresión falló (código ${code})`);
        assertComplete(seen);
      } finally {
        child.kill();
      }
    },
  };
}

/** Compara el archivo con la suma publicada en `SHA256SUMS`. */
export async function verifySha256(file: string, sums: string): Promise<void> {
  const name = path.basename(file);
  const expected = sums
    .split(/\r?\n/)
    .map((line) => /^([0-9a-f]{64})\s+\*?(\S+)$/i.exec(line.trim()))
    .find((match) => match?.[2] === name)?.[1]
    ?.toLowerCase();
  if (!expected) throw new Error(`SHA256SUMS no trae la suma de ${name}`);
  const hash = createHash("sha256");
  for await (const part of createReadStream(file, { highWaterMark: 4 << 20 })) hash.update(part as Buffer);
  const actual = hash.digest("hex");
  if (actual !== expected) throw new Error(`La suma SHA-256 de ${name} no coincide con la publicada: el archivo está dañado o incompleto.`);
}
