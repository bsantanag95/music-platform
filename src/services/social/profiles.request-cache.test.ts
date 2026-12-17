import { beforeEach, describe, expect, it, vi } from "vitest";
import { inRequest } from "@/test/request-cache";
import { getProfileByUsername } from "./profiles";
import type { FollowRelation, ProfileVisibility } from "./types";
import { audiencesForProfile } from "./visibility";

// La resolución del perfil se comparte en la petición (`cache()`): se lee una vez por visitante y lo que ve cada uno no cambia.

const mocks = vi.hoisted(() => ({
  limit: vi.fn(),
  getRelationBetween: vi.fn(),
  isBlocking: vi.fn(),
}));

vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  cache: (await import("@/test/request-cache")).requestCache,
}));
vi.mock("@/db", () => ({ db: { select: () => ({ from: () => ({ where: () => ({ limit: mocks.limit }) }) }) } }));
vi.mock("@/services/profiles/affinity", () => ({ countFollowedFollowersOf: vi.fn() }));
vi.mock("./relations", () => ({
  getRelationBetween: mocks.getRelationBetween,
  relationsFor: vi.fn(),
  isBlocking: mocks.isBlocking,
}));

const RELATIONS: Record<string, FollowRelation> = {
  owner: "self",
  follower: "following",
  stranger: "none",
  requester: "requested",
  blockedByOwner: "blocked",
  blocker: "blocked",
};

function ownerWith(profileVisibility: ProfileVisibility) {
  mocks.limit.mockImplementation(async () => [{ id: "owner", username: "ana", displayName: "Ana", profileVisibility }]);
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getRelationBetween.mockImplementation(async (viewerId: string | null) => (viewerId ? RELATIONS[viewerId] : "none"));
  mocks.isBlocking.mockImplementation(async (viewerId: string) => viewerId === "blocker");
});

const ALL: (string | null)[] = [null, ...Object.keys(RELATIONS)];

describe("getProfileByUsername en una petición", () => {
  it("veinte secciones leen una vez la cuenta, la relación y el bloqueo", async () => {
    ownerWith("public");
    await inRequest(() => Promise.all(Array.from({ length: 20 }, () => getProfileByUsername("ana", "stranger"))));
    expect(mocks.limit).toHaveBeenCalledTimes(1);
    expect(mocks.getRelationBetween).toHaveBeenCalledTimes(1);
    expect(mocks.isBlocking).toHaveBeenCalledTimes(1);
  });

  it.each([
    // [visibilidad, accesible para, audiencias visibles]
    ["public", ALL, { anon: ["public"], owner: ["private", "followers", "public"], follower: ["followers", "public"], stranger: ["public"], requester: ["public"], blockedByOwner: [], blocker: [] }],
    ["private", ["owner", "follower"], { anon: [], owner: ["private", "followers", "public"], follower: ["followers", "public"], stranger: [], requester: [], blockedByOwner: [], blocker: [] }],
  ] as const)("perfil %s: cada visitante ve lo suyo aunque todos se resuelvan en la misma petición", async (visibility, accessibleTo, expected) => {
    ownerWith(visibility);
    await inRequest(async () => {
      // Dos pasadas: la segunda sale de la memoria compartida.
      for (let pass = 0; pass < 2; pass++) {
        for (const viewer of ALL) {
          const profile = await getProfileByUsername("ana", viewer);
          expect(profile.accessible, String(viewer)).toBe((accessibleTo as readonly (string | null)[]).includes(viewer));
          expect(profile.relation).toBe(viewer ? RELATIONS[viewer] : "none");
          expect(profile.blockedByMe).toBe(viewer === "blocker");
          expect(audiencesForProfile(profile), String(viewer)).toEqual(expected[(viewer ?? "anon") as keyof typeof expected]);
        }
      }
    });
    expect(mocks.limit).toHaveBeenCalledTimes(ALL.length);
  });

  it("un bloqueo nuevo se nota en la petición siguiente", async () => {
    ownerWith("public");
    expect((await inRequest(() => getProfileByUsername("ana", "stranger"))).relation).toBe("none");
    mocks.getRelationBetween.mockResolvedValue("blocked");
    expect((await inRequest(() => getProfileByUsername("ana", "stranger"))).relation).toBe("blocked");
  });

  it("una cuenta que no existe sigue siendo USER_NOT_FOUND para todas las secciones", async () => {
    mocks.limit.mockResolvedValue([]);
    await inRequest(async () => {
      await expect(getProfileByUsername("nadie", null)).rejects.toMatchObject({ code: "USER_NOT_FOUND" });
      await expect(getProfileByUsername("nadie", null)).rejects.toMatchObject({ code: "USER_NOT_FOUND" });
    });
  });
});
