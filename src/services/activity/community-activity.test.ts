import { describe, expect, it, vi, beforeEach } from "vitest";
import { PgDialect } from "drizzle-orm/pg-core";
import type { SQL } from "drizzle-orm";
import { listCommunityActivity } from "./community-activity";

const mocks = vi.hoisted(() => ({
  db: { select: vi.fn() },
}));

import { withSortAt } from "@/test/feed-rows";
vi.mock("@/db", () => ({ db: mocks.db }));

// innerJoin()×n.where().orderBy().limit() → terminal de cada query de fuente.
function sourceQuery(rows: unknown[]) {
  const limit = vi.fn().mockResolvedValue(withSortAt(rows));
  const orderBy = vi.fn(() => ({ limit }));
  const where = vi.fn(() => ({ orderBy }));
  const chain = { innerJoin: vi.fn(() => chain), leftJoin: vi.fn(() => chain), where };
  const from = vi.fn(() => chain);
  return { from };
}

const author = { id: "00000000-0000-4000-8000-000000000002", username: "alguien", displayName: "Alguien" };

const ratingRow = (id: string, date: string) => ({
  id,
  stars: "4.5",
  detailedScore: null,
  updatedAt: new Date(date),
  artistId: "00000000-0000-4000-8000-000000000001",
  releaseGroupId: null,
  recordingId: null,
  artistName: "Pink Floyd",
  releaseTitle: null,
  releaseCover: null,
  recordingTitle: null,
  authorId: author.id,
  authorUsername: author.username,
  authorDisplayName: author.displayName,
});

const commentRow = (id: string, date: string) => ({
  id,
  body: "Un discazo",
  createdAt: new Date(date),
  artistId: "00000000-0000-4000-8000-000000000001",
  releaseGroupId: null,
  recordingId: null,
  artistName: "Pink Floyd",
  releaseTitle: null,
  releaseCover: null,
  recordingTitle: null,
  authorId: author.id,
  authorUsername: author.username,
  authorDisplayName: author.displayName,
});

const reviewRow = (id: string, date: string) => ({
  id,
  title: "Obra maestra",
  body: "Un ensayo sobre el disco",
  updatedAt: new Date(date),
  artistId: "00000000-0000-4000-8000-000000000001",
  releaseGroupId: null,
  recordingId: null,
  artistName: "Pink Floyd",
  releaseTitle: null,
  releaseCover: null,
  recordingTitle: null,
  authorId: author.id,
  authorUsername: author.username,
  authorDisplayName: author.displayName,
});

// listCommunityActivity consulta rating, comment, review y Láminas en ese orden (Promise.all).
function mockSources(ratings: unknown[], comments: unknown[], reviews: unknown[], laminas: unknown[] = []) {
  mocks.db.select
    .mockReturnValueOnce(sourceQuery(ratings))
    .mockReturnValueOnce(sourceQuery(comments))
    .mockReturnValueOnce(sourceQuery(reviews))
    .mockReturnValueOnce(sourceQuery(laminas));
}

const laminaRow = (id: string, date: string) => ({
  id,
  title: "Mis años 70",
  entityType: "release-group",
  kind: "tier",
  audience: "public",
  createdAt: new Date(date),
  updatedAt: new Date(date),
  authorId: author.id,
  authorUsername: author.username,
  authorDisplayName: author.displayName,
});

describe("listCommunityActivity", () => {
  // `mockReset`: un test que no consume todas sus fuentes no debe dejarlas en cola para el siguiente.
  beforeEach(() => mocks.db.select.mockReset());

  it("fusiona ratings, comentarios y reseñas ordenados por fecha descendente", async () => {
    mockSources(
      [ratingRow("00000000-0000-4000-8000-000000000003", "2026-01-01T00:00:00Z")],
      [commentRow("00000000-0000-4000-8000-000000000004", "2026-01-03T00:00:00Z")],
      [reviewRow("00000000-0000-4000-8000-000000000005", "2026-01-02T00:00:00Z")],
    );

    const result = await listCommunityActivity(null, null, 10);

    expect(result.entries.map((entry) => entry.kind)).toEqual(["comment", "review", "rating"]);
    expect(result.nextCursor).toBeNull();
    expect(result.hasNext).toBe(false);
  });

  it("incluye el título y el cuerpo de una reseña", async () => {
    mockSources([], [], [reviewRow("00000000-0000-4000-8000-000000000005", "2026-01-02T00:00:00Z")]);

    const result = await listCommunityActivity(null, null, 10);

    expect(result.entries[0]).toMatchObject({
      kind: "review",
      title: "Obra maestra",
      body: "Un ensayo sobre el disco",
    });
  });

  it("pagina con hasNext cuando hay más de una página", async () => {
    const ratings = Array.from({ length: 11 }, (_, i) =>
      ratingRow(
        `00000000-0000-4000-8000-0000000000${10 + i}`,
        `2026-01-${String(20 - i).padStart(2, "0")}T00:00:00Z`,
      ),
    );
    mockSources(ratings, [], []);

    const result = await listCommunityActivity(null, null, 10);

    expect(result.entries).toHaveLength(10);
    expect(result.hasNext).toBe(true);
  });

  // openspec: add-games-to-activity
  it("mezcla las Láminas públicas por fecha y nombra su tipo", async () => {
    mockSources(
      [ratingRow("00000000-0000-4000-8000-000000000003", "2026-01-01T00:00:00Z")],
      [],
      [],
      [laminaRow("00000000-0000-4000-8000-000000000006", "2026-01-05T00:00:00Z")],
    );

    const result = await listCommunityActivity(null, null, 10);

    expect(result.entries.map((entry) => entry.kind)).toEqual(["list", "rating"]);
    expect(result.entries[0]).toMatchObject({ list: { lamina: true, laminaKind: "tier" }, audience: "public" });
  });

  it("solo consulta las Láminas con audiencia pública, visibles y con contenido", async () => {
    const wheres: SQL[] = [];
    const where = vi.fn((condition: SQL) => {
      wheres.push(condition);
      return { orderBy: vi.fn(() => ({ limit: vi.fn().mockResolvedValue([]) })) };
    });
    const chain = { innerJoin: vi.fn(() => chain), leftJoin: vi.fn(() => chain), where };
    mocks.db.select.mockReturnValueOnce({ from: vi.fn(() => chain) });

    await listCommunityActivity(null, null, 10, { kind: "list" });

    expect(mocks.db.select).toHaveBeenCalledTimes(1);
    const query = new PgDialect().sqlToQuery(wheres[0]!);
    expect(query.sql).toContain('"audience" = $');
    expect(query.sql).toContain('"moderation_status" = $');
    expect(query.sql).toContain("i.tier IS NOT NULL");
    expect(query.params).toContain("public");
    expect(query.params).not.toContain("standard");
  });

  it("con `kinds` solo compone las fuentes pedidas", async () => {
    mockSources([], [], []);

    await listCommunityActivity(null, null, 10, { kinds: ["rating", "comment", "review"] });

    expect(mocks.db.select).toHaveBeenCalledTimes(3);
  });

  it("valida la paginación", async () => {
    await expect(listCommunityActivity(null, "no-es-un-cursor", 10)).rejects.toMatchObject({
      code: "VALIDATION_ERROR",
    });
    await expect(listCommunityActivity(null, null, 999)).rejects.toMatchObject({
      code: "VALIDATION_ERROR",
    });
  });

  it("funciona sin lector (anónimo)", async () => {
    mockSources([ratingRow("00000000-0000-4000-8000-000000000003", "2026-01-01T00:00:00Z")], [], []);

    const result = await listCommunityActivity(null, null, 10);

    expect(result.entries).toHaveLength(1);
  });

  it("con kind consulta solo esa fuente (redesign-activity-page)", async () => {
    mocks.db.select.mockReturnValueOnce(
      sourceQuery([reviewRow("00000000-0000-4000-8000-000000000005", "2026-01-02T00:00:00Z")]),
    );

    const result = await listCommunityActivity(null, null, 10, { kind: "review" });

    // Una sola consulta: valoraciones y comentarios ni se piden.
    expect(mocks.db.select).toHaveBeenCalledTimes(1);
    expect(result.entries.map((entry) => entry.kind)).toEqual(["review"]);
  });

  it("excluye comentarios y reseñas ocultos por moderación (content-moderation)", async () => {
    const dialect = new PgDialect();
    const wheres: SQL[] = [];
    const capturing = () => {
      const limit = vi.fn().mockResolvedValue([]);
      const orderBy = vi.fn(() => ({ limit }));
      const where = vi.fn((condition: SQL) => {
        wheres.push(condition);
        return { orderBy };
      });
      const chain = { innerJoin: vi.fn(() => chain), leftJoin: vi.fn(() => chain), where };
      return { from: vi.fn(() => chain) };
    };
    for (let i = 0; i < 4; i++) mocks.db.select.mockReturnValueOnce(capturing());

    await listCommunityActivity(null, null, 10);

    const [ratingWhere, commentWhere, reviewWhere] = wheres.map((w) => dialect.sqlToQuery(w));
    expect(commentWhere!.sql).toContain('"comment"."moderation_status" = $');
    expect(reviewWhere!.sql).toContain('"review"."moderation_status" = $');
    expect(commentWhere!.params).toContain("visible");
    expect(reviewWhere!.params).toContain("visible");
    // Las valoraciones no se moderan.
    expect(ratingWhere!.sql).not.toContain("moderation_status");
  });

  // openspec: redesign-signed-in-home-phase3
  it("con excludeViewer deja fuera al propio lector en todas las fuentes; sin él, no", async () => {
    const dialect = new PgDialect();
    const viewer = "00000000-0000-4000-8000-0000000000aa";
    const run = async (excludeViewer: boolean) => {
      const wheres: SQL[] = [];
      const capturing = () => {
        const limit = vi.fn().mockResolvedValue([]);
        const orderBy = vi.fn(() => ({ limit }));
        const where = vi.fn((condition: SQL) => {
          wheres.push(condition);
          return { orderBy };
        });
        const chain = { innerJoin: vi.fn(() => chain), leftJoin: vi.fn(() => chain), where };
        return { from: vi.fn(() => chain) };
      };
      for (let i = 0; i < 4; i++) mocks.db.select.mockReturnValueOnce(capturing());
      await listCommunityActivity(viewer, null, 10, { excludeViewer });
      return wheres.map((w) => dialect.sqlToQuery(w));
    };

    const excluded = await run(true);
    expect(excluded).toHaveLength(4);
    for (const query of excluded) expect(query.sql).toMatch(/"(user|owner)_id" <> \$/);
    for (const query of await run(false)) expect(query.sql).not.toContain("<>");
  });
});
