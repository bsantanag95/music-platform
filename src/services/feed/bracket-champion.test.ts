// El cuadro entra a la actividad al tener campeón (openspec: add-bracket-champion-activity).
import { describe, expect, it, vi } from "vitest";
import { PgDialect } from "drizzle-orm/pg-core";
import { BRACKET_FORMATS, bracketFinalRound, bracketLayoutOf, bracketRounds, bracketSizeOf } from "@/lib/brackets/seed";

vi.mock("@/db", () => ({ db: { select: vi.fn() } }));

import { LAMINA_HAS_CONTENT, listEventFeedEntry } from "./feed";

const dialect = new PgDialect();

describe("ronda de la final", () => {
  it.each(BRACKET_FORMATS.filter((format) => bracketLayoutOf(format) !== "versus"))("%s: es la última ronda de eliminación del cuadro", (format) => {
    const size = bracketSizeOf(format);
    const layout = bracketLayoutOf(format);
    const rounds = bracketRounds(Array.from({ length: size }, (_, index) => `s${index + 1}`), [], layout);
    const final = rounds.at(-1)!;
    expect(final).toHaveLength(1);
    expect(final[0]!.round).toBe(bracketFinalRound(format));
  });

  it("en grupos la eliminación empieza con la mitad", () => {
    expect([bracketFinalRound("b4"), bracketFinalRound("b64"), bracketFinalRound("g8"), bracketFinalRound("g64")]).toEqual([2, 6, 2, 5]);
  });
});

describe("un cuadro con campeón", () => {
  it("la condición pide la elección de la final de cada formato", () => {
    const { sql } = dialect.sqlToQuery(LAMINA_HAS_CONTENT);
    for (const format of BRACKET_FORMATS.filter((format) => !/^[wv]/.test(format))) expect(sql).toContain(`WHEN '${format}' THEN ${bracketFinalRound(format)}`);
    expect(sql).toContain("LIKE 'w%' THEN substr(");
    expect(sql).toContain("bracket_pick");
    // «Canción por canción» no tiene final: se cuenta su marcador (add-versus-albums).
    expect(sql).not.toMatch(/WHEN 'v\d+'/);
    expect(sql).toContain("LIKE 'v%' THEN");
    expect(sql).toContain("tie_side");
  });

  const row = {
    id: "00000000-0000-4000-8000-0000000000b1",
    sortAt: "2026-12-22T10:00:00.000Z",
    entityType: "release-group",
    title: "Mis discos",
    kind: "bracket",
    laminaFormat: "b8" as string | null,
    audience: "public",
    createdAt: new Date("2026-12-20T10:00:00Z"),
    updatedAt: new Date("2026-12-22T10:00:00Z"),
    championTitle: "The Wall" as string | null,
    authorId: "00000000-0000-4000-8000-0000000000a1",
    authorUsername: "ana",
    authorDisplayName: "Ana",
  };

  it("el evento es «completed» y lleva el campeón", () => {
    const entry = listEventFeedEntry(row);
    expect(entry.event).toBe("completed");
    expect(entry.list).toMatchObject({ lamina: true, laminaKind: "bracket", champion: "The Wall" });
  });

  it("«El que gana sigue» se anuncia con su nombre, no como un cuadro", () => {
    expect(listEventFeedEntry({ ...row, laminaFormat: "w12" }).list).toMatchObject({ laminaKind: "winnerStays", champion: "The Wall" });
  });

  it("«Canción por canción» se anuncia con su nombre", () => {
    expect(listEventFeedEntry({ ...row, laminaFormat: "v12" }).list).toMatchObject({ laminaKind: "versus", champion: "The Wall" });
  });

  it("lo que no tiene campeón conserva «created» y «updated» y no trae campeón", () => {
    const created = listEventFeedEntry({ ...row, kind: "top", championTitle: null, updatedAt: row.createdAt });
    const updated = listEventFeedEntry({ ...row, kind: "top", championTitle: null });
    expect([created.event, updated.event]).toEqual(["created", "updated"]);
    expect(created.list).not.toHaveProperty("champion");
  });
});
