// @vitest-environment node
import { describe, expect, it } from "vitest";
import { migrationFiles, migrationSql } from "./migrations";

describe("migraciones", () => {
  it("cada una tiene su propio número", () => {
    const files = migrationFiles();
    expect(files.length).toBeGreaterThan(0);
    // Dos ramas pueden tomar el mismo: el orden dependería del nombre y no de cuándo se escribieron.
    expect(new Set(files.map((file) => file.slice(0, 4))).size).toBe(files.length);
    for (const file of files) expect(file).toMatch(/^\d{4}_[a-z0-9_]+\.sql$/);
  });

  it("se aplican con saltos de línea de Unix, sea cual sea el checkout", () => {
    for (const file of migrationFiles()) expect(migrationSql(file)).not.toContain("\r");
  });
});
