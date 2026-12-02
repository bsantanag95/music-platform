import { beforeEach, describe, expect, it, vi } from "vitest";

// Cadena de Drizzle simulada: cada método devuelve la misma cadena y `limit` resuelve las filas. La consulta real
// se comprueba contra la BD de scratch en el recorrido (redesign-welcome-phase3, tarea 7.3).
const mocks = vi.hoisted(() => ({ rows: [] as unknown[], limit: vi.fn() }));
vi.mock("@/db", () => {
  const chain: Record<string, unknown> = {};
  for (const method of ["select", "from", "innerJoin", "where", "groupBy", "orderBy"]) chain[method] = () => chain;
  chain.limit = (n: number) => {
    mocks.limit(n);
    return Promise.resolve(mocks.rows);
  };
  return { db: chain };
});
vi.mock("@/services/musicbrainz/client", () => ({
  musicbrainz: new Proxy({}, { get: () => { throw new Error("«De tu estantería» nunca sale a MusicBrainz"); } }),
}));

const { listShelfArtists, SHELF_ARTISTS_LIMIT } = await import("./shelf-artists");

beforeEach(() => {
  vi.clearAllMocks();
  mocks.rows = [];
});

describe("listShelfArtists", () => {
  it("devuelve los artistas con su conteo numérico y aplica el límite", async () => {
    mocks.rows = [
      { id: "a1", name: "Radiohead", disambiguation: null, albumCount: "2" },
      { id: "a2", name: "ROSALÍA", disambiguation: "Spanish singer", albumCount: 1 },
    ];

    const artists = await listShelfArtists("u1");

    expect(artists).toEqual([
      { id: "a1", name: "Radiohead", disambiguation: null, albumCount: 2 },
      { id: "a2", name: "ROSALÍA", disambiguation: "Spanish singer", albumCount: 1 },
    ]);
    expect(mocks.limit).toHaveBeenCalledWith(SHELF_ARTISTS_LIMIT);
  });

  it("sin favoritos devuelve una lista vacía", async () => {
    expect(await listShelfArtists("u1", 3)).toEqual([]);
    expect(mocks.limit).toHaveBeenCalledWith(3);
  });
});
