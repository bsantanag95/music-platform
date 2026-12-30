import { describe, expect, it } from "vitest";
import { judgeMbIndexDb } from "./guard";

const base = "postgres://user:clave@localhost:5433";
const DATABASE_URL = `${base}/music_platform`;

describe("judgeMbIndexDb", () => {
  it("acepta una base aparte con «mbindex» en el nombre", () => {
    const verdict = judgeMbIndexDb({ DATABASE_URL, MB_INDEX_DATABASE_URL: `${base}/music_platform_mbindex` });
    expect(verdict).toEqual({
      ok: true,
      target: { url: `${base}/music_platform_mbindex`, database: "music_platform_mbindex", maintenanceUrl: `${base}/postgres` },
    });
  });

  it.each([
    ["sin variable", undefined],
    ["la principal", DATABASE_URL],
    ["la de scratch", `${base}/music_platform_scratch`],
    ["la de carga", `${base}/music_platform_loadtest`],
    ["una palabra que solo lo contiene", `${base}/nombindexado`],
    ["otro protocolo", "mysql://localhost/x_mbindex"],
    ["sin nombre", base],
  ])("rechaza %s", (_, MB_INDEX_DATABASE_URL) => {
    expect(judgeMbIndexDb({ DATABASE_URL, MB_INDEX_DATABASE_URL }).ok).toBe(false);
  });

  it("rechaza la principal aunque su nombre lleve «mbindex»", () => {
    const url = `${base}/mbindex`;
    expect(judgeMbIndexDb({ DATABASE_URL: url, MB_INDEX_DATABASE_URL: url }).ok).toBe(false);
  });
});
