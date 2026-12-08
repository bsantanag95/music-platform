import { describe, it, expect, vi, beforeEach, type Mock } from "vitest";
import { findOrIngestTracklist, writeTracks } from "./ingest-release";
import * as schema from "@/db/schema";
import type { MBReleaseSummary } from "@/services/musicbrainz/types";

vi.mock("@/db", () => ({
  db: {
    select: vi.fn(),
    insert: vi.fn(),
    update: vi.fn(),
  },
}));

vi.mock("@/services/musicbrainz/client", () => ({
  musicbrainz: {
    getRelease: vi.fn(),
  },
}));

vi.mock("./personnel-credits", () => ({
  savePersonnelCredits: vi.fn(),
  completePersonnelSync: vi.fn(),
  syncPersonnelCredits: vi.fn(),
}));
vi.mock("./work-credits", () => ({ saveWorkCredits: vi.fn() }));
vi.mock("./release-editions", () => ({
  fetchReleaseEditions: vi.fn(),
  saveReleaseEditions: vi.fn(),
}));

vi.mock("./ingest-discography", () => ({
  ingestCredits: vi.fn(),
  ingestCreditsBatch: vi.fn(),
}));

const { db } = await import("@/db");
const { musicbrainz } = await import("@/services/musicbrainz/client");
const { ingestCredits, ingestCreditsBatch } = await import("./ingest-discography");
const { fetchReleaseEditions, saveReleaseEditions } = await import("./release-editions");

/** Ediciones que devolvería el browse paginado de MusicBrainz para el release-group. */
function mockEditions(rg: {
  id?: string;
  title?: string;
  "first-release-date"?: string;
  releases?: MBReleaseSummary[];
}) {
  const editions = rg.releases ?? [];
  vi.mocked(fetchReleaseEditions).mockResolvedValue({
    editions,
    firstReleaseDate: rg["first-release-date"],
    total: editions.length,
    truncated: false,
  });
}

function makeSelectChain(rows: unknown[] = []) {
  const chain = {
    from: vi.fn(() => chain),
    where: vi.fn(() => chain),
    limit: vi.fn(async () => rows),
  };
  return chain;
}

// La cadena insert().values().onConflictDoUpdate().returning() de drizzle se
// mockea con tipos explícitos: sin declarar los parámetros, `mock.calls` queda
// tipado como tupla vacía y el checker rechaza `calls[0][0]`.
type InsertChain = {
  values: Mock<(values: unknown) => InsertChain>;
  onConflictDoUpdate: Mock<(args: unknown) => InsertChain>;
  returning: Mock<() => Promise<schema.ReleaseRow[]>>;
};

function makeInsertChain(returnRow: schema.ReleaseRow): InsertChain {
  const chain: InsertChain = {
    values: vi.fn(() => chain) as Mock<(values: unknown) => InsertChain>,
    onConflictDoUpdate: vi.fn(() => chain) as Mock<(args: unknown) => InsertChain>,
    returning: vi.fn(async () => [returnRow]),
  };
  return chain;
}

function makeReleaseRow(overrides: Partial<schema.ReleaseRow> = {}): schema.ReleaseRow {
  return {
    id: "r-1",
    mbid: "mbid-r-1",
    releaseGroupId: "rg-1",
    editionLabel: "standard",
    releaseDate: null,
    coverThumbUrl: null,
    creditsSyncedAt: null,
    isRepresentative: true,
    personnelSyncedAt: null,
    worksSyncedAt: null,
    ...overrides,
  };
}

type UpdateChain = {
  set: Mock<(values: unknown) => UpdateChain>;
  where: Mock<() => Promise<void>>;
};

function makeUpdateChain(): UpdateChain {
  const chain: UpdateChain = {
    set: vi.fn(() => chain) as Mock<(values: unknown) => UpdateChain>,
    where: vi.fn(async () => undefined),
  };
  return chain;
}

describe("findOrIngestTracklist", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(db.select).mockReturnValue(makeSelectChain() as never);
  });

  it("ingiere una edición con fecha anual (1985) sin enviar el valor a la base", async () => {
    mockEditions({
      id: "mbid-rg-1",
      title: "Icon",
      releases: [{ id: "mbid-r-1", status: "Official", date: "1985" }],
    });
    vi.mocked(musicbrainz.getRelease).mockResolvedValue({
      id: "mbid-r-1",
      title: "Icon",
      date: "1985",
    });

    const insertChain = makeInsertChain(makeReleaseRow());
    vi.mocked(db.insert).mockReturnValue(insertChain as never);

    const result = await findOrIngestTracklist("rg-1", "mbid-rg-1");

    expect(result).not.toBeNull();
    const valuesArg = insertChain.values.mock.calls[0]?.[0] as { releaseDate: unknown };
    expect(valuesArg.releaseDate).toBeNull();
    expect(db.insert).toHaveBeenCalled();
  });

  it("convierte una fecha anual a null en el onConflictDoUpdate (upsert idempotente)", async () => {
    mockEditions({
      id: "mbid-rg-1",
      title: "Icon",
      releases: [{ id: "mbid-r-1", status: "Official", date: "1985" }],
    });
    vi.mocked(musicbrainz.getRelease).mockResolvedValue({
      id: "mbid-r-1",
      title: "Icon",
      date: "1985",
    });

    const insertChain = makeInsertChain(makeReleaseRow());
    vi.mocked(db.insert).mockReturnValue(insertChain as never);

    await findOrIngestTracklist("rg-1", "mbid-rg-1");

    const updateArg = insertChain.onConflictDoUpdate.mock.calls[0]?.[0] as {
      set: { releaseDate: unknown };
    };
    expect(updateArg.set.releaseDate).toBeNull();
  });

  it("ingiere la edición sin resolver la carátula (vive en release_group)", async () => {
    mockEditions({
      id: "mbid-rg-1",
      title: "Album",
      releases: [{ id: "mbid-r-1", status: "Official", date: "1973-03-01" }],
    });
    vi.mocked(musicbrainz.getRelease).mockResolvedValue({
      id: "mbid-r-1",
      title: "Album",
      date: "1973-03-01",
    });

    const insertChain = makeInsertChain(makeReleaseRow());
    vi.mocked(db.insert).mockReturnValue(insertChain as never);

    await findOrIngestTracklist("rg-1", "mbid-rg-1");

    const valuesArg = insertChain.values.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(valuesArg).not.toHaveProperty("coverThumbUrl");
    expect(db.update).not.toHaveBeenCalled();
  });

  it("devuelve la release existente sin re-resolver la carátula (self-heal en cover.ts)", async () => {
    const existing = makeReleaseRow({ coverThumbUrl: null, creditsSyncedAt: new Date() });
    vi.mocked(db.select).mockReturnValue(makeSelectChain([existing]) as never);

    const result = await findOrIngestTracklist("rg-1", "mbid-rg-1");

    expect(result?.coverThumbUrl).toBeNull();
    expect(db.update).not.toHaveBeenCalled();
    expect(db.insert).not.toHaveBeenCalled();
  });

  it("elige la edición representativa (original) frente a una reedición deluxe", async () => {
    mockEditions({
      id: "mbid-rg-1",
      title: "Album",
      releases: [
        { id: "mbid-deluxe", status: "Official", date: "2015-06-01", title: "Album (Deluxe Edition)" },
        { id: "mbid-original", status: "Official", date: "1994-09-13" },
      ],
    });
    vi.mocked(musicbrainz.getRelease).mockResolvedValue({
      id: "mbid-original",
      title: "Album",
      date: "1994-09-13",
    });

    const insertChain = makeInsertChain(makeReleaseRow());
    vi.mocked(db.insert).mockReturnValue(insertChain as never);

    await findOrIngestTracklist("rg-1", "mbid-rg-1");

    expect(musicbrainz.getRelease).toHaveBeenCalledWith("mbid-original");
    const valuesArg = insertChain.values.mock.calls[0]?.[0] as { editionLabel: unknown };
    expect(valuesArg.editionLabel).toBe("standard");
  });

  it("deriva editionLabel de la disambiguation en vez de 'original' fijo", async () => {
    mockEditions({
      id: "mbid-rg-1",
      title: "Album",
      releases: [{ id: "mbid-r-1", status: "Official", date: "1994", disambiguation: "Japanese edition" }],
    });
    vi.mocked(musicbrainz.getRelease).mockResolvedValue({ id: "mbid-r-1", title: "Album", date: "1994" });

    const insertChain = makeInsertChain(makeReleaseRow());
    vi.mocked(db.insert).mockReturnValue(insertChain as never);

    await findOrIngestTracklist("rg-1", "mbid-rg-1");

    const valuesArg = insertChain.values.mock.calls[0]?.[0] as { editionLabel: unknown };
    expect(valuesArg.editionLabel).toBe("Japanese edition");
  });

  it("persiste la fecha canónica del release-group desde first-release-date de MusicBrainz", async () => {
    mockEditions({
      id: "mbid-rg-1",
      title: "Album",
      "first-release-date": "1973-03-24",
      releases: [{ id: "mbid-r-1", status: "Official", date: "2011-01-01" }],
    });
    vi.mocked(musicbrainz.getRelease).mockResolvedValue({ id: "mbid-r-1", title: "Album", date: "2011-01-01" });

    const insertChain = makeInsertChain(makeReleaseRow());
    vi.mocked(db.insert).mockReturnValue(insertChain as never);
    const updateChain = makeUpdateChain();
    vi.mocked(db.update).mockReturnValue(updateChain as never);

    await findOrIngestTracklist("rg-1", "mbid-rg-1");

    const setArg = updateChain.set.mock.calls[0]?.[0] as {
      firstReleaseDate: unknown;
      firstReleaseYear: unknown;
    };
    expect(setArg.firstReleaseDate).toBe("1973-03-24");
    expect(setArg.firstReleaseYear).toBe(1973);
    // la fecha de la edición ingerida sigue siendo la suya, no la canónica
    const valuesArg = insertChain.values.mock.calls[0]?.[0] as { releaseDate: unknown };
    expect(valuesArg.releaseDate).toBe("2011-01-01");
  });

  it("con first-release-date anual solo puebla el año canónico", async () => {
    mockEditions({
      id: "mbid-rg-1",
      title: "Album",
      "first-release-date": "1985",
      releases: [{ id: "mbid-r-1", status: "Official", date: "1985" }],
    });
    vi.mocked(musicbrainz.getRelease).mockResolvedValue({ id: "mbid-r-1", title: "Album", date: "1985" });

    vi.mocked(db.insert).mockReturnValue(makeInsertChain(makeReleaseRow()) as never);
    const updateChain = makeUpdateChain();
    vi.mocked(db.update).mockReturnValue(updateChain as never);

    await findOrIngestTracklist("rg-1", "mbid-rg-1");

    const setArg = updateChain.set.mock.calls[0]?.[0] as Record<string, unknown>;
    // Se nombra con una expresión que deja el día guardado (vacía si la fecha está corregida, ADR 0071), nunca `null`.
    expect(setArg.firstReleaseDate).not.toBeNull();
    expect(typeof setArg.firstReleaseDate).toBe("object");
    expect(setArg.firstReleaseYear).toBe(1985);
  });

  it("devuelve null cuando el release-group no tiene ediciones ingeribles", async () => {
    mockEditions({
      id: "mbid-rg-1",
      title: "Album",
      releases: [],
    });

    const result = await findOrIngestTracklist("rg-1", "mbid-rg-1");

    expect(result).toBeNull();
    expect(musicbrainz.getRelease).not.toHaveBeenCalled();
  });

  it("marca la edición ingerida como representativa y guarda el resumen de ediciones", async () => {
    const releases = [{ id: "mbid-r-1", status: "Official", date: "1973-03-01" }];
    mockEditions({ releases });
    vi.mocked(musicbrainz.getRelease).mockResolvedValue({ id: "mbid-r-1", title: "Album", date: "1973-03-01" });
    const insertChain = makeInsertChain(makeReleaseRow());
    vi.mocked(db.insert).mockReturnValue(insertChain as never);

    await findOrIngestTracklist("rg-1", "mbid-rg-1");

    expect(fetchReleaseEditions).toHaveBeenCalledWith("mbid-rg-1");
    expect(saveReleaseEditions).toHaveBeenCalledWith("rg-1", releases);
    const valuesArg = insertChain.values.mock.calls[0]?.[0] as { isRepresentative: unknown };
    expect(valuesArg.isRepresentative).toBe(true);
    const updateArg = insertChain.onConflictDoUpdate.mock.calls[0]?.[0] as { set: { isRepresentative?: unknown } };
    expect(updateArg.set.isRepresentative).toBe(true);
  });

  it("elige la original aunque esté más allá de las primeras 25 ediciones", async () => {
    const reissues = Array.from({ length: 59 }, (_, i) => ({
      id: `mbid-reissue-${String(i).padStart(2, "0")}`,
      status: "Official",
      date: `20${String(10 + (i % 10)).padStart(2, "0")}-01-01`,
    }));
    mockEditions({ releases: [...reissues, { id: "mbid-original", status: "Official", date: "1973-03-24" }] });
    vi.mocked(musicbrainz.getRelease).mockResolvedValue({ id: "mbid-original", title: "Album", date: "1973-03-24" });
    vi.mocked(db.insert).mockReturnValue(makeInsertChain(makeReleaseRow()) as never);

    await findOrIngestTracklist("rg-1", "mbid-rg-1");

    expect(musicbrainz.getRelease).toHaveBeenCalledWith("mbid-original");
  });

  it("devuelve la release existente sin llamar a MusicBrainz aunque creditsSyncedAt sea NULL", async () => {
    // El path de lectura nunca re-sincroniza créditos: una caída de
    // MusicBrainz no debe romper la vista de álbum. El backfill es el
    // script scripts/backfill-release-credits.ts.
    const existing = makeReleaseRow({ creditsSyncedAt: null });
    vi.mocked(db.select).mockReturnValue(makeSelectChain([existing]) as never);

    const result = await findOrIngestTracklist("rg-1", "mbid-rg-1");

    expect(result).toEqual(existing);
    expect(musicbrainz.getRelease).not.toHaveBeenCalled();
    expect(fetchReleaseEditions).not.toHaveBeenCalled();
    expect(ingestCredits).not.toHaveBeenCalled();
    expect(db.update).not.toHaveBeenCalled();
    expect(db.insert).not.toHaveBeenCalled();
  });
});

describe("writeTracks (en lote, no por pista)", () => {
  type Op = { kind: "insert" | "delete"; table: unknown; values?: unknown; set?: Record<string, unknown> };

  /** Ejecutor falso: registra cada escritura; el upsert de grabaciones devuelve un id por mbid. */
  function fakeExecutor() {
    const ops: Op[] = [];
    const executor = {
      select: vi.fn(),
      insert: vi.fn((table: unknown) => ({
        values: (values: unknown) => {
          const op: Op = { kind: "insert", table, values };
          ops.push(op);
          const rows = (values as { mbid?: string }[]).map((v) => ({ id: `id-${v.mbid}`, mbid: v.mbid }));
          return {
            onConflictDoUpdate: (args: { set: Record<string, unknown> }) => {
              op.set = args.set;
              return { returning: async () => rows };
            },
            onConflictDoNothing: async () => undefined,
          };
        },
      })),
      delete: vi.fn((table: unknown) => {
        ops.push({ kind: "delete", table });
        return { where: async () => undefined };
      }),
    };
    return { ops, executor };
  }

  const band = [{ name: "Banda", joinphrase: "", artist: { id: "band", name: "Banda" } }];
  const trackOf = (position: number, recordingMbid: string, withCredit = true) => ({
    position,
    recording: { id: recordingMbid, title: `Canción ${recordingMbid}`, length: 200_400 },
    ...(withCredit ? { "artist-credit": band } : {}),
  });
  const FULL = {
    id: "mbid-r-1",
    title: "Album",
    media: [
      { position: 1, tracks: [trackOf(1, "rec-b"), trackOf(2, "rec-a"), trackOf(3, "rec-c", false)] },
      // La misma grabación en el segundo disco: una sola fila en el upsert.
      { position: 2, tracks: [trackOf(1, "rec-b")] },
    ],
  };

  beforeEach(() => vi.clearAllMocks());

  it("una escritura por tabla para toda la edición, con las grabaciones sin repetir y ordenadas por mbid", async () => {
    const { ops, executor } = fakeExecutor();

    const ids = await writeTracks("release-1", FULL as never, { executor: executor as never });

    expect(ids).toEqual(["id-rec-b", "id-rec-a", "id-rec-c", "id-rec-b"]);
    expect(ops.map((op) => [op.kind, op.table])).toEqual([
      ["insert", schema.recording],
      ["insert", schema.track],
    ]);
    expect(ops[0]!.values).toEqual([
      { mbid: "rec-a", title: "Canción rec-a", durationSec: 200 },
      { mbid: "rec-b", title: "Canción rec-b", durationSec: 200 },
      { mbid: "rec-c", title: "Canción rec-c", durationSec: 200 },
    ]);
    // En la primera ingesta la duración guardada no se pisa.
    expect(Object.keys(ops[0]!.set!)).toEqual(["title"]);
    expect(ops[1]!.values).toEqual([
      { releaseId: "release-1", recordingId: "id-rec-b", discNumber: 1, position: 1 },
      { releaseId: "release-1", recordingId: "id-rec-a", discNumber: 1, position: 2 },
      { releaseId: "release-1", recordingId: "id-rec-c", discNumber: 1, position: 3 },
      { releaseId: "release-1", recordingId: "id-rec-b", discNumber: 2, position: 1 },
    ]);
    // Los créditos de todas las pistas acreditadas, en un solo lote y por el mismo ejecutor.
    expect(ingestCreditsBatch).toHaveBeenCalledTimes(1);
    expect(ingestCreditsBatch).toHaveBeenCalledWith(
      [
        { credits: band, target: { recordingId: "id-rec-b" } },
        { credits: band, target: { recordingId: "id-rec-a" } },
        { credits: band, target: { recordingId: "id-rec-b" } },
      ],
      executor,
    );
    expect(ingestCredits).not.toHaveBeenCalled();
  });

  it("con replace renueva la duración y borra los créditos de las grabaciones acreditadas en una sola sentencia", async () => {
    const { ops, executor } = fakeExecutor();

    await writeTracks("release-1", FULL as never, { executor: executor as never, replace: true });

    expect(Object.keys(ops[0]!.set!)).toEqual(["title", "durationSec"]);
    expect(ops.map((op) => [op.kind, op.table])).toEqual([
      ["insert", schema.recording],
      ["insert", schema.track],
      ["delete", schema.credit],
    ]);
    expect(ingestCreditsBatch).toHaveBeenCalledTimes(1);
  });

  it("una edición sin pistas no escribe nada", async () => {
    const { ops, executor } = fakeExecutor();

    await expect(writeTracks("release-1", { id: "x", title: "X", media: [{ position: 1 }] } as never, { executor: executor as never })).resolves.toEqual([]);

    expect(ops).toEqual([]);
    expect(ingestCreditsBatch).not.toHaveBeenCalled();
  });
});
