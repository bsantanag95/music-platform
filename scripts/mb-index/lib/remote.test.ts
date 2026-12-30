import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import { alreadyServed, download, folderDate, latestDump, publishedSum } from "./remote";

const content = Buffer.from(Array.from({ length: 5_000 }, (_, index) => index % 251));
const SUM = "ab".repeat(32);
let server: Server | null = null;

/** Servidor que entrega `content` y corta cada respuesta a los `cut` bytes. */
async function serve(cut: number, { ranges = true, status }: { ranges?: boolean; status?: number } = {}) {
  const starts: number[] = [];
  server = createServer((request, response) => {
    if (request.url === "/LATEST") return void response.end("20261230-002619\n");
    if (request.url === "/20261230-002619/SHA256SUMS") return void response.end(`${"0".repeat(64)} *otro.tar.bz2\n${SUM} *mbdump.tar.bz2\n`);
    const start = Number(/bytes=(\d+)-/.exec(request.headers.range ?? "")?.[1] ?? 0);
    starts.push(start);
    if (status) return void response.writeHead(status).end();
    const partial = ranges && start > 0;
    response.writeHead(partial ? 206 : 200, {
      "content-length": content.length - (partial ? start : 0),
      ...(partial ? { "content-range": `bytes ${start}-${content.length - 1}/${content.length}` } : {}),
    });
    const from = partial ? start : 0;
    const part = content.subarray(from, from + cut);
    if (from + cut >= content.length) response.end(part);
    else response.write(part, () => response.destroy());
  });
  await new Promise<void>((resolve) => server!.listen(0, "127.0.0.1", resolve));
  return { base: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, starts };
}

async function read(url: string): Promise<Buffer> {
  const parts: Buffer[] = [];
  for await (const part of download(url, { retryMs: 1 })) parts.push(part);
  return Buffer.concat(parts);
}

afterEach(() => {
  server?.closeAllConnections();
  server?.close();
  server = null;
});

describe("descarga del volcado", () => {
  it("lee la carpeta, la suma y la dirección del último", async () => {
    const { base } = await serve(content.length);
    expect(await latestDump(base)).toEqual({
      folder: "20261230-002619",
      createdAt: new Date("2026-12-30T00:26:19Z"),
      sha256: SUM,
      url: `${base}/20261230-002619/mbdump.tar.bz2`,
    });
  });

  it("si se corta, sigue donde iba y entrega los mismos bytes", async () => {
    const { base, starts } = await serve(2_000);
    expect((await read(`${base}/x`)).equals(content)).toBe(true);
    expect(starts).toEqual([0, 2_000, 4_000]);
  });

  it("no mezcla bytes si el servidor no sabe reanudar", async () => {
    const { base } = await serve(2_000, { ranges: false });
    await expect(read(`${base}/x`)).rejects.toThrow("no permite reanudar");
  });

  it("no insiste si el volcado ya no existe, y se rinde si el servidor no se recupera", async () => {
    const gone = await serve(0, { status: 404 });
    await expect(read(`${gone.base}/x`)).rejects.toThrow("404");
    expect(gone.starts).toHaveLength(1);
    server!.close();
    const down = await serve(0, { status: 503 });
    await expect(read(`${down.base}/x`)).rejects.toThrow("tras 8 intentos");
    expect(down.starts).toHaveLength(8);
  });

  it("rechaza carpetas y sumas que no lo son", () => {
    expect(() => folderDate("<!DOCTYPE HTML>")).toThrow("no es una carpeta");
    expect(() => publishedSum(`${SUM} *otro.tar.bz2`, "mbdump.tar.bz2")).toThrow("no trae la suma");
  });

  it("reconoce el volcado que ya está en servicio", () => {
    const dump = { createdAt: folderDate("20261230-002619") };
    expect(alreadyServed(new Date("2026-12-30T00:26:20.345Z"), dump)).toBe(true);
    expect(alreadyServed(new Date("2026-12-26T00:26:20Z"), dump)).toBe(false);
    expect(alreadyServed(null, dump)).toBe(false);
  });
});
