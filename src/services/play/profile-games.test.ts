import { beforeEach, describe, expect, it, vi } from "vitest";

// Los juegos de un perfil (openspec: redesign-profile-tournaments, spec profile-tournaments): quién ve qué.

const mocks = vi.hoisted(() => ({ profile: vi.fn(), count: vi.fn(), list: vi.fn() }));
vi.mock("@/services/social/profiles", () => ({ getProfileByUsername: mocks.profile }));
vi.mock("./my-games", () => ({ countMyGames: mocks.count, listMyGames: mocks.list }));

import { countProfileGames, listProfileGames, totalOf } from "./profile-games";

const profile = (relation: string, profileVisibility = "public") => ({ id: "owner", relation, profileVisibility, blockedByMe: false });
const TABS = ["brackets", "live", "leagues", "duels"];

beforeEach(() => {
  vi.clearAllMocks();
  mocks.count.mockResolvedValue({ brackets: 1, rankings: 9, leagues: 2, live: 3, duels: 4 });
  mocks.list.mockResolvedValue([]);
});

describe("profile-games", () => {
  it("una visita de un perfil público: solo cuadros públicos y nada oculto, sin tier lists ni Tops", async () => {
    mocks.profile.mockResolvedValue(profile("none"));
    expect(totalOf(await countProfileGames("ana", null))).toBe(10);
    expect(mocks.count).toHaveBeenCalledWith("owner", { audiences: ["public"] }, TABS);
    await listProfileGames("ana", null, { limit: 6 });
    expect(mocks.list).toHaveBeenCalledWith("owner", expect.objectContaining({ visibility: { audiences: ["public"] }, tabs: TABS, faces: true, limit: 6 }));
  });

  it("quien la sigue ve también sus cuadros para seguidores", async () => {
    mocks.profile.mockResolvedValue(profile("following"));
    await countProfileGames("ana", "v");
    expect(mocks.count.mock.calls[0]![1].audiences).toEqual(expect.arrayContaining(["public", "followers"]));
    expect(mocks.count.mock.calls[0]![1].audiences).not.toContain("private");
  });

  it("la dueña lo ve todo, también lo oculto", async () => {
    mocks.profile.mockResolvedValue(profile("self"));
    await countProfileGames("ana", "owner");
    expect(mocks.count).toHaveBeenCalledWith("owner", undefined, TABS);
  });

  it("un perfil privado que no se puede ver: nada, sin consultar los juegos", async () => {
    mocks.profile.mockResolvedValue(profile("none", "private"));
    expect(await countProfileGames("ana", null)).toBeNull();
    expect(await listProfileGames("ana", null)).toEqual([]);
    expect(mocks.count).not.toHaveBeenCalled();
    expect(mocks.list).not.toHaveBeenCalled();
  });
});
