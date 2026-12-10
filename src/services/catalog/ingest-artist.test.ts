import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ArtistRow } from "@/db/schema";
import type { MBArtistRelation } from "../musicbrainz/types";
import { ensureArtistMemberships, mergeMembershipDates, upsertArtistStubs, upsertArtistStubsFromSearch } from "./ingest-artist";

vi.mock("@/db", () => ({
  db: {
    transaction: vi.fn(),
    insert: vi.fn(),
    select: vi.fn(),
  },
}));

vi.mock("@/services/musicbrainz/client", () => ({
  musicbrainz: { getArtistWithRelations: vi.fn() },
}));

const { db } = await import("@/db");
const { musicbrainz } = await import("@/services/musicbrainz/client");

function makeArtist(overrides: Partial<ArtistRow> = {}): ArtistRow {
  return {
    id: "person-local",
    mbid: "person-mb",
    searchText: null,
    correctedFields: [],
    videosSyncedAt: null,
    type: "person",
    name: "Persona",
    disambiguation: null,
    photoUrl: null,
    createdAt: new Date("2026-01-01"),
    discographySyncedAt: null,
    concertsSyncedAt: null,
    discographyCompleteAt: null,
    discographyMbTotal: null,
    discographyCheckedAt: null,
    discographyRefreshRequestedAt: null,
    membershipsSyncedAt: null,
    lineupSyncedAt: null,
    country: null,
    beginAreaName: null,
    endAreaName: null,
    lifeBegin: null,
    lifeEnd: null,
    lifeEnded: null,
    wikidataId: null,
    profileSyncedAt: null,
    wikimediaSyncedAt: null,
    photoFile: null,
    photoAuthor: null,
    photoLicense: null,
    photoLicenseUrl: null,
    photoSourceUrl: null,
    photoBlockedAt: null,
    photoOrigin: "wikidata",
    ...overrides,
  };
}

const txState = { open: false };

/** `before`: lo que ve la lectura previa sin transacción; `current`: la relectura bajo el candado. */
function setup(current: ArtistRow, before: ArtistRow = current) {
  const inserts: unknown[] = [];
  const updates: unknown[] = [];
  const deletes: unknown[] = [];
  const tx = {
    execute: vi.fn(async () => undefined),
    select: vi.fn(() => ({
      from: vi.fn(() => ({
        where: vi.fn(() => ({ limit: vi.fn(async () => [current]) })),
      })),
    })),
    insert: vi.fn((table: unknown) => {
      const chain = {
        values: vi.fn((values: unknown) => {
          inserts.push({ table, values });
          return chain;
        }),
        onConflictDoUpdate: vi.fn(() => chain),
        returning: vi.fn(async () => {
          const values = inserts.at(-1) as { values: { mbid: string } };
          return [{
            ...makeArtist(),
            id: values.values.mbid === "group-mb" ? "group-local" : "person-local",
            mbid: values.values.mbid,
            type: values.values.mbid === "group-mb" ? "group" : "person",
            name: values.values.mbid === "group-mb" ? "Grupo" : "Persona",
          }];
        }),
      };
      return chain;
    }),
    delete: vi.fn(() => ({ where: vi.fn(async (condition: unknown) => { deletes.push(condition); }) })),
    update: vi.fn(() => ({ set: vi.fn((values: unknown) => ({ where: vi.fn(async () => { updates.push(values); }) })) })),
  };
  vi.mocked(db.transaction).mockImplementation(async (callback) => {
    txState.open = true;
    try {
      return await callback(tx as never);
    } finally {
      txState.open = false;
    }
  });
  vi.mocked(db.select).mockImplementation((() => ({
    from: () => ({ where: () => ({ limit: async () => [before] }) }),
  })) as never);
  return { tx, inserts, updates, deletes };
}

const detail = (relations: MBArtistRelation[] = [{
  type: "member of band",
  artist: { id: "group-mb", name: "Grupo", type: "Group" },
  attributes: ["guitar"],
  begin: "1970-01-01",
  end: "1980-01-01",
}]) => ({ id: "person-mb", name: "Persona", type: "Person", relations });

describe("ensureArtistMemberships", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("ingiere en frío, reconcilia stale y marca el flag al final", async () => {
    const { inserts, updates, deletes, tx } = setup(makeArtist());
    vi.mocked(musicbrainz.getArtistWithRelations).mockResolvedValue(detail());

    await ensureArtistMemberships(makeArtist());

    expect(tx.execute).toHaveBeenCalledTimes(1);
    expect(musicbrainz.getArtistWithRelations).toHaveBeenCalledWith("person-mb");
    expect(inserts).toHaveLength(4); // artista persona, grupo, membership y su período
    // Reemplaza los períodos del par, borra solo relaciones stale y el apoyo de esta persona, y
    // reemplaza sus enlaces curados.
    expect(deletes).toHaveLength(4);
    // Alineación y ficha llegan en la misma respuesta y se guardan antes del flag (openspec:
    // add-artist-lineup-data, enrich-artist-profile).
    expect(updates).toEqual([
      { lineupSyncedAt: expect.any(Date), membershipsSyncedAt: expect.any(Date) },
      expect.objectContaining({ profileSyncedAt: expect.any(Date), wikidataId: null }),
      { membershipsSyncedAt: expect.any(Date) },
    ]);
  });

  it("guarda ficha y enlaces con la misma request que las pertenencias", async () => {
    const { inserts, updates } = setup(makeArtist());
    vi.mocked(musicbrainz.getArtistWithRelations).mockResolvedValue({
      ...detail(),
      country: "CL",
      "begin-area": { id: "a1", name: "Concepción" },
      "life-span": { begin: "1999", end: null, ended: false },
      relations: [
        ...detail().relations,
        { type: "wikidata", "target-type": "url", url: { resource: "https://www.wikidata.org/wiki/Q2737642" } },
        { type: "official homepage", "target-type": "url", url: { resource: "http://losbunkers.cl/" } },
      ],
    });

    await ensureArtistMemberships(makeArtist());

    expect(musicbrainz.getArtistWithRelations).toHaveBeenCalledTimes(1);
    expect(updates[1]).toMatchObject({
      country: "CL",
      beginAreaName: "Concepción",
      lifeBegin: "1999",
      lifeEnd: null,
      lifeEnded: false,
      wikidataId: "Q2737642",
    });
    const linkInsert = inserts.at(-1) as { values: unknown };
    expect(linkInsert.values).toEqual([{ artistId: "person-local", kind: "official", url: "http://losbunkers.cl/", position: 0 }]);
  });

  it("no llama a MusicBrainz en cache hit", async () => {
    const { inserts, deletes, updates } = setup(makeArtist({ membershipsSyncedAt: new Date() }));

    await ensureArtistMemberships(makeArtist());

    expect(musicbrainz.getArtistWithRelations).not.toHaveBeenCalled();
    expect(inserts).toHaveLength(0);
    expect(deletes).toHaveLength(0);
    expect(updates).toHaveLength(0);
  });

  it("deja el flag sin marcar y no borra ni escribe ante error externo", async () => {
    const { inserts, deletes, updates } = setup(makeArtist());
    vi.mocked(musicbrainz.getArtistWithRelations).mockRejectedValue(new Error("MusicBrainz caído"));

    await expect(ensureArtistMemberships(makeArtist())).rejects.toThrow("MusicBrainz caído");
    expect(inserts).toHaveLength(0);
    expect(deletes).toHaveLength(0);
    expect(updates).toHaveLength(0);
  });

  it("propaga un fallo de escritura sin observar un flag exitoso", async () => {
    const current = makeArtist();
    const { tx, inserts, updates } = setup(current);
    const writeError = new Error("fallo al escribir el artista relacionado");
    vi.mocked(musicbrainz.getArtistWithRelations).mockResolvedValue(detail());
    tx.insert.mockImplementationOnce(() => {
      throw writeError;
    });

    await expect(ensureArtistMemberships(current)).rejects.toBe(writeError);
    expect(inserts).toHaveLength(0);
    expect(updates).toHaveLength(0);
  });

  it("consolida roles y conserva la fecha conocida de cada extremo", async () => {
    const { inserts } = setup(makeArtist());
    vi.mocked(musicbrainz.getArtistWithRelations).mockResolvedValue(detail([
      { type: "member of band", artist: { id: "group-mb", name: "Grupo", type: "Group" }, attributes: ["guitar"], begin: "1975-01-01" },
      { type: "member of band", artist: { id: "group-mb", name: "Grupo", type: "Group" }, attributes: ["vocals"], end: "1980-01-01" },
    ]));

    await ensureArtistMemberships(makeArtist());

    const membershipInsert = inserts[2] as { values: Record<string, unknown> };
    expect(membershipInsert.values).toMatchObject({
      role: "guitar, vocals",
      joinedOn: "1975-01-01",
      leftOn: "1980-01-01",
    });
  });

  it("pide a MusicBrainz sin transacción abierta (ADR 0063)", async () => {
    setup(makeArtist());
    const openDuringRequest: boolean[] = [];
    vi.mocked(musicbrainz.getArtistWithRelations).mockImplementation(async () => {
      openDuringRequest.push(txState.open);
      return detail();
    });

    await ensureArtistMemberships(makeArtist());

    expect(openDuringRequest).toEqual([false]);
  });

  it("si otro proceso marcó el flag mientras se esperaba a MusicBrainz, la relectura bajo el candado no escribe", async () => {
    const { inserts, deletes, updates, tx } = setup(makeArtist({ membershipsSyncedAt: new Date() }), makeArtist());
    vi.mocked(musicbrainz.getArtistWithRelations).mockResolvedValue(detail());

    await ensureArtistMemberships(makeArtist());

    expect(musicbrainz.getArtistWithRelations).toHaveBeenCalledTimes(1);
    expect(tx.execute).toHaveBeenCalledTimes(1);
    expect(inserts).toHaveLength(0);
    expect(deletes).toHaveLength(0);
    expect(updates).toHaveLength(0);
  });

  it("dos visitas simultáneas hacen una sola request", async () => {
    setup(makeArtist());
    vi.mocked(musicbrainz.getArtistWithRelations).mockResolvedValue(detail());

    await Promise.all([ensureArtistMemberships(makeArtist()), ensureArtistMemberships(makeArtist())]);

    expect(musicbrainz.getArtistWithRelations).toHaveBeenCalledTimes(1);
  });

  it("es idempotente cuando la segunda lectura observa el flag ya marcado", async () => {
    const first = makeArtist();
    const { inserts } = setup(first);
    vi.mocked(musicbrainz.getArtistWithRelations).mockResolvedValue(detail());
    await ensureArtistMemberships(first);

    setup(makeArtist({ membershipsSyncedAt: new Date() }));
    await ensureArtistMemberships(first);

    expect(musicbrainz.getArtistWithRelations).toHaveBeenCalledTimes(1);
    expect(inserts.length).toBeGreaterThan(0);
  });
});

describe("mergeMembershipDates", () => {
  const p = (joinedOn: string | null, leftOn: string | null) => ({ joinedOn, leftOn });

  it("un mismo período partido por rol conserva el extremo conocido de cada relación", () => {
    expect(mergeMembershipDates([p("1975-01-01", null), p(null, "1980-01-01")])).toEqual(p("1975-01-01", "1980-01-01"));
  });

  it("se fue sin inicio conocido y volvió: ambos extremos desconocidos (Portnoy en Dream Theater)", () => {
    expect(mergeMembershipDates([p(null, "2010-09-08"), p("2023-10-25", null)])).toEqual(p(null, null));
  });

  it("dos etapas con fechas: el fin es nulo si volvió después de irse", () => {
    expect(mergeMembershipDates([p("1990-01-01", "2000-01-01"), p("2005-01-01", null)])).toEqual(p("1990-01-01", null));
  });

  it("dos etapas cerradas: del primer inicio al último fin", () => {
    expect(mergeMembershipDates([p("1990-01-01", "2000-01-01"), p("2005-01-01", "2010-01-01")])).toEqual(
      p("1990-01-01", "2010-01-01"),
    );
  });

  it("un período incoherente en MusicBrainz queda sin fechas en vez de violar el CHECK", () => {
    expect(mergeMembershipDates([p("2010-01-01", "2005-01-01")])).toEqual(p(null, null));
  });
});

describe("upsertArtistStubsFromSearch", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  function mockSearchDb(existing: ArtistRow[]) {
    const captured: { values?: unknown } = {};
    vi.mocked(db.insert).mockImplementation(() => ({
      values: vi.fn((values: unknown) => {
        captured.values = values;
        return {
          onConflictDoNothing: vi.fn(async () => undefined),
        };
      }),
    }) as never);
    vi.mocked(db.select).mockImplementation(() => ({
      from: vi.fn(() => ({
        where: vi.fn(async () => existing),
      })),
    }) as never);
    return captured;
  }

  it("no toca la base con el conjunto vacío", async () => {
    await expect(upsertArtistStubsFromSearch([])).resolves.toEqual([]);
    expect(db.insert).not.toHaveBeenCalled();
    expect(db.select).not.toHaveBeenCalled();
  });

  it("inserta una sola operación DO NOTHING con el type real y la disambiguation como bio", async () => {
    const captured = mockSearchDb([]);

    await upsertArtistStubsFromSearch([
      { mbid: "group-mbid", name: "Poison", mbType: "Group", disambiguation: "glam metal band" },
      { mbid: "person-mbid", name: "Sabrina", mbType: "Person", disambiguation: null },
    ]);

    expect(db.insert).toHaveBeenCalledTimes(1);
    expect(captured.values).toEqual([
      { mbid: "group-mbid", name: "Poison", type: "group", disambiguation: "glam metal band" },
      { mbid: "person-mbid", name: "Sabrina", type: "person", disambiguation: null },
    ]);
  });

  it("guarda 'unknown' si MusicBrainz no informa el tipo (nunca 'various')", async () => {
    const captured = mockSearchDb([]);

    await upsertArtistStubsFromSearch([
      { mbid: "icon-trance", name: "Icon", mbType: undefined, disambiguation: "Japanese trance artist" },
    ]);

    expect(captured.values).toEqual([
      { mbid: "icon-trance", name: "Icon", type: "unknown", disambiguation: "Japanese trance artist" },
    ]);
  });

  it("usa 'various' para el mbid de Various Artists sin llamar a MusicBrainz", async () => {
    const captured = mockSearchDb([]);

    await upsertArtistStubsFromSearch([
      {
        mbid: "89ad4ac3-39f7-470e-963a-56509c546377",
        name: "Various Artists",
        mbType: "Person",
        disambiguation: null,
      },
    ]);

    expect(captured.values).toEqual([
      {
        mbid: "89ad4ac3-39f7-470e-963a-56509c546377",
        name: "Various Artists",
        type: "various",
        disambiguation: null,
      },
    ]);
    expect(musicbrainz.getArtistWithRelations).not.toHaveBeenCalled();
  });

  it("resuelve las filas existentes sin sobrescribirlas (DO NOTHING)", async () => {
    const enriched = makeArtist({ mbid: "group-mbid", type: "group", name: "Poison", discographySyncedAt: new Date() });
    mockSearchDb([enriched]);

    const rows = await upsertArtistStubsFromSearch([
      { mbid: "group-mbid", name: "Other Name", mbType: "Person", disambiguation: null },
    ]);

    expect(rows).toEqual([enriched]);
  });
});

describe("upsertArtistStubs (créditos de una edición en lote)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  /** `existing`: lo que devuelve la lectura; `returned`: lo que devuelve el INSERT … RETURNING. */
  function mockStubDb(existing: { id: string; mbid: string }[], returned: { id: string; mbid: string }[] = []) {
    const captured: { values?: unknown; conflict?: { target: unknown; set: Record<string, unknown> } } = {};
    vi.mocked(db.select).mockImplementation(() => ({
      from: vi.fn(() => ({ where: vi.fn(async () => existing) })),
    }) as never);
    vi.mocked(db.insert).mockImplementation(() => ({
      values: vi.fn((values: unknown) => {
        captured.values = values;
        return {
          onConflictDoUpdate: vi.fn((conflict: { target: unknown; set: Record<string, unknown> }) => {
            captured.conflict = conflict;
            return { returning: vi.fn(async () => returned) };
          }),
        };
      }),
    }) as never);
    return captured;
  }

  it("no toca la base sin artistas", async () => {
    await expect(upsertArtistStubs([])).resolves.toEqual(new Map());
    expect(db.select).not.toHaveBeenCalled();
    expect(db.insert).not.toHaveBeenCalled();
  });

  it("con todos los artistas ya guardados hace una sola lectura y no escribe (no los pisa)", async () => {
    mockStubDb([
      { id: "id-a", mbid: "a" },
      { id: "id-b", mbid: "b" },
    ]);

    const ids = await upsertArtistStubs([
      { mbid: "a", name: "Otro nombre" },
      { mbid: "b", name: "B" },
      { mbid: "a", name: "A" },
    ]);

    expect(ids).toEqual(new Map([["a", "id-a"], ["b", "id-b"]]));
    expect(db.select).toHaveBeenCalledTimes(1);
    expect(db.insert).not.toHaveBeenCalled();
  });

  it("crea los que faltan en un solo INSERT, sin repetidos, ordenados por mbid y como 'unknown'", async () => {
    const captured = mockStubDb(
      [{ id: "id-b", mbid: "b" }],
      [
        { id: "id-a", mbid: "a" },
        { id: "id-c", mbid: "c" },
      ],
    );

    const ids = await upsertArtistStubs([
      { mbid: "c", name: "C" },
      { mbid: "b", name: "B" },
      { mbid: "a", name: "A" },
      { mbid: "c", name: "C repetido" },
    ]);

    expect(ids).toEqual(new Map([["b", "id-b"], ["a", "id-a"], ["c", "id-c"]]));
    expect(db.select).toHaveBeenCalledTimes(1);
    expect(db.insert).toHaveBeenCalledTimes(1);
    // Un mbid repetido en el mismo INSERT … ON CONFLICT DO UPDATE haría fallar a Postgres.
    expect(captured.values).toEqual([
      { mbid: "a", name: "A", type: "unknown" },
      { mbid: "c", name: "C", type: "unknown" },
    ]);
    // Si otra petición lo creó entre la lectura y la escritura, el upsert lo devuelve igual (RETURNING con DO UPDATE).
    expect(Object.keys(captured.conflict!.set)).toEqual(["name"]);
  });

  it("falla si el upsert no devuelve algún artista", async () => {
    mockStubDb([], [{ id: "id-a", mbid: "a" }]);

    await expect(
      upsertArtistStubs([
        { mbid: "a", name: "A" },
        { mbid: "b", name: "B" },
      ]),
    ).rejects.toThrow("artista stub b");
  });

  it("usa el ejecutor recibido (la transacción de quien llama, ADR 0063)", async () => {
    const executor = {
      select: vi.fn(() => ({ from: () => ({ where: async () => [{ id: "id-a", mbid: "a" }] }) })),
      insert: vi.fn(),
    };

    await upsertArtistStubs([{ mbid: "a", name: "A" }], executor as never);

    expect(executor.select).toHaveBeenCalledTimes(1);
    expect(db.select).not.toHaveBeenCalled();
  });
});
