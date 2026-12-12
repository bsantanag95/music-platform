import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ after: vi.fn() }));

vi.mock("@/db", () => ({ db: {} }));
vi.mock("next/server", () => ({ after: mocks.after }));

const { scheduleArtistVideosSync } = await import("./artist-videos");

beforeEach(() => vi.clearAllMocks());

describe("scheduleArtistVideosSync", () => {
  it("programa la búsqueda después de responder", () => {
    scheduleArtistVideosSync("crue");
    expect(mocks.after).toHaveBeenCalledTimes(1);
  });

  it("fuera de una request de Next se omite sin fallar", () => {
    mocks.after.mockImplementationOnce(() => {
      throw new Error("`after` was called outside a request scope");
    });
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    expect(() => scheduleArtistVideosSync("crue")).not.toThrow();
    warn.mockRestore();
  });
});
