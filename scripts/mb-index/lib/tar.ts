// Lector mínimo de tar en streaming. El volcado son 7,9 GB comprimidos: se lee una vez, sin extraerlo a disco, y cada tabla
// pasa a `COPY` según llega. El `tar` del sistema no sirve para eso: al escribir varios archivos en la salida estándar los une
// sin separarlos, y el de Windows no es el de Linux.

const BLOCK = 512;

export interface TarEntry {
  name: string;
  size: number;
  /** Contenido del archivo. Lo que no se lea se descarta al pedir la entrada siguiente. */
  body: AsyncGenerator<Buffer>;
}

/** Campo numérico de la cabecera: octal en ASCII o, en archivos de 8 GB o más, binario con el primer bit encendido. */
function readNumber(field: Buffer): number {
  if (field[0]! & 0x80) {
    let value = field[0]! & 0x7f;
    for (const byte of field.subarray(1)) value = value * 256 + byte;
    return value;
  }
  const text = field.toString("latin1").replace(/\0.*$/s, "").trim();
  return text ? parseInt(text, 8) : 0;
}

const readText = (field: Buffer) => field.toString("utf8").replace(/\0.*$/s, "");

export async function* readTar(source: AsyncIterable<Buffer>): AsyncGenerator<TarEntry> {
  const input = source[Symbol.asyncIterator]();
  let pending: Buffer = Buffer.alloc(0);

  /** Hasta `max` bytes seguidos; `null` al terminar la entrada. */
  async function chunk(max: number): Promise<Buffer | null> {
    while (pending.length === 0) {
      const next = await input.next();
      if (next.done) return null;
      pending = next.value;
    }
    const out = pending.subarray(0, max);
    pending = pending.subarray(out.length);
    return out;
  }

  async function block(): Promise<Buffer | null> {
    const parts: Buffer[] = [];
    let missing = BLOCK;
    while (missing > 0) {
      const part = await chunk(missing);
      if (!part) {
        if (parts.length === 0) return null;
        throw new Error("El archivo tar está cortado");
      }
      parts.push(part);
      missing -= part.length;
    }
    return Buffer.concat(parts);
  }

  try {
    for (;;) {
      const header = await block();
      // Un bloque de ceros marca el final.
      if (!header || header.every((byte) => byte === 0)) return;
      const prefix = header.toString("latin1", 257, 262) === "ustar" ? readText(header.subarray(345, 500)) : "";
      const base = readText(header.subarray(0, 100));
      const size = readNumber(header.subarray(124, 136));
      if (!Number.isSafeInteger(size) || size < 0) throw new Error("Cabecera tar inválida");
      let left = size;
      const body = async function* (): AsyncGenerator<Buffer> {
        while (left > 0) {
          const part = await chunk(left);
          if (!part) throw new Error("El archivo tar está cortado");
          left -= part.length;
          yield part;
        }
      };
      yield { name: prefix ? `${prefix}/${base}` : base, size, body: body() };
      left += (BLOCK - (size % BLOCK)) % BLOCK;
      while (left > 0) {
        const part = await chunk(left);
        if (!part) throw new Error("El archivo tar está cortado");
        left -= part.length;
      }
    }
  } finally {
    await input.return?.();
  }
}
