import { beforeEach, describe, expect, it, vi } from "vitest";
import type { MBRecordingSearchItem } from "@/services/musicbrainz/types";

vi.mock("@/db", () => ({ db: { select: vi.fn() } }));

const { db } = await import("@/db");
const { applyRecordingCorrections } = await import("./corrected");

/** Cada consulta devuelve, en orden, la siguiente lista: primero las grabaciones y después los artistas. */
function answer(...lists: unknown[][]) {
  for (const rows of lists) {
    vi.mocked(db.select).mockImplementationOnce(() => ({ from: () => ({ where: async () => rows }) }) as never);
  }
}

const item = (id: string): MBRecordingSearchItem => ({
  id,
  title: "Titulo de la fuente",
  length: 100_000,
  "artist-credit": [{ name: "Nombre viejo", artist: { id: "a-1", name: "Nombre viejo" } }],
});

beforeEach(() => vi.clearAllMocks());

describe("resultados de MusicBrainz sobre fichas corregidas", () => {
  it("pone el título, la duración y el nombre corregidos, y deja el resto", async () => {
    answer(
      [{ mbid: "r-1", title: "Corregido", durationSec: 213, correctedFields: ["duration", "title"] }],
      [{ mbid: "a-1", name: "Nombre corregido" }],
    );
    const [first, second] = await applyRecordingCorrections([item("r-1"), item("r-2")]);
    expect(first).toMatchObject({ title: "Corregido", length: 213_000 });
    expect(first!["artist-credit"]![0]).toMatchObject({ name: "Nombre corregido" });
    expect(second).toMatchObject({ title: "Titulo de la fuente", length: 100_000 });
  });

  it("una duración quitada no vuelve desde la fuente", async () => {
    answer([{ mbid: "r-1", title: "x", durationSec: null, correctedFields: ["duration"] }], []);
    const [first] = await applyRecordingCorrections([item("r-1")]);
    expect(first!.length).toBeUndefined();
    expect(first!.title).toBe("Titulo de la fuente");
  });

  it("sin correcciones devuelve lo mismo, y sin resultados no consulta", async () => {
    answer([], []);
    const items = [item("r-1")];
    expect(await applyRecordingCorrections(items)).toBe(items);
    vi.mocked(db.select).mockClear();
    expect(await applyRecordingCorrections([])).toEqual([]);
    expect(db.select).not.toHaveBeenCalled();
  });
});
