import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import type { SQL } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import {
  createListenEntry,
  deleteListenEntry,
  highlightListenEntry,
  listMyDiary,
  listMyDiaryMonths,
  listMyListensForRecording,
  listUserDiary,
  listFeed,
  resolveDiaryTarget,
  unhighlightListenEntry,
  updateListenEntry,
  type DiaryTarget,
} from "./diary";

// Los filtros de `listMyDiary` arman condiciones reales de drizzle (no están
// mockeadas, solo `db` lo está) — `PgDialect().sqlToQuery` las renderiza a SQL +
// parámetros reales para poder verificar qué se filtró sin pegarle a Postgres.
const dialect = new PgDialect();
function joinPagedCapturing(rows: unknown[]) {
  const offset = vi.fn().mockResolvedValue(rows);
  const limit = vi.fn(() => ({ offset }));
  const orderBy = vi.fn(() => ({ limit }));
  const where = vi.fn<(condition: SQL) => { orderBy: typeof orderBy }>(() => ({ orderBy }));
  const chain = { leftJoin: vi.fn(() => chain), where };
  const from = vi.fn(() => chain);
  return { from, where };
}

const mocks = vi.hoisted(() => ({
  db: { select: vi.fn(), insert: vi.fn(), update: vi.fn(), delete: vi.fn() },
  getProfileByUsername: vi.fn(),
}));

vi.mock("@/db", () => ({ db: mocks.db }));
// Carátula de respaldo de un artista sin foto (openspec: add-artist-portrait-fallback): el resolvedor real consulta la base;
// aquí se simula con un mapa artista → miniatura, vacío por defecto.
const portraitCovers = vi.hoisted(() => ({ byArtist: new Map<string, string>() }));
vi.mock("@/services/catalog/artist-portrait-covers", () => ({
  withArtistCovers: async <T extends { artistId: string | null; artistPhoto?: string | null }>(rows: T[]) =>
    rows.map((row) => ({
      ...row,
      artistCover: row.artistId && !row.artistPhoto ? (portraitCovers.byArtist.get(row.artistId) ?? null) : null,
    })),
}));

// El helper de precedencia tiene sus propios tests (default-audience.test.ts);
// aquí se mockea para no añadir una consulta al encadenado de `db.select` y se
// comprueba solo el cableado: qué tipo y qué valor explícito recibe.
const audience = vi.hoisted(() => ({
  resolve: vi.fn(
    async (_userId: string, type: string, explicit?: string | null) =>
      explicit ?? ({ favorite: "public", diary: "private", list: "followers", collection: "followers" } as Record<string, string>)[type],
  ),
}));
vi.mock("@/services/social/default-audience", () => ({ resolveNewContentAudience: audience.resolve }));

vi.mock("@/services/social/profiles", () => ({
  getProfileByUsername: mocks.getProfileByUsername,
}));

// select().from().where()  → terminal donde se espera el resultado
function whereTerminal(rows: unknown[]) {
  const where = vi.fn().mockResolvedValue(rows);
  const from = vi.fn(() => ({ where }));
  return { from };
}

// select().from().where().limit()  → terminal limit
function whereLimit(rows: unknown[]) {
  const limit = vi.fn().mockResolvedValue(rows);
  const where = vi.fn(() => ({ limit }));
  const from = vi.fn(() => ({ where }));
  return { from };
}

// select().from().leftJoin()×3.where().limit()  → join del detalle/owned
function joinLimit(rows: unknown[]) {
  const limit = vi.fn().mockResolvedValue(rows);
  const where = vi.fn(() => ({ limit }));
  const chain = { leftJoin: vi.fn(() => chain), where };
  const from = vi.fn(() => chain);
  return { from };
}

// select().from().leftJoin()×3.where().orderBy()  → terminal orderBy
function joinOrderBy(rows: unknown[]) {
  const orderBy = vi.fn().mockResolvedValue(rows);
  const where = vi.fn(() => ({ orderBy }));
  const chain = { leftJoin: vi.fn(() => chain), where };
  const from = vi.fn(() => chain);
  return { from };
}

// select().from().leftJoin()×3.where().orderBy().limit().offset()  → paginado
function joinPaged(rows: unknown[]) {
  const offset = vi.fn().mockResolvedValue(rows);
  const limit = vi.fn(() => ({ offset }));
  const orderBy = vi.fn(() => ({ limit }));
  const where = vi.fn(() => ({ orderBy }));
  const chain = { leftJoin: vi.fn(() => chain), where };
  const from = vi.fn(() => chain);
  return { from };
}

// select().from().leftJoin().where() → terminal where (agregado de total)
function joinCount(count: number) {
  const where = vi.fn().mockResolvedValue([{ count }]);
  const chain = { leftJoin: vi.fn(() => chain), where };
  const from = vi.fn(() => chain);
  return { from };
}

const target: DiaryTarget = { type: "artist", id: "00000000-0000-4000-8000-000000000001", column: "artistId" };
const user = "00000000-0000-4000-8000-000000000002";

const entryRow = {
  id: "00000000-0000-4000-8000-000000000003",
  listenContext: "first_listen",
  body: null,
  reaction: null,
  audience: "followers",
  createdAt: new Date("2026-01-01T00:00:00Z"),
  artistId: target.id,
  releaseGroupId: null,
  recordingId: null,
  artistName: "Pink Floyd",
  releaseTitle: null,
  releaseCover: null,
  recordingTitle: null,
};

describe("servicio del diario", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("resuelve el objetivo y rechaza uno inexistente con DIARY_TARGET_INVALID", async () => {
    mocks.db.select.mockReturnValue(whereLimit([{ id: target.id }]));
    const resolved = await resolveDiaryTarget("release-group", target.id);
    expect(resolved.type).toBe("release-group");

    mocks.db.select.mockReturnValue(whereLimit([]));
    await expect(resolveDiaryTarget("artist", target.id)).rejects.toMatchObject({
      code: "DIARY_TARGET_INVALID",
      status: 404,
    });
  });

  it("listMyListensForRecording devuelve las escuchas propias de una canción, más recientes primero", async () => {
    const recId = "00000000-0000-4000-8000-0000000000aa";
    mocks.db.select.mockReturnValue(
      joinOrderBy([
        {
          ...entryRow,
          id: "00000000-0000-4000-8000-0000000000a1",
          artistId: null,
          recordingId: recId,
          recordingTitle: "Song",
          reaction: "obsessed",
          createdAt: new Date("2026-03-02T00:00:00Z"),
        },
        {
          ...entryRow,
          id: "00000000-0000-4000-8000-0000000000a2",
          artistId: null,
          recordingId: recId,
          recordingTitle: "Song",
          reaction: "liked",
          createdAt: new Date("2026-03-01T00:00:00Z"),
        },
      ]),
    );

    const rows = await listMyListensForRecording(user, recId);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ reaction: "obsessed", target: { type: "recording", id: recId } });
    expect(rows[1]?.reaction).toBe("liked");
  });

  it("infiere first_listen en la primera escucha y registra la entrada como privada", async () => {
    mocks.db.select
      .mockReturnValueOnce(whereTerminal([{ count: 0 }]))
      .mockReturnValueOnce(joinLimit([{ ...entryRow, listenContext: "first_listen", audience: "private" }]));
    const values = vi.fn(() => ({ returning: vi.fn().mockResolvedValue([{ id: entryRow.id }]) }));
    mocks.db.insert.mockReturnValue({ values });
    mocks.db.delete.mockReturnValue({ where: vi.fn().mockResolvedValue([]) });

    const entry = await createListenEntry(target, user);

    expect(entry.listenContext).toBe("first_listen");
    // Un registro rápido nace privado (deepen-listening-diary, D1).
    expect(values).toHaveBeenCalledWith(expect.objectContaining({ audience: "private" }));
    expect(entry.audience).toBe("private");
    expect(entry.target).toMatchObject({ type: "artist", id: target.id, title: "Pink Floyd" });
  });

  it("infiere relisten cuando ya existe una escucha previa del objetivo", async () => {
    mocks.db.select
      .mockReturnValueOnce(whereTerminal([{ count: 3 }]))
      .mockReturnValueOnce(joinLimit([{ ...entryRow, listenContext: "relisten" }]));
    mocks.db.insert.mockReturnValue({
      values: vi.fn(() => ({ returning: vi.fn().mockResolvedValue([{ id: entryRow.id }]) })),
    });
    mocks.db.delete.mockReturnValue({ where: vi.fn().mockResolvedValue([]) });

    const entry = await createListenEntry(target, user);
    expect(entry.listenContext).toBe("relisten");
  });

  it("registrar una escucha retira la entrada de Want to Listen del mismo objetivo (auto-remoción)", async () => {
    mocks.db.select
      .mockReturnValueOnce(whereTerminal([{ count: 0 }]))
      .mockReturnValueOnce(joinLimit([entryRow]));
    mocks.db.insert.mockReturnValue({
      values: vi.fn(() => ({ returning: vi.fn().mockResolvedValue([{ id: entryRow.id }]) })),
    });
    const deleteWhere = vi.fn().mockResolvedValue([]);
    mocks.db.delete.mockReturnValue({ where: deleteWhere });

    await createListenEntry(target, user);

    expect(mocks.db.delete).toHaveBeenCalled();
    expect(deleteWhere).toHaveBeenCalled();
  });

  it("registrar una escucha de canción no toca Want to Listen (no admite canciones)", async () => {
    const songTarget: DiaryTarget = { type: "recording", id: "00000000-0000-4000-8000-0000000000ff", column: "recordingId" };
    mocks.db.select
      .mockReturnValueOnce(whereTerminal([{ count: 0 }]))
      .mockReturnValueOnce(joinLimit([{ ...entryRow, artistId: null, recordingId: songTarget.id, recordingTitle: "Song" }]));
    mocks.db.insert.mockReturnValue({
      values: vi.fn(() => ({ returning: vi.fn().mockResolvedValue([{ id: entryRow.id }]) })),
    });

    await createListenEntry(songTarget, user);

    // Sin entrada de Want to Listen que limpiar, no debe llamarse a delete.
    expect(mocks.db.delete).not.toHaveBeenCalled();
  });

  it("rechaza modificar una entrada que no existe o no es del dueño con 404", async () => {
    mocks.db.select.mockReturnValue(whereLimit([]));
    await expect(
      updateListenEntry(entryRow.id, user, { reaction: "loved" }),
    ).rejects.toMatchObject({ code: "LISTEN_ENTRY_NOT_FOUND", status: 404 });
  });

  it("rechaza una modificación sin campos", async () => {
    await expect(updateListenEntry(entryRow.id, user, {})).rejects.toMatchObject({
      code: "VALIDATION_ERROR",
      status: 400,
    });
  });

  it("rechaza una impresión mayor a 500 caracteres", async () => {
    mocks.db.select.mockReturnValue(whereLimit([{ id: entryRow.id, userId: user }]));
    await expect(
      updateListenEntry(entryRow.id, user, { body: "x".repeat(501) }),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR", status: 400 });
  });

  it("aplica cambios, limpia reacción con null y devuelve la entrada ampliada", async () => {
    mocks.db.select
      .mockReturnValueOnce(whereLimit([{ id: entryRow.id, userId: user }]))
      .mockReturnValueOnce(
        joinLimit([
          {
            ...entryRow,
            listenContext: "rediscovery",
            body: "Este bajo está ridículamente bueno",
            reaction: "obsessed",
            audience: "private",
          },
        ]),
      );
    mocks.db.update.mockReturnValue({
      set: vi.fn(() => ({ where: vi.fn().mockResolvedValue([]) })),
    });

    const updated = await updateListenEntry(entryRow.id, user, {
      body: "Este bajo está ridículamente bueno",
      listenContext: "rediscovery",
      reaction: "obsessed",
      audience: "private",
    });

    expect(updated).toMatchObject({
      body: "Este bajo está ridículamente bueno",
      reaction: "obsessed",
      audience: "private",
      listenContext: "rediscovery",
    });
  });

  it("envía reaction null al limpiar la reacción", async () => {
    mocks.db.select
      .mockReturnValueOnce(whereLimit([{ id: entryRow.id, userId: user }]))
      .mockReturnValueOnce(joinLimit([{ ...entryRow, reaction: null }]));
    const setFn = vi.fn(() => ({ where: vi.fn().mockResolvedValue([]) }));
    mocks.db.update.mockReturnValue({ set: setFn });

    const updated = await updateListenEntry(entryRow.id, user, { reaction: null });

    expect(setFn).toHaveBeenCalledWith(expect.objectContaining({ reaction: null }));
    expect(updated.reaction).toBeNull();
  });

  it("borra físicamente y responde 404 si la entrada no existe o no es del dueño", async () => {
    mocks.db.delete.mockReturnValue({
      where: vi.fn(() => ({ returning: vi.fn().mockResolvedValue([{ id: entryRow.id }]) })),
    });
    await expect(deleteListenEntry(entryRow.id, user)).resolves.toBeUndefined();

    mocks.db.delete.mockReturnValue({
      where: vi.fn(() => ({ returning: vi.fn().mockResolvedValue([]) })),
    });
    await expect(deleteListenEntry(entryRow.id, user)).rejects.toMatchObject({
      code: "LISTEN_ENTRY_NOT_FOUND",
      status: 404,
    });
  });

  it("highlightListenEntry destaca una entrada propia y devuelve la entrada ampliada", async () => {
    mocks.db.select
      .mockReturnValueOnce(whereLimit([{ id: entryRow.id, userId: user }])) // dueño
      .mockReturnValueOnce(whereLimit([])) // no estaba destacada
      .mockReturnValueOnce(whereTerminal([{ n: 1 }])) // conteo bajo el tope
      .mockReturnValueOnce(joinLimit([{ ...entryRow, isHighlighted: true }])); // getOwnedEntry
    mocks.db.insert.mockReturnValue({ values: vi.fn().mockResolvedValue(undefined) });

    const updated = await highlightListenEntry(user, entryRow.id);

    expect(mocks.db.insert).toHaveBeenCalled();
    expect(updated.isHighlighted).toBe(true);
  });

  it("highlightListenEntry es idempotente: ya destacada, no vuelve a insertar", async () => {
    mocks.db.select
      .mockReturnValueOnce(whereLimit([{ id: entryRow.id, userId: user }]))
      .mockReturnValueOnce(whereLimit([{ listenEntryId: entryRow.id }])) // ya destacada
      .mockReturnValueOnce(joinLimit([{ ...entryRow, isHighlighted: true }]));

    await highlightListenEntry(user, entryRow.id);

    expect(mocks.db.insert).not.toHaveBeenCalled();
  });

  it("highlightListenEntry rechaza una séptima entrada destacada con VALIDATION_ERROR", async () => {
    mocks.db.select
      .mockReturnValueOnce(whereLimit([{ id: entryRow.id, userId: user }]))
      .mockReturnValueOnce(whereLimit([]))
      .mockReturnValueOnce(whereTerminal([{ n: 6 }])); // ya en el tope

    await expect(highlightListenEntry(user, entryRow.id)).rejects.toMatchObject({
      code: "VALIDATION_ERROR",
      status: 400,
    });
    expect(mocks.db.insert).not.toHaveBeenCalled();
  });

  it("highlightListenEntry rechaza una entrada ajena o inexistente con LISTEN_ENTRY_NOT_FOUND", async () => {
    mocks.db.select.mockReturnValueOnce(whereLimit([]));
    await expect(highlightListenEntry(user, entryRow.id)).rejects.toMatchObject({
      code: "LISTEN_ENTRY_NOT_FOUND",
      status: 404,
    });
  });

  it("unhighlightListenEntry quita el destacado de forma idempotente", async () => {
    mocks.db.delete.mockReturnValue({ where: vi.fn().mockResolvedValue(undefined) });
    mocks.db.select.mockReturnValueOnce(joinLimit([{ ...entryRow, isHighlighted: false }]));

    const updated = await unhighlightListenEntry(user, entryRow.id);

    expect(mocks.db.delete).toHaveBeenCalled();
    expect(updated.isHighlighted).toBe(false);
  });

  it("lista el diario paginado con hasNext y orden descendente", async () => {
    mocks.db.select.mockReturnValue(joinPaged([entryRow, entryRow]));
    const result = await listMyDiary(user, 1, 1);

    expect(result.entries).toHaveLength(1);
    expect(result.hasNext).toBe(true);
    expect(result.page).toBe(1);
  });

  it("álbumes y canciones muestran al artista acreditado como subtítulo; artistas no", async () => {
    mocks.db.select.mockReturnValue(
      joinPaged([
        { ...entryRow, artistId: null, releaseGroupId: "rg1", releaseTitle: "Kid A", creditedArtist: "Radiohead" },
        { ...entryRow, artistId: null, recordingId: "rec1", recordingTitle: "Idioteque", creditedArtist: "Radiohead" },
        { ...entryRow, creditedArtist: null },
      ]),
    );
    const result = await listMyDiary(user, 1, 20);

    expect(result.entries[0]?.target).toMatchObject({ type: "release-group", subtitle: "Radiohead" });
    expect(result.entries[1]?.target).toMatchObject({ type: "recording", subtitle: "Radiohead" });
    expect(result.entries[2]?.target).toMatchObject({ type: "artist", subtitle: null });
  });

  it("álbumes y canciones enlazan al artista acreditado (artistId), como en el feed; artistas no", async () => {
    const artistId = "00000000-0000-4000-8000-0000000000c1";
    mocks.db.select.mockReturnValue(
      joinPaged([
        {
          ...entryRow,
          artistId: null,
          releaseGroupId: "rg1",
          releaseTitle: "Kid A",
          creditedArtist: "Radiohead",
          creditedArtistId: artistId,
        },
        {
          ...entryRow,
          artistId: null,
          recordingId: "rec1",
          recordingTitle: "Idioteque",
          creditedArtist: "Radiohead",
          creditedArtistId: artistId,
        },
        { ...entryRow, creditedArtist: null, creditedArtistId: null },
        {
          ...entryRow,
          artistId: null,
          releaseGroupId: "rg2",
          releaseTitle: "Sin artista acreditado",
          creditedArtist: null,
          creditedArtistId: null,
        },
      ]),
    );
    const result = await listMyDiary(user, 1, 20);

    expect(result.entries[0]?.target).toMatchObject({ type: "release-group", artistId });
    expect(result.entries[1]?.target).toMatchObject({ type: "recording", artistId });
    expect(result.entries[2]?.target).toMatchObject({ type: "artist", artistId: null });
    expect(result.entries[3]?.target).toMatchObject({ type: "release-group", artistId: null });
  });

  describe("filtros de listMyDiary", () => {
    it("sin filtros, la condición solo tiene el dueño", async () => {
      const helper = joinPagedCapturing([entryRow]);
      mocks.db.select.mockReturnValue(helper);
      await listMyDiary(user, 1, 20);

      const { sql, params } = dialect.sqlToQuery(helper.where.mock.calls[0]![0]);
      expect(sql).toContain("user_id");
      expect(params).toEqual([user]);
    });

    it("filtra por contexto", async () => {
      const helper = joinPagedCapturing([entryRow]);
      mocks.db.select.mockReturnValue(helper);
      await listMyDiary(user, 1, 20, { context: "rediscovery" });

      const { sql, params } = dialect.sqlToQuery(helper.where.mock.calls[0]![0]);
      expect(sql).toContain("listen_context");
      expect(params).toContain("rediscovery");
    });

    it("filtra por audiencia", async () => {
      const helper = joinPagedCapturing([entryRow]);
      mocks.db.select.mockReturnValue(helper);
      await listMyDiary(user, 1, 20, { audience: "private" });

      const { sql, params } = dialect.sqlToQuery(helper.where.mock.calls[0]![0]);
      expect(sql).toContain("audience");
      expect(params).toContain("private");
    });

    it("reaction: 'none' filtra por IS NULL, no por el string 'none'", async () => {
      const helper = joinPagedCapturing([entryRow]);
      mocks.db.select.mockReturnValue(helper);
      await listMyDiary(user, 1, 20, { reaction: "none" });

      const { sql, params } = dialect.sqlToQuery(helper.where.mock.calls[0]![0]);
      expect(sql).toContain("is null");
      expect(params).not.toContain("none");
    });

    it("reaction: 'neutral' filtra por igualdad, distinto de 'none' y de no filtrar", async () => {
      const helper = joinPagedCapturing([entryRow]);
      mocks.db.select.mockReturnValue(helper);
      await listMyDiary(user, 1, 20, { reaction: "neutral" });

      const { sql, params } = dialect.sqlToQuery(helper.where.mock.calls[0]![0]);
      expect(sql).not.toContain("is null");
      expect(params).toContain("neutral");
    });

    it("busca por texto sobre las tres columnas de título y el artista acreditado con ILIKE", async () => {
      const helper = joinPagedCapturing([entryRow]);
      mocks.db.select.mockReturnValue(helper);
      await listMyDiary(user, 1, 20, { q: "  radiohead  " });

      const { sql, params } = dialect.sqlToQuery(helper.where.mock.calls[0]![0]);
      expect(sql.toLowerCase()).toContain("ilike");
      // el subquery de artista acreditado (para álbumes/canciones) usa la tabla credit
      expect(sql.toLowerCase()).toContain("credit");
      // recortado y con comodines: 3 columnas de título + el artista acreditado
      expect(params.filter((p) => p === "%radiohead%")).toHaveLength(4);
    });

    it("q vacío o solo espacios no agrega condición de búsqueda", async () => {
      const helper = joinPagedCapturing([entryRow]);
      mocks.db.select.mockReturnValue(helper);
      await listMyDiary(user, 1, 20, { q: "   " });

      const { sql } = dialect.sqlToQuery(helper.where.mock.calls[0]![0]);
      expect(sql.toLowerCase()).not.toContain("ilike");
    });

    it("combina varios filtros a la vez", async () => {
      const helper = joinPagedCapturing([entryRow]);
      mocks.db.select.mockReturnValue(helper);
      await listMyDiary(user, 1, 20, { context: "relisten", reaction: "loved", audience: "public", q: "kid a" });

      const { sql, params } = dialect.sqlToQuery(helper.where.mock.calls[0]![0]);
      expect(sql).toContain("listen_context");
      expect(sql).toContain("audience");
      expect(sql.toLowerCase()).toContain("ilike");
      expect(params).toEqual(expect.arrayContaining(["relisten", "loved", "public", "%kid a%"]));
    });

    it("filtra por año: rango de todo el año calendario, en UTC sin zona horaria", async () => {
      const helper = joinPagedCapturing([entryRow]);
      mocks.db.select.mockReturnValue(helper);
      await listMyDiary(user, 1, 20, { year: 2026 });

      const { sql, params } = dialect.sqlToQuery(helper.where.mock.calls[0]![0]);
      expect(sql).toContain("created_at");
      expect(sql).toContain("make_timestamptz");
      // [inicio, fin): 2026-01 → 2027-01, contados en UTC.
      expect(params).toEqual(expect.arrayContaining([2026, 1, 2027, "UTC"]));
    });

    it("filtra por año y mes: rango acotado a ese mes calendario", async () => {
      const helper = joinPagedCapturing([entryRow]);
      mocks.db.select.mockReturnValue(helper);
      await listMyDiary(user, 1, 20, { year: 2026, month: 9 });

      const { params } = dialect.sqlToQuery(helper.where.mock.calls[0]![0]);
      expect(params).toEqual(expect.arrayContaining([2026, 9, 10]));
    });

    it("diciembre acarrea el año siguiente como límite superior del rango", async () => {
      const helper = joinPagedCapturing([entryRow]);
      mocks.db.select.mockReturnValue(helper);
      await listMyDiary(user, 1, 20, { year: 2026, month: 12 });

      const { params } = dialect.sqlToQuery(helper.where.mock.calls[0]![0]);
      expect(params).toEqual(expect.arrayContaining([2026, 12, 2027, 1]));
    });

    it("filtra por tipo de objetivo con la columna no nula del objetivo", async () => {
      const helper = joinPagedCapturing([entryRow]);
      mocks.db.select.mockReturnValue(helper);
      await listMyDiary(user, 1, 20, { type: "recording" });

      const { sql } = dialect.sqlToQuery(helper.where.mock.calls[0]![0]);
      expect(sql).toMatch(/"recording_id" is not null/i);
    });

    it("cuenta el año y el mes en la zona horaria pedida", async () => {
      const helper = joinPagedCapturing([entryRow]);
      mocks.db.select.mockReturnValue(helper);
      await listMyDiary(user, 1, 20, { year: 2026, month: 9, timeZone: "America/Santiago" });

      const { params } = dialect.sqlToQuery(helper.where.mock.calls[0]![0]);
      expect(params).toContain("America/Santiago");
      expect(params).not.toContain("UTC");
    });

    it("un mes sin año lanza VALIDATION_ERROR y no llega a construir la query", async () => {
      await expect(listMyDiary(user, 1, 20, { month: 9 })).rejects.toMatchObject({
        code: "VALIDATION_ERROR",
        status: 400,
      });
      expect(mocks.db.select).not.toHaveBeenCalled();
    });
  });

  describe("imagen por tipo y Want to Listen (redesign-diary-page)", () => {
    // openspec: add-artist-portrait-fallback
    it("un artista sin foto usa la carátula de respaldo y la marca para dibujarla cuadrada", async () => {
      const artistId = "00000000-0000-4000-8000-0000000000c1";
      portraitCovers.byArtist.set(artistId, "/covers/sin-foto.webp");
      mocks.db.select.mockReturnValue(
        joinPagedCapturing([
          { ...entryRow, id: "00000000-0000-4000-8000-0000000000a3", artistId, artistPhoto: null },
          { ...entryRow, id: "00000000-0000-4000-8000-0000000000a4", artistId: "00000000-0000-4000-8000-0000000000c2", artistPhoto: null },
          { ...entryRow, id: "00000000-0000-4000-8000-0000000000a5", artistId, artistPhoto: "https://example.com/foto.webp" },
        ]),
      );

      const result = await listMyDiary(user, 1, 20);

      expect(result.entries[0]!.target).toMatchObject({ coverThumbUrl: "/covers/sin-foto.webp", imageKind: "cover" });
      // Sin ninguna carátula: sin imagen y sin marca; con foto: la foto de siempre, sin marca.
      expect(result.entries[1]!.target.coverThumbUrl).toBeNull();
      expect(result.entries[1]!.target).not.toHaveProperty("imageKind");
      expect(result.entries[2]!.target).toMatchObject({ coverThumbUrl: "https://example.com/foto.webp" });
      expect(result.entries[2]!.target).not.toHaveProperty("imageKind");
      portraitCovers.byArtist.clear();
    });

    it("usa la foto del artista y la carátula del álbum de una canción", async () => {
      const rows = [
        { ...entryRow, id: "00000000-0000-4000-8000-0000000000a1", artistPhoto: "https://example.com/artist.webp" },
        {
          ...entryRow,
          id: "00000000-0000-4000-8000-0000000000a2",
          artistId: null,
          recordingId: "00000000-0000-4000-8000-0000000000b2",
          recordingTitle: "Taste",
          recordingCover: "https://example.com/album.webp",
        },
      ];
      mocks.db.select.mockReturnValue(joinPagedCapturing(rows));

      const result = await listMyDiary(user, 1, 20);

      expect(result.entries[0]!.target.coverThumbUrl).toBe("https://example.com/artist.webp");
      expect(result.entries[1]!.target).toMatchObject({ type: "recording", coverThumbUrl: "https://example.com/album.webp" });
    });

    it("el diario propio trae inWantToListen; el de un perfil no lo expone", async () => {
      mocks.db.select.mockReturnValue(joinPagedCapturing([{ ...entryRow, inWantToListen: true }]));
      const own = await listMyDiary(user, 1, 20);
      const ownFields = mocks.db.select.mock.calls[0]![0] as Record<string, SQL>;
      expect(own.entries[0]!.inWantToListen).toBe(true);
      const { sql } = dialect.sqlToQuery(ownFields.inWantToListen!);
      expect(sql).toContain("want_to_listen_entry");
      expect(sql).toContain('"listen_entry"."user_id"');

      mocks.db.select.mockClear();
      mocks.getProfileByUsername.mockResolvedValue({ id: user, isPrivate: false, relation: "self" });
      mocks.db.select.mockReturnValueOnce(joinPagedCapturing([entryRow])).mockReturnValueOnce(whereTerminal([{ count: 1 }]));
      await listUserDiary("alguien", user, 1, 20).catch(() => undefined);
      const profileFields = mocks.db.select.mock.calls[0]![0] as Record<string, unknown>;
      expect(profileFields).not.toHaveProperty("inWantToListen");
    });
  });

  describe("listMyDiaryMonths", () => {
    it("agrupa por año/mes calendario, descendente, sin ningún campo de conteo", async () => {
      const groupBy = vi.fn().mockReturnValue({
        orderBy: vi.fn().mockResolvedValue([
          { year: 2026, month: 9 },
          { year: 2026, month: 1 },
          { year: 2025, month: 12 },
        ]),
      });
      const where = vi.fn(() => ({ groupBy }));
      const from = vi.fn(() => ({ where }));
      mocks.db.select.mockReturnValue({ from });

      const result = await listMyDiaryMonths(user);

      expect(result).toEqual([
        { year: 2026, month: 9 },
        { year: 2026, month: 1 },
        { year: 2025, month: 12 },
      ]);
      // ningún bucket trae un campo de conteo
      for (const bucket of result) {
        expect(Object.keys(bucket).sort()).toEqual(["month", "year"]);
      }
    });

    it("extrae año y mes en la zona horaria pedida (UTC por defecto)", async () => {
      const groupBy = vi.fn().mockReturnValue({ orderBy: vi.fn().mockResolvedValue([]) });
      const where = vi.fn(() => ({ groupBy }));
      const from = vi.fn(() => ({ where }));
      mocks.db.select.mockReturnValue({ from });

      await listMyDiaryMonths(user, "America/Santiago");
      await listMyDiaryMonths(user);

      const fields = mocks.db.select.mock.calls.map((call) => call[0] as { year: SQL });
      const [local, utc] = fields.map((field) => dialect.sqlToQuery(field.year));
      expect(local!.sql).toContain("AT TIME ZONE");
      expect(local!.params).toContain("America/Santiago");
      expect(utc!.params).toContain("UTC");
    });
  });

  it("no toca la tabla de valoración: no la importa del esquema", () => {
    const source = readFileSync(join(process.cwd(), "src/services/diary/diary.ts"), "utf8");
    const schemaImports = source.match(/import\s*\{([^}]*)\}\s*from\s*"@\/db\/schema"/)?.[1] ?? "";
    const identifiers = schemaImports
      .split(",")
      .map((part) => part.trim().split(/\s+as\s+/)[0])
      .filter(Boolean);
    expect(identifiers).not.toContain("rating");
  });

  describe("listUserDiary", () => {
    const owner = "00000000-0000-4000-8000-000000000010";
    const viewer = "00000000-0000-4000-8000-000000000011";

    it("devuelve entradas visibles cuando el lector tiene permiso", async () => {
      mocks.getProfileByUsername.mockResolvedValue({
        id: owner,
        username: "testuser",
        displayName: "Test",
        profileVisibility: "public",
        relation: "none",
        blockedByMe: false,
      });
      // Dos selects en paralelo: filas paginadas + total visible.
      mocks.db.select
        .mockReturnValueOnce(joinPaged([entryRow]))
        .mockReturnValueOnce(joinCount(37));

      const result = await listUserDiary("testuser", viewer, 1, 20);

      expect(result.entries).toHaveLength(1);
      expect(result.hasNext).toBe(false);
      // El total es el real (37), no la cantidad de la página traída (1).
      expect(result.totalCount).toBe(37);
      expect(mocks.getProfileByUsername).toHaveBeenCalledWith("testuser", viewer);
    });

    it("una entrada destacada anula la matriz de audiencia (spec diary-visibility)", async () => {
      mocks.getProfileByUsername.mockResolvedValue({
        id: owner,
        username: "testuser",
        displayName: "Test",
        profileVisibility: "public",
        relation: "none",
        blockedByMe: false,
      });
      const helper = joinPagedCapturing([entryRow]);
      mocks.db.select.mockReturnValueOnce(helper).mockReturnValueOnce(joinCount(1));

      await listUserDiary("testuser", viewer, 1, 20);

      const { sql } = dialect.sqlToQuery(helper.where.mock.calls[0]![0]);
      // El OR contra la tabla de destacados es lo que permite ver una entrada
      // fuera de su audiencia normal — sin esto, un visitante sin relación
      // solo vería `public`, nunca una entrada `private`/`followers` destacada.
      expect(sql).toContain("listen_entry_highlight");
    });

    it("devuelve lista vacía sin permiso (perfil privado sin seguir)", async () => {
      mocks.getProfileByUsername.mockResolvedValue({
        id: owner,
        username: "private",
        displayName: "Private",
        profileVisibility: "private",
        relation: "none",
        blockedByMe: false,
      });

      const result = await listUserDiary("private", viewer, 1, 20);

      expect(result.entries).toEqual([]);
      expect(result.hasNext).toBe(false);
      expect(result.totalCount).toBe(0);
      expect(mocks.db.select).not.toHaveBeenCalled();
    });

    it("devuelve lista vacía cuando hay bloqueo", async () => {
      mocks.getProfileByUsername.mockResolvedValue({
        id: owner,
        username: "blocked",
        displayName: "Blocked",
        profileVisibility: "public",
        relation: "blocked",
        blockedByMe: true,
      });

      const result = await listUserDiary("blocked", viewer, 1, 20);

      expect(result.entries).toEqual([]);
      expect(mocks.db.select).not.toHaveBeenCalled();
    });

    it("lanza 404 cuando el usuario no existe", async () => {
      mocks.getProfileByUsername.mockRejectedValue(
        Object.assign(new Error("USER_NOT_FOUND"), { code: "USER_NOT_FOUND", status: 404 }),
      );

      await expect(listUserDiary("nonexistent", viewer)).rejects.toMatchObject({
        code: "USER_NOT_FOUND",
        status: 404,
      });
    });

    it("rechaza paginación inválida", async () => {
      await expect(listUserDiary("user", viewer, 0)).rejects.toMatchObject({
        code: "VALIDATION_ERROR",
        status: 400,
      });
    });
  });

  describe("listFeed", () => {
    const viewer = "00000000-0000-4000-8000-000000000020";

    it("devuelve entradas de seguidos con autor", async () => {
      mocks.db.select
        .mockReturnValueOnce(whereTerminal([{ followedId: "00000000-0000-4000-8000-000000000021" }]))
        .mockReturnValueOnce(
          joinPaged([
            {
              ...entryRow,
              authorId: "00000000-0000-4000-8000-000000000021",
              authorUsername: "seguido",
              authorDisplayName: "Seguido",
            },
          ]),
        );

      const result = await listFeed(viewer, 1, 20);

      expect(result.entries).toHaveLength(1);
      const entry = result.entries[0];
      expect(entry).toHaveProperty("author");
      expect(entry!.author.username).toBe("seguido");
    });

    it("devuelve lista vacía cuando no sigue a nadie", async () => {
      mocks.db.select.mockReturnValueOnce(whereTerminal([]));

      const result = await listFeed(viewer, 1, 20);

      expect(result.entries).toEqual([]);
      expect(result.hasNext).toBe(false);
    });

    it("rechaza paginación inválida", async () => {
      await expect(listFeed(viewer, 0)).rejects.toMatchObject({
        code: "VALIDATION_ERROR",
        status: 400,
      });
    });
  });
});

describe("createListenEntry — audiencia del contenido nuevo (spec default-audience)", () => {
  beforeEach(() => vi.clearAllMocks());

  function arrangeCreate(audienceOfRow: string) {
    mocks.db.select
      .mockReturnValueOnce(whereTerminal([{ count: 0 }]))
      .mockReturnValueOnce(joinLimit([{ ...entryRow, listenContext: "first_listen", audience: audienceOfRow }]));
    const values = vi.fn(() => ({ returning: vi.fn().mockResolvedValue([{ id: entryRow.id }]) }));
    mocks.db.insert.mockReturnValue({ values });
    mocks.db.delete.mockReturnValue({ where: vi.fn().mockResolvedValue([]) });
    return values;
  }

  it("con una preferencia del usuario la entrada nace con esa audiencia, no `private`", async () => {
    const values = arrangeCreate("public");
    audience.resolve.mockResolvedValueOnce("public");

    await createListenEntry(target, user);

    expect(audience.resolve).toHaveBeenCalledWith(user, "diary");
    expect(values).toHaveBeenCalledWith(expect.objectContaining({ audience: "public" }));
  });

  it("sin preferencia el registro rápido sigue naciendo `private`", async () => {
    const values = arrangeCreate("private");

    await createListenEntry(target, user);

    expect(values).toHaveBeenCalledWith(expect.objectContaining({ audience: "private" }));
  });
});
