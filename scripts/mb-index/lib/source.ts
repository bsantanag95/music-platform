// De dónde salen las tablas: el `mbdump.tar.bz2` publicado, o una carpeta con sus tablas ya extraídas (para repetir la carga
// mientras se ajusta el índice, sin volver a descomprimir 7,9 GB).

import { spawn, spawnSync, type ChildProcessByStdio } from "node:child_process";
import { createHash } from "node:crypto";
import { createReadStream, existsSync, readFileSync } from "node:fs";
import path from "node:path";
import type { Readable, Writable } from "node:stream";
import { publishedSum } from "./remote";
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

type Decompressor = ChildProcessByStdio<Writable | null, Readable, null>;

/** Las tablas del índice según salen del descompresor. Termina en cuanto están todas: el resto del volcado no hace falta. */
async function* tablesOf(child: Decompressor, onTimestamp: (value: string | null) => void, cause: () => unknown = () => undefined): AsyncGenerator<DumpFile> {
  const exited = new Promise<number | null>((resolve, reject) => {
    child.once("error", reject);
    child.once("close", resolve);
  });
  exited.catch(() => {});
  /** Si lo que falló fue el origen de los datos, ese es el error que importa y no el «archivo cortado» que provoca. */
  async function* explained(body: AsyncIterable<Buffer>): AsyncGenerator<Buffer> {
    try {
      yield* body;
    } catch (error) {
      throw cause() ?? error;
    }
  }
  const seen = new Set<string>();
  try {
    for await (const entry of readTar(child.stdout as AsyncIterable<Buffer>)) {
      const name = path.posix.basename(entry.name);
      if (name === "TIMESTAMP") {
        const parts: Buffer[] = [];
        for await (const part of entry.body) parts.push(part);
        onTimestamp(Buffer.concat(parts).toString("utf8").trim() || null);
        continue;
      }
      if (!entry.name.startsWith("mbdump/")) continue;
      rejectDerived(name);
      if (!isDumpTable(name)) continue;
      seen.add(name);
      yield { table: name, body: explained(entry.body) };
      if (seen.size === DUMP_TABLES.length) return;
    }
    const code = await exited;
    if (code !== 0) throw new Error(`La descompresión falló (código ${code})`);
    assertComplete(seen);
  } catch (error) {
    throw cause() ?? error;
  }
}

export function archiveSource(file: string): DumpSource {
  let stamp: string | null = null;
  return {
    timestamp: () => stamp,
    async *files() {
      const child = spawn(decompressor(), ["-dc", file], { stdio: ["ignore", "pipe", "inherit"] });
      try {
        yield* tablesOf(child, (value) => (stamp = value));
      } finally {
        child.kill();
      }
    },
  };
}

/**
 * El mismo archivo según llega de la red, sin guardarlo (openspec: add-mb-search-index-phase3, D2). La suma cubre el archivo entero: después
 * de la última tabla útil se sigue leyendo, ya sin descomprimir. Quien consume no debe dar nada por bueno hasta que `files()` termine.
 */
export function streamSource(bytes: AsyncIterable<Buffer>, sha256: string): DumpSource {
  let stamp: string | null = null;
  return {
    timestamp: () => stamp,
    async *files() {
      const child = spawn(decompressor(), ["-dc"], { stdio: ["pipe", "pipe", "inherit"] });
      const closed = new Promise<void>((resolve) => child.once("close", () => resolve()));
      // Al detener el descompresor a propósito, lo que quede por escribirle falla: no es un error de la carga.
      child.stdin.on("error", () => {});
      const hash = createHash("sha256");
      let decompressing = true;
      let abandoned = false;
      let failure: unknown;
      const feeding = (async () => {
        for await (const part of bytes) {
          if (abandoned) return;
          hash.update(part);
          if (decompressing && !child.stdin.write(part)) {
            await Promise.race([new Promise<void>((resolve) => child.stdin.once("drain", () => resolve())), closed]);
          }
        }
        child.stdin.end();
      })();
      feeding.catch((error: unknown) => {
        failure = error;
        child.kill();
      });
      try {
        yield* tablesOf(child, (value) => (stamp = value), () => failure);
        decompressing = false;
        child.kill();
        await feeding;
        if (hash.digest("hex") !== sha256) throw new Error("La suma SHA-256 del volcado no coincide con la publicada: la descarga está dañada.");
      } finally {
        abandoned = true;
        child.kill();
      }
    },
  };
}

/** Compara el archivo con la suma publicada en `SHA256SUMS`. */
export async function verifySha256(file: string, sums: string): Promise<void> {
  const name = path.basename(file);
  const expected = publishedSum(sums, name);
  const hash = createHash("sha256");
  for await (const part of createReadStream(file, { highWaterMark: 4 << 20 })) hash.update(part as Buffer);
  const actual = hash.digest("hex");
  if (actual !== expected) throw new Error(`La suma SHA-256 de ${name} no coincide con la publicada: el archivo está dañado o incompleto.`);
}
