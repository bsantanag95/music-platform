// @vitest-environment node
import sharp from "sharp";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  fetchImageBytes: vi.fn(),
  set: vi.fn(),
  tasks: [] as Array<() => Promise<void>>,
}));
vi.mock("@/services/share/images", () => ({ fetchImageBytes: mocks.fetchImageBytes }));
vi.mock("@/lib/background", () => ({
  scheduleBackground: (_label: string, task: () => Promise<void>) => void mocks.tasks.push(task),
}));
vi.mock("@/db", () => ({
  db: { update: () => ({ set: (values: unknown) => (mocks.set(values), { where: async () => {} }) }) },
}));

import { currentCoverColor, needsCoverColor, refreshCoverColor, scheduleCoverColors } from "./cover-color";

const url = (n: number) => `https://coverartarchive.org/release-group/${n}/front-250`;
const row = (n: number, source: string | null = null, color: string | null = null) => ({
  releaseGroupId: `rg-${n}`,
  coverThumbUrl: url(n),
  coverColor: color,
  coverColorSource: source,
});
const png = () => sharp({ create: { width: 8, height: 8, channels: 3, background: "#0a0a0a" } }).png().toBuffer();

beforeEach(() => {
  mocks.fetchImageBytes.mockReset();
  mocks.set.mockReset();
  mocks.tasks.length = 0;
});

describe("color vigente", () => {
  it("vale solo si salió de la carátula actual", () => {
    expect(currentCoverColor(row(1, url(1), "#112233"))).toBe("#112233");
    expect(currentCoverColor(row(1, url(2), "#112233"))).toBeNull();
    expect(currentCoverColor({ ...row(1, url(1), "#112233"), coverThumbUrl: null })).toBeNull();
  });

  it("falta si hay carátula y no se intentó; una ilegible ya se intentó", () => {
    expect(needsCoverColor(row(1))).toBe(true);
    expect(needsCoverColor(row(1, url(2), "#112233"))).toBe(true);
    expect(needsCoverColor(row(1, url(1)))).toBe(false);
    expect(needsCoverColor({ coverThumbUrl: null, coverColor: null, coverColorSource: null })).toBe(false);
  });
});

describe("refreshCoverColor", () => {
  it("guarda el color con su origen", async () => {
    mocks.fetchImageBytes.mockResolvedValue(await png());
    expect(await refreshCoverColor("rg-1", url(1))).toBe("saved");
    expect(mocks.set).toHaveBeenCalledWith({ coverColor: expect.stringMatching(/^#/), coverColorSource: url(1) });
  });

  it("sin descarga no guarda nada", async () => {
    mocks.fetchImageBytes.mockResolvedValue(null);
    expect(await refreshCoverColor("rg-1", url(1))).toBe("unavailable");
    expect(mocks.set).not.toHaveBeenCalled();
  });

  it("una imagen ilegible queda marcada, sin color", async () => {
    mocks.fetchImageBytes.mockResolvedValue(Buffer.from("no"));
    expect(await refreshCoverColor("rg-1", url(1))).toBe("unreadable");
    expect(mocks.set).toHaveBeenCalledWith({ coverColor: null, coverColorSource: url(1) });
  });
});

describe("scheduleCoverColors", () => {
  it("programa solo los que faltan, una vez por álbum, y sigue si uno falla", async () => {
    mocks.fetchImageBytes.mockRejectedValueOnce(new Error("red")).mockResolvedValue(await png());
    scheduleCoverColors([row(10), row(10), row(11), row(12, url(12), "#112233")]);
    expect(mocks.tasks).toHaveLength(1);
    await mocks.tasks[0]!();
    expect(mocks.fetchImageBytes.mock.calls.map(([src]) => src)).toEqual([url(10), url(11)]);
    expect(mocks.set).toHaveBeenCalledTimes(1);
  });

  it("no vuelve a pedir enseguida una carátula recién intentada", async () => {
    mocks.fetchImageBytes.mockResolvedValue(null);
    scheduleCoverColors([row(20)]);
    await mocks.tasks[0]!();
    scheduleCoverColors([row(20)]);
    expect(mocks.tasks).toHaveLength(1);
  });

  it("sin pendientes no programa nada", () => {
    scheduleCoverColors([row(30, url(30), "#112233")]);
    expect(mocks.tasks).toHaveLength(0);
  });
});
