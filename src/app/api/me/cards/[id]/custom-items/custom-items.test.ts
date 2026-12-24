// @vitest-environment node
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/errors";
import { TierListDetailSchema } from "@/lib/api/schemas/laminas";
import { sampleOf } from "@/test/contract-fixtures";

// Rutas de los elementos propios de una tier list personalizada (openspec: add-tier-list-kinds): validación del cuerpo y de los ids, la
// misma tubería de subida que el avatar (con su tope de intentos) y que la imagen subida se entrega al servicio, que decide si es del dueño.

const ID = "8d2c0c34-6a0f-4f61-9d7b-1f8a2c3d4e5f";
const CUSTOM = "9e3d1d45-7b10-4a72-8e8c-2a9b3d4e5f60";

const mocks = vi.hoisted(() => ({
  user: vi.fn(),
  attempt: vi.fn(),
  add: vi.fn(),
  update: vi.fn(),
  setImage: vi.fn(),
  removeImage: vi.fn(),
  upload: vi.fn(),
}));

vi.mock("@/services/auth/authorization", () => ({ requireUser: mocks.user }));
vi.mock("@/services/auth/rate-limit", () => ({ consumeAuthAttempt: mocks.attempt }));
vi.mock("@/services/laminas/tier-custom-items", () => ({
  addTierCustomItem: mocks.add,
  updateTierCustomItem: mocks.update,
  setTierCustomItemImage: mocks.setImage,
  removeTierCustomItemImage: mocks.removeImage,
}));
vi.mock("@/services/storage", () => ({
  imageService: { upload: mocks.upload },
  StorageError: class StorageError extends Error {
    constructor(
      readonly code: string,
      message: string,
    ) {
      super(message);
    }
  },
  StorageConfigError: class StorageConfigError extends Error {},
}));

import { StorageError } from "@/services/storage";
import { POST } from "./route";
import { PATCH } from "./[customId]/route";
import { DELETE as removeImage, PUT as putImage } from "./[customId]/image/route";

const tier = sampleOf(TierListDetailSchema, { id: ID, entityType: "custom" });
const json = (method: string, body: unknown) =>
  new NextRequest(`http://localhost/api/me/cards/${ID}/custom-items`, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
const context = (id = ID, customId = CUSTOM) => ({ params: Promise.resolve({ id, customId }) });

function upload(file: Blob | null) {
  const form = new FormData();
  if (file) form.set("file", file, "foto.png");
  return new Request(`http://localhost/api/me/cards/${ID}/custom-items/${CUSTOM}/image`, { method: "PUT", body: form });
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.user.mockResolvedValue({ id: "u1" });
  mocks.attempt.mockResolvedValue(true);
  for (const fn of [mocks.add, mocks.update, mocks.setImage, mocks.removeImage]) fn.mockResolvedValue(tier);
  mocks.upload.mockResolvedValue({ id: "img-1" });
});

describe("POST custom-items", () => {
  it("agrega un elemento con su nombre y el texto opcional para la imagen", async () => {
    const res = await POST(json("POST", { name: "Pizza", imageTitle: "Pizza!" }), context());
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ tierList: tier });
    expect(mocks.add).toHaveBeenCalledWith(ID, "u1", { name: "Pizza", imageTitle: "Pizza!" });
  });

  it.each([
    ["sin nombre", { name: "" }],
    ["un nombre de más de 80", { name: "x".repeat(81) }],
    ["un texto para la imagen de más de 40", { name: "x", imageTitle: "y".repeat(41) }],
  ])("rechaza %s", async (_label, body) => {
    expect((await POST(json("POST", body), context())).status).toBe(400);
    expect(mocks.add).not.toHaveBeenCalled();
  });

  it("un id inválido es 404", async () => {
    expect((await POST(json("POST", { name: "x" }), context("x"))).status).toBe(404);
  });
});

describe("PATCH custom-items/[customId]", () => {
  it("renombra o vuelve a automático el texto para la imagen", async () => {
    expect((await PATCH(json("PATCH", { imageTitle: null }), context())).status).toBe(200);
    expect(mocks.update).toHaveBeenCalledWith(ID, "u1", CUSTOM, { imageTitle: null });
  });

  it("un cambio vacío se rechaza", async () => {
    expect((await PATCH(json("PATCH", {}), context())).status).toBe(400);
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("un elemento de otra persona es 404 (lo decide el servicio)", async () => {
    mocks.update.mockRejectedValue(new ApiError("LAMINA_NOT_FOUND", 404, "x"));
    expect((await PATCH(json("PATCH", { name: "x" }), context())).status).toBe(404);
  });
});

describe("PUT/DELETE custom-items/[customId]/image", () => {
  it("sube la imagen como tier-item y la entrega al servicio", async () => {
    const res = await putImage(upload(new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], { type: "image/png" })), context());
    expect(res.status).toBe(200);
    expect(mocks.upload).toHaveBeenCalledWith(expect.objectContaining({ kind: "tier-item" }));
    expect(mocks.setImage).toHaveBeenCalledWith(ID, "u1", CUSTOM, "img-1");
    expect(mocks.attempt).toHaveBeenCalledWith(["tier-item-image:user:u1"], expect.objectContaining({ max: 60 }));
  });

  it("sin archivo es 400 y no sube nada", async () => {
    expect((await putImage(upload(null), context())).status).toBe(400);
    expect(mocks.upload).not.toHaveBeenCalled();
  });

  it("pasado el tope de intentos es 429", async () => {
    mocks.attempt.mockResolvedValue(false);
    const res = await putImage(upload(new Blob(["x"])), context());
    expect(res.status).toBe(429);
    expect((await res.json()).code).toBe("RATE_LIMITED");
  });

  it("un formato que no es imagen es IMAGE_UNSUPPORTED_FORMAT", async () => {
    mocks.upload.mockRejectedValue(new StorageError("UNSUPPORTED_FORMAT", "Formato no soportado"));
    const res = await putImage(upload(new Blob(["no soy una imagen"])), context());
    expect(res.status).toBe(400);
    expect((await res.json()).code).toBe("IMAGE_UNSUPPORTED_FORMAT");
    expect(mocks.setImage).not.toHaveBeenCalled();
  });

  it("quitar la imagen", async () => {
    expect((await removeImage(new Request("http://localhost", { method: "DELETE" }), context())).status).toBe(200);
    expect(mocks.removeImage).toHaveBeenCalledWith(ID, "u1", CUSTOM);
  });

  it("ids inválidos son 404 sin subir nada", async () => {
    expect((await putImage(upload(new Blob(["x"])), context(ID, "x"))).status).toBe(404);
    expect(mocks.upload).not.toHaveBeenCalled();
  });
});
