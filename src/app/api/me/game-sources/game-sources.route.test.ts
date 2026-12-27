// @vitest-environment node
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/errors";
import { AwardSourceCategoriesResponseSchema, AwardSourcesResponseSchema, ListSourcesResponseSchema, VersusPairResponseSchema } from "@/lib/api/schemas/games";
import { sampleOf, testUuid } from "@/test/contract-fixtures";

// Qué se puede usar como fuente de participantes (openspec: add-tournament-entrant-sources).

const mocks = vi.hoisted(() => ({ user: vi.fn(), awards: vi.fn(), ceremony: vi.fn(), winners: vi.fn(), lists: vi.fn(), between: vi.fn(), tones: vi.fn() }));
vi.mock("@/services/auth/authorization", () => ({ requireUser: mocks.user }));
vi.mock("@/services/games/award-sources", () => ({
  listAwardSources: mocks.awards,
  listCeremonyCategories: mocks.ceremony,
  listAwardWinnerCategories: mocks.winners,
}));
vi.mock("@/services/games/list-sources", () => ({ listOfficialListSources: mocks.lists }));

vi.mock("@/services/tournaments/tournaments", () => ({ findVersusBetween: mocks.between }));
vi.mock("@/services/tournaments/versus", () => ({ versusTones: mocks.tones }));

import { GET as getAwards } from "./awards/route";
import { GET as getLists } from "./lists/route";
import { GET as getVersus } from "./versus/route";

const ID = testUuid(1);
const awards = (query = "") => getAwards(new NextRequest(`http://localhost/api/me/game-sources/awards${query}`));
const lists = (query = "") => getLists(new NextRequest(`http://localhost/api/me/game-sources/lists${query}`));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.user.mockResolvedValue({ id: "u1" });
  mocks.awards.mockResolvedValue(sampleOf(AwardSourcesResponseSchema).awards);
  mocks.ceremony.mockResolvedValue(sampleOf(AwardSourceCategoriesResponseSchema).categories);
  mocks.winners.mockResolvedValue(sampleOf(AwardSourceCategoriesResponseSchema).categories);
  mocks.lists.mockResolvedValue(sampleOf(ListSourcesResponseSchema).lists);
});

describe("GET /api/me/game-sources/awards", () => {
  it("sin parámetros devuelve los premios con sus ceremonias", async () => {
    const response = await awards();
    expect(response.status).toBe(200);
    expect(AwardSourcesResponseSchema.safeParse(await response.json()).success).toBe(true);
    expect(mocks.ceremony).not.toHaveBeenCalled();
  });

  it("con una ceremonia, sus categorías", async () => {
    const response = await awards(`?ceremonyId=${ID}`);
    expect(response.status).toBe(200);
    expect(mocks.ceremony).toHaveBeenCalledWith(ID);
    expect(AwardSourceCategoriesResponseSchema.safeParse(await response.json()).success).toBe(true);
  });

  it("con un premio, las categorías con ganadores de todas sus ceremonias", async () => {
    expect((await awards("?awardSlug=grammy")).status).toBe(200);
    expect(mocks.winners).toHaveBeenCalledWith("grammy");
  });

  it.each([`?ceremonyId=x`, `?awardSlug=No%20Es`, `?ceremonyId=${ID}&awardSlug=grammy`])("rechaza %s", async (query) => {
    expect((await awards(query)).status).toBe(400);
    expect(mocks.awards).not.toHaveBeenCalled();
    expect(mocks.ceremony).not.toHaveBeenCalled();
    expect(mocks.winners).not.toHaveBeenCalled();
  });

  it("exige sesión", async () => {
    mocks.user.mockRejectedValue(new ApiError("AUTH_REQUIRED", 401, "Sin sesión"));
    expect((await awards()).status).toBe(401);
    expect(mocks.awards).not.toHaveBeenCalled();
  });
});

describe("GET /api/me/game-sources/lists", () => {
  it("devuelve las listas oficiales del tipo", async () => {
    const response = await lists("?type=release-group");
    expect(response.status).toBe(200);
    expect(mocks.lists).toHaveBeenCalledWith("release-group");
    expect(ListSourcesResponseSchema.safeParse(await response.json()).success).toBe(true);
  });

  it.each(["", "?type=label"])("rechaza un tipo que no es válido (%s)", async (query) => {
    expect((await lists(query)).status).toBe(400);
    expect(mocks.lists).not.toHaveBeenCalled();
  });

  it("exige sesión", async () => {
    mocks.user.mockRejectedValue(new ApiError("AUTH_REQUIRED", 401, "Sin sesión"));
    expect((await lists("?type=artist")).status).toBe(401);
  });
});

describe("GET /api/me/game-sources/versus (add-versus-albums, add-versus-artists)", () => {
  const [A, B] = [testUuid(2), testUuid(3)];
  const versus = (query: string) => getVersus(new NextRequest(`http://localhost/api/me/game-sources/versus${query}`));
  const pair = sampleOf(VersusPairResponseSchema);
  beforeEach(() => {
    mocks.between.mockResolvedValue(null);
    mocks.tones.mockResolvedValue(pair.tones);
  });

  it("devuelve los colores y el duelo que ya existe, o ninguno", async () => {
    const none = await versus(`?mode=albumSongs&a=${A}&b=${B}`);
    expect(none.status).toBe(200);
    expect(VersusPairResponseSchema.parse(await none.json())).toEqual({ versus: null, tones: pair.tones });
    const found = { id: ID, title: "A contra B", plays: 4 };
    mocks.between.mockResolvedValue(found);
    expect((await (await versus(`?mode=artistAlbums&a=${A}&b=${B}`)).json()).versus).toEqual(found);
    expect(mocks.between).toHaveBeenLastCalledWith("artistAlbums", A, B);
    expect(mocks.tones).toHaveBeenLastCalledWith("artist", A, B);
  });

  it.each(["", `?a=${A}&b=${B}`, `?mode=otro&a=${A}&b=${B}`, `?mode=albumSongs&a=${A}`, `?mode=albumSongs&a=${A}&b=x`, `?mode=albumSongs&a=${A}&b=${A}`])("rechaza «%s»: hacen falta el modo y dos lados distintos", async (query) => {
    expect((await versus(query)).status).toBe(400);
    expect(mocks.between).not.toHaveBeenCalled();
  });

  it("exige sesión", async () => {
    mocks.user.mockRejectedValue(new ApiError("AUTH_REQUIRED", 401, "Sin sesión"));
    expect((await versus(`?mode=albumSongs&a=${A}&b=${B}`)).status).toBe(401);
  });
});
