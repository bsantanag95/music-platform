import { NextRequest } from "next/server";
import { describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/errors";
import { ExploreCrossAlbumSchema } from "@/lib/api/schemas/explore";
import { sampleOf } from "@/test/contract-fixtures";
import { GET } from "./route";

const mocks = vi.hoisted(() => ({ listCrossAlbums: vi.fn() }));
vi.mock("@/services/discovery/cross", () => ({ listCrossAlbums: mocks.listCrossAlbums }));

const get = (query: string) => GET(new NextRequest(`http://localhost/api/explore/cross${query}`));

describe("GET /api/explore/cross", () => {
  it("devuelve los discos del cruce sin pedir sesión", async () => {
    const album = sampleOf(ExploreCrossAlbumSchema, { title: "Disco", artistName: "Artista" });
    mocks.listCrossAlbums.mockResolvedValue([album]);

    const response = await get("?sound=rock&decade=1970");

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ albums: [album] });
    expect(mocks.listCrossAlbums).toHaveBeenCalledWith("rock", "1970");
  });

  it("sin década pide todas las épocas", async () => {
    mocks.listCrossAlbums.mockResolvedValue([]);
    await get("?sound=jazz");
    expect(mocks.listCrossAlbums).toHaveBeenLastCalledWith("jazz", null);
  });

  it("un cruce inválido responde 400 VALIDATION_ERROR", async () => {
    mocks.listCrossAlbums.mockRejectedValue(new ApiError("VALIDATION_ERROR", 400, "El cruce no es válido"));
    const response = await get("?sound=korean");
    expect(response.status).toBe(400);
    expect((await response.json()).code).toBe("VALIDATION_ERROR");
  });
});
