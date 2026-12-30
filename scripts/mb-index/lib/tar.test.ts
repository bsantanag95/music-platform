import { describe, expect, it } from "vitest";
import { tarOf } from "./mini-dump";
import { readTar } from "./tar";

async function* inChunks(buffer: Buffer, size: number): AsyncGenerator<Buffer> {
  for (let at = 0; at < buffer.length; at += size) yield buffer.subarray(at, at + size);
}

async function textOf(body: AsyncIterable<Buffer>): Promise<string> {
  const parts: Buffer[] = [];
  for await (const part of body) parts.push(part);
  return Buffer.concat(parts).toString("utf8");
}

const files = [["a", "hola"], ["mbdump/vacia", ""], ["mbdump/larga", "ñ".repeat(700)], ["b", "x".repeat(512)]] as const;

describe("readTar", () => {
  // Los trozos que entrega la descompresión no respetan los bloques de 512 del tar.
  it.each([1, 7, 512, 513, 100_000])("lee cada archivo entero con trozos de %i bytes", async (size) => {
    const read: [string, string][] = [];
    for await (const entry of readTar(inChunks(tarOf(files), size))) read.push([entry.name, await textOf(entry.body)]);
    expect(read).toEqual(files);
  });

  it("salta lo que no se lee", async () => {
    const names: string[] = [];
    for await (const entry of readTar(inChunks(tarOf(files), 100))) names.push(entry.name);
    expect(names).toEqual(files.map(([name]) => name));
  });

  it("falla con un archivo cortado en vez de dar una tabla incompleta", async () => {
    const cut = tarOf(files).subarray(0, 512 + 512 + 512 + 512 + 600);
    await expect(async () => {
      for await (const entry of readTar(inChunks(cut, 100))) await textOf(entry.body);
    }).rejects.toThrow("cortado");
  });
});
