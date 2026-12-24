import { describe, expect, it } from "vitest";
import { judgeLoadDb, resolveLoadDatabaseUrl } from "./guard";

describe("judgeLoadDb", () => {
  it("acepta una base con la palabra loadtest y arma la conexión de mantenimiento", () => {
    const verdict = judgeLoadDb("postgres://u:p@localhost:5432/music_platform_loadtest");
    expect(verdict.ok).toBe(true);
    if (!verdict.ok) return;
    expect(verdict.target.database).toBe("music_platform_loadtest");
    expect(verdict.target.maintenanceUrl).toBe("postgres://u:p@localhost:5432/postgres");
  });

  it.each([
    ["la de scratch", "postgres://u:p@localhost:5432/music_platform_scratch"],
    ["la real", "postgres://u:p@localhost:5432/music_platform"],
    ["una que solo contiene la palabra dentro de otra", "postgres://u:p@localhost:5432/music_platform_noloadtests"],
    ["una URL sin base", "postgres://u:p@localhost:5432/"],
    ["una URL que no es de Postgres", "mysql://u:p@localhost/music_platform_loadtest"],
    ["un texto que no es URL", "music_platform_loadtest"],
  ])("rechaza %s", (_name, url) => {
    expect(judgeLoadDb(url).ok).toBe(false);
  });

  it("rechaza la ausencia de URL", () => {
    expect(judgeLoadDb(undefined).ok).toBe(false);
    expect(judgeLoadDb(null).ok).toBe(false);
  });
});

describe("resolveLoadDatabaseUrl", () => {
  it("prefiere LOAD_DATABASE_URL", () => {
    expect(resolveLoadDatabaseUrl({ LOAD_DATABASE_URL: "postgres://x/a_loadtest", DATABASE_URL: "postgres://y/b" })).toBe("postgres://x/a_loadtest");
  });

  it("si falta, cambia la base de DATABASE_URL por music_platform_loadtest", () => {
    expect(resolveLoadDatabaseUrl({ DATABASE_URL: "postgres://u:p@db:5432/music_platform?sslmode=disable" })).toBe(
      "postgres://u:p@db:5432/music_platform_loadtest?sslmode=disable",
    );
  });

  it("sin ninguna devuelve null", () => {
    expect(resolveLoadDatabaseUrl({})).toBeNull();
  });
});
