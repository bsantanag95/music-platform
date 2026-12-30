// Descarga del último volcado publicado, sin guardarlo en disco (openspec: add-mb-search-index-phase3, D2).

export const DUMPS_URL = "https://data.metabrainz.org/pub/musicbrainz/data/fullexport";
const ARCHIVE = "mbdump.tar.bz2";

/** Intentos seguidos sin avanzar antes de rendirse. Avanzar de verdad pone la cuenta a cero: 7,9 GB pueden cortarse varias veces. */
const MAX_FAILURES = 8;
const PROGRESS_BYTES = 16 << 20;
const STALL_MS = 60_000;

export interface RemoteDump {
  /** Carpeta publicada, p. ej. `20261230-002619`. */
  folder: string;
  createdAt: Date;
  url: string;
  sha256: string;
}

class PermanentError extends Error {}

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchText(url: string): Promise<string> {
  const response = await fetch(url, { signal: AbortSignal.timeout(STALL_MS) });
  if (!response.ok) throw new Error(`${url} respondió ${response.status}`);
  return response.text();
}

/** Fecha de una carpeta de volcados (UTC). */
export function folderDate(folder: string): Date {
  const match = /^(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})(\d{2})$/.exec(folder);
  const date = match ? new Date(`${match[1]}-${match[2]}-${match[3]}T${match[4]}:${match[5]}:${match[6]}Z`) : null;
  if (!date || Number.isNaN(date.getTime())) throw new Error(`«${folder}» no es una carpeta de volcados`);
  return date;
}

/** Suma publicada de un archivo en el texto de `SHA256SUMS`. */
export function publishedSum(sums: string, name: string): string {
  const sum = sums
    .split(/\r?\n/)
    .map((line) => /^([0-9a-f]{64})\s+\*?(\S+)$/i.exec(line.trim()))
    .find((match) => match?.[2] === name)?.[1];
  if (!sum) throw new Error(`SHA256SUMS no trae la suma de ${name}`);
  return sum.toLowerCase();
}

export async function latestDump(base = DUMPS_URL): Promise<RemoteDump> {
  const folder = (await fetchText(`${base}/LATEST`)).trim();
  const createdAt = folderDate(folder);
  const sha256 = publishedSum(await fetchText(`${base}/${folder}/SHA256SUMS`), ARCHIVE);
  return { folder, createdAt, sha256, url: `${base}/${folder}/${ARCHIVE}` };
}

/** Si lo que está en servicio ya es ese volcado o uno posterior. Su `TIMESTAMP` difiere en segundos del nombre de la carpeta. */
export function alreadyServed(served: Date | null, dump: Pick<RemoteDump, "createdAt">): boolean {
  return served !== null && served.getTime() >= dump.createdAt.getTime() - 3_600_000;
}

/** Los bytes del archivo en orden. Si la conexión se corta o se detiene, sigue donde iba. */
export async function* download(
  url: string,
  { retryMs = 5_000, stallMs = STALL_MS, onRetry = () => {} }: { retryMs?: number; stallMs?: number; onRetry?: (line: string) => void } = {},
): AsyncGenerator<Buffer> {
  let offset = 0;
  let total: number | null = null;
  let failures = 0;
  let reached = 0;
  for (;;) {
    const abort = new AbortController();
    /** Solo cuenta la espera de la red: si quien consume va lento, la descarga no está detenida. */
    const watched = async <T>(work: Promise<T>): Promise<T> => {
      const timer = setTimeout(() => abort.abort(new Error("la descarga se detuvo")), stallMs);
      try {
        return await work;
      } finally {
        clearTimeout(timer);
      }
    };
    try {
      const response = await watched(fetch(url, { signal: abort.signal, headers: offset > 0 ? { range: `bytes=${offset}-` } : {} }));
      if (!response.ok) {
        const message = `la descarga respondió ${response.status}`;
        const retriable = response.status >= 500 || response.status === 408 || response.status === 429;
        throw retriable ? new Error(message) : new PermanentError(message);
      }
      if (offset > 0 && !response.headers.get("content-range")?.startsWith(`bytes ${offset}-`)) {
        throw new PermanentError("el servidor no permite reanudar la descarga");
      }
      total ??= Number(response.headers.get("content-length")) || null;
      if (!response.body) throw new Error("respuesta sin contenido");
      const reader = response.body.getReader();
      for (;;) {
        const { done, value } = await watched(reader.read());
        if (done) break;
        offset += value.byteLength;
        yield Buffer.from(value.buffer, value.byteOffset, value.byteLength);
      }
      if (total === null || offset >= total) return;
      throw new Error("la conexión se cerró antes del final");
    } catch (error) {
      if (error instanceof PermanentError) throw error;
      if (offset - reached >= PROGRESS_BYTES) failures = 0;
      reached = offset;
      const message = error instanceof Error ? error.message : String(error);
      if (++failures >= MAX_FAILURES) throw new Error(`No se pudo bajar el volcado tras ${MAX_FAILURES} intentos seguidos: ${message}`);
      onRetry(`descarga cortada en ${(offset / 1e9).toFixed(2)} GB (${message}): se reanuda`);
      await pause(Math.min(retryMs * 2 ** (failures - 1), 60_000));
    } finally {
      // También si quien consume se va antes del final: sin esto la conexión seguiría abierta.
      abort.abort();
    }
  }
}
