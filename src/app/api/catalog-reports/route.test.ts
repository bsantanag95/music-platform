import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { ApiError } from "@/lib/api/errors";
import { POST } from "./route";

const mocks = vi.hoisted(() => ({ requireUser: vi.fn(), createCatalogReport: vi.fn() }));

vi.mock("@/services/auth/authorization", () => ({ requireUser: mocks.requireUser }));
vi.mock("@/services/catalog-reports/create", () => ({ createCatalogReport: mocks.createCatalogReport }));

const ID = "00000000-0000-4000-8000-000000000001";
const albumTarget = { type: "release_group", id: ID };

const post = (body: unknown) =>
  POST(new NextRequest("http://localhost/api/catalog-reports", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireUser.mockResolvedValue({ id: "u1" });
  mocks.createCatalogReport.mockResolvedValue({ created: true });
});

describe("POST /api/catalog-reports", () => {
  it("sin sesión responde 401 y no crea nada", async () => {
    mocks.requireUser.mockRejectedValue(new ApiError("AUTH_REQUIRED", 401, "Se requiere una sesión activa"));
    const response = await post({});
    expect(response.status).toBe(401);
    expect(mocks.createCatalogReport).not.toHaveBeenCalled();
  });

  it("201 al crear y 200 si ya había uno abierto igual", async () => {
    const body = { kind: "wrong_data", target: albumTarget, field: "date", details: "Es de 2019" };
    expect((await post(body)).status).toBe(201);
    mocks.createCatalogReport.mockResolvedValue({ created: false });
    const repeated = await post(body);
    expect(repeated.status).toBe(200);
    expect(await repeated.json()).toEqual({ created: false });
  });

  it.each([
    ["géneros: tienen sus votos", { kind: "wrong_data", target: albumTarget, field: "genre", details: "x" }],
    ["un campo de otra ficha", { kind: "wrong_data", target: albumTarget, field: "members", details: "x" }],
    ["un disco que falta sin fuente", { kind: "missing_release", artistId: ID, title: "3:33", releaseType: "album" }],
    ["un detalle vacío", { kind: "missing_info", target: albumTarget, field: "date", details: "   " }],
    ["un enlace javascript:", { kind: "missing_artist", name: "Banda", sourceUrl: "javascript:alert(1)" }],
    ["un enlace file:", { kind: "missing_artist", name: "Banda", sourceUrl: "file:///etc/passwd" }],
    ["un tipo inventado", { kind: "otro" }],
  ])("rechaza %s", async (_label, body) => {
    const response = await post(body);
    expect(response.status).toBe(400);
    expect((await response.json()).code).toBe("VALIDATION_ERROR");
    expect(mocks.createCatalogReport).not.toHaveBeenCalled();
  });

  it("guarda el enlace normalizado y trata uno vacío como ausente", async () => {
    await post({ kind: "wrong_data", target: albumTarget, field: "title", details: "x", sourceUrl: "" });
    expect(mocks.createCatalogReport).toHaveBeenLastCalledWith("u1", expect.objectContaining({ sourceUrl: null }));
    await post({ kind: "missing_artist", name: " Banda ", sourceUrl: "HTTPS://Example.test/a b" });
    expect(mocks.createCatalogReport).toHaveBeenLastCalledWith(
      "u1",
      expect.objectContaining({ name: "Banda", sourceUrl: "https://example.test/a%20b" }),
    );
  });
});

describe("POST /api/catalog-reports, sugerencia de foto", () => {
  const suggestion = { kind: "photo_suggestion", artistId: ID, fileUrl: "https://commons.wikimedia.org/wiki/File:Banda.jpg", confirmed: true };

  it("201 con el enlace y la confirmación", async () => {
    expect((await post(suggestion)).status).toBe(201);
    expect(mocks.createCatalogReport).toHaveBeenLastCalledWith("u1", expect.objectContaining({ kind: "photo_suggestion", confirmed: true }));
  });

  it.each([
    ["sin confirmar que la foto muestra al artista", { ...suggestion, confirmed: false }],
    ["sin enlace", { ...suggestion, fileUrl: "  " }],
    ["con un enlace desmesurado", { ...suggestion, fileUrl: `https://commons.wikimedia.org/wiki/File:${"a".repeat(2100)}.jpg` }],
    ["sin artista", { ...suggestion, artistId: undefined }],
  ])("400 %s", async (_label, body) => {
    const response = await post(body);
    expect(response.status).toBe(400);
    expect((await response.json()).code).toBe("VALIDATION_ERROR");
    expect(mocks.createCatalogReport).not.toHaveBeenCalled();
  });
});
