import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api/errors";
import { JSON_BODY_MAX_BYTES, readBodyBytes, readJsonBody } from "./request-body";

function post(body: BodyInit | null, headers: Record<string, string> = {}) {
  return new Request("http://localhost/api/x", {
    method: "POST",
    body,
    headers: { "content-type": "application/json", ...headers },
    duplex: "half",
  } as RequestInit);
}

/** Cuerpo en streaming sin `Content-Length`, como una subida chunked. */
function chunked(chunks: number, chunkBytes: number) {
  let sent = 0;
  const stream = new ReadableStream<Uint8Array>({
    pull(controller) {
      if (sent >= chunks) return controller.close();
      sent += 1;
      controller.enqueue(new Uint8Array(chunkBytes).fill(0x20));
    },
  });
  return { request: post(stream), sentChunks: () => sent };
}

async function rejection(promise: Promise<unknown>) {
  try {
    await promise;
  } catch (err) {
    return err;
  }
  throw new Error("se esperaba un error");
}

describe("readJsonBody", () => {
  it("devuelve el JSON del cuerpo", async () => {
    await expect(readJsonBody(post(JSON.stringify({ a: 1 })))).resolves.toEqual({ a: 1 });
  });

  it("devuelve null con cuerpo vacío o que no es JSON, como el `.catch(() => null)` que reemplaza", async () => {
    await expect(readJsonBody(post(null))).resolves.toBeNull();
    await expect(readJsonBody(post(""))).resolves.toBeNull();
    await expect(readJsonBody(post("{nope"))).resolves.toBeNull();
  });

  it("rechaza con 413 un cuerpo que declara más del máximo, sin leerlo", async () => {
    const err = await rejection(readJsonBody(post("{}", { "content-length": String(JSON_BODY_MAX_BYTES + 1) })));
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({ code: "PAYLOAD_TOO_LARGE", status: 413 });
  });

  it("corta un cuerpo chunked sin Content-Length en cuanto supera el máximo", async () => {
    const { request, sentChunks } = chunked(1000, 16 * 1024);
    const err = await rejection(readJsonBody(request));
    expect(err).toMatchObject({ code: "PAYLOAD_TOO_LARGE", status: 413 });
    // 128 KB son 8 trozos de 16 KB: se corta en el noveno, lejos de los 1000.
    expect(sentChunks()).toBeLessThan(20);
  });

  it("acepta un cuerpo justo en el máximo", async () => {
    const body = JSON.stringify({ text: "x".repeat(JSON_BODY_MAX_BYTES - 20) });
    expect(new TextEncoder().encode(body).byteLength).toBeLessThanOrEqual(JSON_BODY_MAX_BYTES);
    await expect(readJsonBody(post(body))).resolves.toMatchObject({ text: expect.any(String) });
  });
});

describe("readJsonBody exige JSON", () => {
  it("rechaza con 415 un cuerpo text/plain, el que puede mandar un formulario de otro sitio (CSRF de login)", async () => {
    const forged = new Request("http://localhost/api/auth/login", {
      method: "POST",
      headers: { "content-type": "text/plain" },
      body: '{"identifier":"atacante","password":"x","pad":"="}',
    });
    await expect(readJsonBody(forged)).rejects.toMatchObject({ code: "UNSUPPORTED_MEDIA_TYPE", status: 415 });
  });

  it("acepta application/json con charset y los tipos +json", async () => {
    await expect(readJsonBody(post("{}", { "content-type": "application/json; charset=utf-8" }))).resolves.toEqual({});
    await expect(readJsonBody(post("{}", { "content-type": "application/merge-patch+json" }))).resolves.toEqual({});
  });

  it("un cuerpo vacío no necesita tipo", async () => {
    await expect(readJsonBody(new Request("http://localhost/api/x", { method: "POST" }))).resolves.toBeNull();
  });
});

describe("readBodyBytes", () => {
  it("respeta un máximo propio", async () => {
    await expect(readBodyBytes(post("12345"), 5)).resolves.toHaveLength(5);
    await expect(readBodyBytes(post("123456"), 5)).rejects.toMatchObject({ code: "PAYLOAD_TOO_LARGE" });
  });
});
