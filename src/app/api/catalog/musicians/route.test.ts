import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { testUuid } from "@/test/contract-fixtures";

const mocks = vi.hoisted(() => ({ suggestMusicians: vi.fn() }));
vi.mock("@/services/catalog/musicians", () => ({ suggestMusicians: mocks.suggestMusicians, MUSICIANS_MAX_PAGE: 20 }));

import { GET } from "./route";

const get = (query: string) => GET(new NextRequest(`http://localhost/api/catalog/musicians${query}`));

describe("GET /api/catalog/musicians", () => {
  beforeEach(() => {
    mocks.suggestMusicians.mockReset().mockResolvedValue({ musicians: [{ id: testUuid(1), name: "Brian May", bands: ["Queen"] }], hasMore: false });
  });

  it("sugiere músicos del instrumento", async () => {
    const response = await get("?instrument=guitar&page=2");
    expect(response.status).toBe(200);
    expect(mocks.suggestMusicians).toHaveBeenCalledWith("guitar", 2);
    expect(await response.json()).toMatchObject({ musicians: [{ name: "Brian May", bands: ["Queen"] }], hasMore: false });
  });

  it.each(["", "?instrument=harp", "?instrument=guitar&page=0", "?instrument=guitar&page=x", "?instrument=guitar&page=21"])("rechaza %s", async (query) => {
    expect((await get(query)).status).toBe(400);
    expect(mocks.suggestMusicians).not.toHaveBeenCalled();
  });
});
