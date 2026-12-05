import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/errors";
import { GET } from "./route";

const mocks = vi.hoisted(() => ({ requireUser: vi.fn(), listShelfArtists: vi.fn() }));

vi.mock("@/services/auth/authorization", () => ({ requireUser: mocks.requireUser }));
vi.mock("@/services/onboarding/shelf-artists", () => ({ listShelfArtists: mocks.listShelfArtists }));

const user = { id: "00000000-0000-4000-8000-000000000001" };

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireUser.mockResolvedValue(user);
});

describe("GET /api/me/onboarding/suggested-artists", () => {
  it("devuelve los artistas de la estantería de la persona, sin caché compartida", async () => {
    const artists = [{ id: "a1", name: "Radiohead", disambiguation: null, albumCount: 2 }];
    mocks.listShelfArtists.mockResolvedValue(artists);

    const res = await GET();

    expect(res.status).toBe(200);
    expect(mocks.listShelfArtists).toHaveBeenCalledWith(user.id);
    expect(res.headers.get("Cache-Control")).toBe("private, no-store");
    expect(await res.json()).toEqual({ artists });
  });

  it("sin sesión responde 401", async () => {
    mocks.requireUser.mockRejectedValue(new ApiError("AUTH_REQUIRED", 401, "Sesión requerida"));

    const res = await GET();

    expect(res.status).toBe(401);
    expect(mocks.listShelfArtists).not.toHaveBeenCalled();
  });
});
