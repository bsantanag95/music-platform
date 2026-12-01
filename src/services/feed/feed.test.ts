import { describe, expect, it, vi } from "vitest";
import type { SQL } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { listFeed } from "./feed";

const mocks = vi.hoisted(() => ({
  db: { select: vi.fn() },
}));

import { withSortAt } from "@/test/feed-rows";
vi.mock("@/db", () => ({ db: mocks.db }));

// Los filtros de `listFeed` arman condiciones reales de drizzle (no están
// mockeadas, solo `db` lo está) — `PgDialect().sqlToQuery` las renderiza a SQL
// + parámetros reales para poder verificar qué se filtró sin pegarle a
// Postgres. Mismo criterio que `services/diary/diary.test.ts`.
const dialect = new PgDialect();

// from().innerJoin(appUser).where(): las personas seguidas se acotan a cuentas ACTIVAS
// (spec account-lifecycle), por eso hay un join con `app_user`.
function followedQuery(followedIds: string[]) {
  const where = vi.fn().mockResolvedValue(followedIds.map((followedId) => ({ followedId })));
  const chain = { innerJoin: vi.fn(() => chain), where };
  const from = vi.fn(() => chain);
  return { from, where };
}

// leftJoin()×n.where().orderBy().limit() → terminal de cada fuente del feed
function sourceQuery(rows: unknown[]) {
  const limit = vi.fn().mockResolvedValue(withSortAt(rows));
  const orderBy = vi.fn(() => ({ limit }));
  const where = vi.fn(() => ({ orderBy }));
  const chain = { leftJoin: vi.fn(() => chain), where };
  const from = vi.fn(() => chain);
  return { from };
}

// Igual que `sourceQuery`, pero exponiendo el mock de `where` para inspeccionar
// la condición SQL real que recibió (filtros de tipo/autor/búsqueda).
function sourceQueryCapturing(rows: unknown[]) {
  const limit = vi.fn().mockResolvedValue(withSortAt(rows));
  const orderBy = vi.fn(() => ({ limit }));
  const where = vi.fn<(condition: SQL) => { orderBy: typeof orderBy }>(() => ({ orderBy }));
  const chain = { leftJoin: vi.fn(() => chain), where };
  const from = vi.fn(() => chain);
  return { from, where };
}

// Fallback de las queries que un test no configura: vacía tanto si termina en
// `where()` (avatares de la página) como en `where().orderBy().limit()`
// (fuentes del feed).
function emptyQuery() {
  const where = vi.fn(() => Object.assign(Promise.resolve([]), { orderBy: () => ({ limit: async () => [] }) }));
  const chain = { innerJoin: vi.fn(() => chain), leftJoin: vi.fn(() => chain), where };
  return { from: vi.fn(() => chain) };
}

const author = { id: "00000000-0000-4000-8000-000000000002", username: "seguido", displayName: "Seguido" };

const listenRow = {
  id: "00000000-0000-4000-8000-000000000003",
  listenContext: "first_listen",
  body: null,
  reaction: "loved",
  audience: "followers",
  createdAt: new Date("2026-01-01T00:00:00Z"),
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
};

describe("servicio de feed ampliado", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Las fuentes que un test no configura (colección, wishlist y Caminos,
    // openspec: expand-feed-coverage) devuelven vacío.
    mocks.db.select.mockReset().mockReturnValue(emptyQuery());
  });

  it("rechaza paginación inválida", async () => {
    await expect(listFeed(author.id, "no-es-un-cursor")).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  });

  it("devuelve lista vacía sin seguidos", async () => {
    mocks.db.select.mockReturnValue(followedQuery([]));
    const result = await listFeed(author.id, null, 20);
    expect(result.entries).toEqual([]);
    expect(result.hasNext).toBe(false);
  });

  it("fusiona escuchas, favoritos y listas ordenados por fecha", async () => {
    const followed = ["u2"];
    mocks.db.select
      .mockReturnValueOnce(followedQuery(followed))  // seguidos
      .mockReturnValueOnce(sourceQuery([listenRow]))  // escuchas
      .mockReturnValueOnce(sourceQuery([{  // favoritos
        id: "00000000-0000-4000-8000-000000000004",
        audience: "public",
        createdAt: new Date("2026-01-02T00:00:00Z"),
        artistId: null,
        releaseGroupId: null,
        recordingId: "00000000-0000-4000-8000-000000000005",
        artistName: null,
        releaseTitle: null,
        releaseCover: null,
        recordingTitle: "Comfortably Numb",
        authorId: author.id,
        authorUsername: author.username,
        authorDisplayName: author.displayName,
      }]))
      .mockReturnValueOnce(sourceQuery([{  // listas
        id: "00000000-0000-4000-8000-000000000006",
        entityType: "release-group",
        title: "Discos esenciales",
        audience: "public",
        createdAt: new Date("2026-01-03T00:00:00Z"),
        updatedAt: new Date("2026-01-03T00:00:00Z"),
        authorId: author.id,
        authorUsername: author.username,
        authorDisplayName: author.displayName,
      }]))
      .mockReturnValueOnce(sourceQuery([]))  // ratings
      .mockReturnValueOnce(sourceQuery([]))  // comentarios
      .mockReturnValueOnce(sourceQuery([]))  // reseñas
      .mockReturnValueOnce(sourceQuery([]))  // follows
      .mockReturnValueOnce(sourceQuery([]));  // follow-artist

    const result = await listFeed(author.id, null, 20);

    expect(result.entries.length).toBe(3);
    expect(result.entries[0]!.kind).toBe("list");
    expect(result.entries[1]!.kind).toBe("favorite");
    expect(result.entries[2]!.kind).toBe("listen");
  });

  it("expone el artista principal en el objetivo de un álbum y null en el de un artista", async () => {
    mocks.db.select
      .mockReturnValueOnce(followedQuery(["u2"]))
      .mockReturnValueOnce(sourceQuery([]))  // escuchas
      .mockReturnValueOnce(sourceQuery([
        {  // favorito de álbum → artista acreditado
          id: "00000000-0000-4000-8000-0000000000a1",
          audience: "public",
          createdAt: new Date("2026-02-02T00:00:00Z"),
          artistId: null,
          releaseGroupId: "00000000-0000-4000-8000-0000000000a2",
          recordingId: null,
          artistName: null,
          creditedArtist: "Tame Impala",
          creditedArtistId: "00000000-0000-4000-8000-0000000000a5",
          releaseTitle: "Currents",
          releaseCover: null,
          recordingTitle: null,
          authorId: author.id,
          authorUsername: author.username,
          authorDisplayName: author.displayName,
        },
        {  // favorito de artista → sin artista separado
          id: "00000000-0000-4000-8000-0000000000a3",
          audience: "public",
          createdAt: new Date("2026-02-01T00:00:00Z"),
          artistId: "00000000-0000-4000-8000-0000000000a4",
          releaseGroupId: null,
          recordingId: null,
          artistName: "Radiohead",
          creditedArtist: null,
          creditedArtistId: null,
          releaseTitle: null,
          releaseCover: null,
          recordingTitle: null,
          authorId: author.id,
          authorUsername: author.username,
          authorDisplayName: author.displayName,
        },
      ]))
      .mockReturnValueOnce(sourceQuery([]))  // listas
      .mockReturnValueOnce(sourceQuery([]))  // ratings
      .mockReturnValueOnce(sourceQuery([]))  // comentarios
      .mockReturnValueOnce(sourceQuery([]))  // reseñas
      .mockReturnValueOnce(sourceQuery([]))  // follows
      .mockReturnValueOnce(sourceQuery([]));  // follow-artist

    const result = await listFeed(author.id, null, 20);

    const album = result.entries.find((e) => e.id === "00000000-0000-4000-8000-0000000000a1");
    const artistFav = result.entries.find((e) => e.id === "00000000-0000-4000-8000-0000000000a3");
    expect(album && "target" in album ? album.target : null).toMatchObject({
      title: "Currents",
      artistName: "Tame Impala",
      artistId: "00000000-0000-4000-8000-0000000000a5",
    });
    expect(artistFav && "target" in artistFav ? artistFav.target : null).toMatchObject({
      title: "Radiohead",
      artistName: null,
      artistId: null,
    });
  });

  it("distingue evento de lista actualizada por updatedAt > createdAt", async () => {
    const followed = ["u2"];
    mocks.db.select
      .mockReturnValueOnce(followedQuery(followed))
      .mockReturnValueOnce(sourceQuery([]))
      .mockReturnValueOnce(sourceQuery([]))
      .mockReturnValueOnce(sourceQuery([{
        id: "00000000-0000-4000-8000-000000000006",
        entityType: "artist",
        title: "Mis bandas",
        audience: "followers",
        createdAt: new Date("2026-01-01T00:00:00Z"),
        updatedAt: new Date("2026-01-04T00:00:00Z"),
        authorId: author.id,
        authorUsername: author.username,
        authorDisplayName: author.displayName,
      }]))
      .mockReturnValueOnce(sourceQuery([]))
      .mockReturnValueOnce(sourceQuery([]))
      .mockReturnValueOnce(sourceQuery([]))
      .mockReturnValueOnce(sourceQuery([]))  // follows
      .mockReturnValueOnce(sourceQuery([]));  // follow-artist

    const result = await listFeed(author.id, null, 20);
    expect(result.entries[0]!.kind).toBe("list");
    expect((result.entries[0] as { event: string }).event).toBe("updated");
  });

  it("muestra el rating vigente una sola vez tras un cambio de valoración", async () => {
    const followed = ["u2"];
    mocks.db.select
      .mockReturnValueOnce(followedQuery(followed))
      .mockReturnValueOnce(sourceQuery([]))  // escuchas
      .mockReturnValueOnce(sourceQuery([]))  // favoritos
      .mockReturnValueOnce(sourceQuery([]))  // listas
      .mockReturnValueOnce(sourceQuery([{  // ratings: solo la fila vigente, ya reemplazada por upsert
        id: "00000000-0000-4000-8000-000000000007",
        stars: "4.5",
        detailedScore: 90,
        updatedAt: new Date("2026-01-05T00:00:00Z"),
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
      }]))
      .mockReturnValueOnce(sourceQuery([]))  // comentarios
      .mockReturnValueOnce(sourceQuery([]))  // reseñas
      .mockReturnValueOnce(sourceQuery([]))  // follows
      .mockReturnValueOnce(sourceQuery([]));  // follow-artist

    const result = await listFeed(author.id, null, 20);

    expect(result.entries.length).toBe(1);
    expect(result.entries[0]).toMatchObject({ kind: "rating", stars: "4.5", detailedScore: 90 });
  });

  it("expone el álbum que contiene la canción valorada, para la detección de barrido (add-feed-album-sweep)", async () => {
    mocks.db.select
      .mockReturnValueOnce(followedQuery(["u2"]))
      .mockReturnValueOnce(sourceQuery([])) // escuchas
      .mockReturnValueOnce(sourceQuery([])) // favoritos
      .mockReturnValueOnce(sourceQuery([])) // listas
      .mockReturnValueOnce(sourceQuery([
        { // rating de canción → álbum resuelto
          id: "00000000-0000-4000-8000-0000000000b1",
          stars: "4.0",
          detailedScore: null,
          updatedAt: new Date("2026-03-01T00:00:00Z"),
          artistId: null,
          releaseGroupId: null,
          recordingId: "00000000-0000-4000-8000-0000000000b2",
          artistName: null,
          creditedArtist: "Sabrina Carpenter",
          creditedArtistId: "00000000-0000-4000-8000-0000000000b3",
          recordingAlbumId: "00000000-0000-4000-8000-0000000000b4",
          recordingAlbumTitle: "Man's Best Friend",
          releaseTitle: null,
          releaseCover: null,
          recordingTitle: "Tears",
          authorId: author.id,
          authorUsername: author.username,
          authorDisplayName: author.displayName,
        },
        { // rating de artista → sin álbum
          id: "00000000-0000-4000-8000-0000000000b5",
          stars: "5.0",
          detailedScore: null,
          updatedAt: new Date("2026-03-02T00:00:00Z"),
          artistId: "00000000-0000-4000-8000-0000000000b6",
          releaseGroupId: null,
          recordingId: null,
          artistName: "Radiohead",
          creditedArtist: null,
          creditedArtistId: null,
          recordingAlbumId: null,
          recordingAlbumTitle: null,
          releaseTitle: null,
          releaseCover: null,
          recordingTitle: null,
          authorId: author.id,
          authorUsername: author.username,
          authorDisplayName: author.displayName,
        },
      ]))
      .mockReturnValueOnce(sourceQuery([])) // comentarios
      .mockReturnValueOnce(sourceQuery([])) // reseñas
      .mockReturnValueOnce(sourceQuery([])) // follows
      .mockReturnValueOnce(sourceQuery([])); // follow-artist

    const result = await listFeed(author.id, null, 20);

    const song = result.entries.find((e) => e.id === "00000000-0000-4000-8000-0000000000b1");
    const artistRating = result.entries.find((e) => e.id === "00000000-0000-4000-8000-0000000000b5");
    expect(song && "target" in song ? song.target : null).toMatchObject({
      albumId: "00000000-0000-4000-8000-0000000000b4",
      albumTitle: "Man's Best Friend",
    });
    expect(artistRating && "target" in artistRating ? artistRating.target : null).toMatchObject({
      albumId: null,
      albumTitle: null,
    });
  });

  it("expone el álbum también para un favorito de canción, así un favorito de paso no rompe el barrido", async () => {
    mocks.db.select
      .mockReturnValueOnce(followedQuery(["u2"]))
      .mockReturnValueOnce(sourceQuery([])) // escuchas
      .mockReturnValueOnce(sourceQuery([{
        id: "00000000-0000-4000-8000-0000000000c1",
        audience: "public",
        createdAt: new Date("2026-03-03T00:00:00Z"),
        artistId: null,
        releaseGroupId: null,
        recordingId: "00000000-0000-4000-8000-0000000000c2",
        artistName: null,
        creditedArtist: "Sabrina Carpenter",
        creditedArtistId: "00000000-0000-4000-8000-0000000000c3",
        recordingAlbumId: "00000000-0000-4000-8000-0000000000c4",
        recordingAlbumTitle: "Man's Best Friend",
        releaseTitle: null,
        releaseCover: null,
        recordingTitle: "Bear",
        authorId: author.id,
        authorUsername: author.username,
        authorDisplayName: author.displayName,
      }])) // favoritos
      .mockReturnValueOnce(sourceQuery([])) // listas
      .mockReturnValueOnce(sourceQuery([])) // ratings
      .mockReturnValueOnce(sourceQuery([])) // comentarios
      .mockReturnValueOnce(sourceQuery([])) // reseñas
      .mockReturnValueOnce(sourceQuery([])) // follows
      .mockReturnValueOnce(sourceQuery([])); // follow-artist

    const result = await listFeed(author.id, null, 20);

    const fav = result.entries.find((e) => e.id === "00000000-0000-4000-8000-0000000000c1");
    expect(fav && "target" in fav ? fav.target : null).toMatchObject({
      albumId: "00000000-0000-4000-8000-0000000000c4",
      albumTitle: "Man's Best Friend",
    });
  });

  it("muestra una entrada por cada comentario del mismo objetivo", async () => {
    const followed = ["u2"];
    const commentRow = (id: string, createdAt: string) => ({
      id,
      body: `Comentario ${id}`,
      createdAt: new Date(createdAt),
      artistId: null,
      releaseGroupId: "00000000-0000-4000-8000-000000000008",
      recordingId: null,
      artistName: null,
      releaseTitle: "The Wall",
      releaseCover: null,
      recordingTitle: null,
      authorId: author.id,
      authorUsername: author.username,
      authorDisplayName: author.displayName,
    });

    mocks.db.select
      .mockReturnValueOnce(followedQuery(followed))
      .mockReturnValueOnce(sourceQuery([]))  // escuchas
      .mockReturnValueOnce(sourceQuery([]))  // favoritos
      .mockReturnValueOnce(sourceQuery([]))  // listas
      .mockReturnValueOnce(sourceQuery([]))  // ratings
      .mockReturnValueOnce(sourceQuery([
        commentRow("00000000-0000-4000-8000-000000000009", "2026-01-06T00:00:00Z"),
        commentRow("00000000-0000-4000-8000-00000000000a", "2026-01-05T00:00:00Z"),
      ]))
      .mockReturnValueOnce(sourceQuery([]))  // reseñas
      .mockReturnValueOnce(sourceQuery([]))  // follows
      .mockReturnValueOnce(sourceQuery([]));  // follow-artist

    const result = await listFeed(author.id, null, 20);

    expect(result.entries.length).toBe(2);
    expect(result.entries.every((entry) => entry.kind === "comment")).toBe(true);
    expect(result.entries[0]!.id).toBe("00000000-0000-4000-8000-000000000009");
  });

  it("ordena cronológicamente entre las fuentes", async () => {
    const followed = ["u2"];
    mocks.db.select
      .mockReturnValueOnce(followedQuery(followed))
      .mockReturnValueOnce(sourceQuery([listenRow]))  // 2026-01-01
      .mockReturnValueOnce(sourceQuery([]))  // favoritos
      .mockReturnValueOnce(sourceQuery([]))  // listas
      .mockReturnValueOnce(sourceQuery([{  // rating: 2026-01-07 (más reciente)
        id: "00000000-0000-4000-8000-00000000000b",
        stars: "5.0",
        detailedScore: null,
        updatedAt: new Date("2026-01-07T00:00:00Z"),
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
      }]))
      .mockReturnValueOnce(sourceQuery([{  // comentario: 2026-01-02
        id: "00000000-0000-4000-8000-00000000000c",
        body: "Genial",
        createdAt: new Date("2026-01-02T00:00:00Z"),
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
      }]))
      .mockReturnValueOnce(sourceQuery([{  // reseña: 2026-01-04
        id: "00000000-0000-4000-8000-00000000000e",
        title: "Un disco total",
        body: "Reseña larga sobre el disco.",
        updatedAt: new Date("2026-01-04T00:00:00Z"),
        artistId: null,
        releaseGroupId: "00000000-0000-4000-8000-000000000010",
        recordingId: null,
        artistName: null,
        creditedArtist: "Pink Floyd",
        releaseTitle: "The Wall",
        releaseCover: null,
        recordingTitle: null,
        authorId: author.id,
        authorUsername: author.username,
        authorDisplayName: author.displayName,
      }]))
      .mockReturnValueOnce(sourceQuery([]))  // follows
      .mockReturnValueOnce(sourceQuery([]));  // follow-artist

    const result = await listFeed(author.id, null, 20);

    expect(result.entries.map((entry) => entry.kind)).toEqual(["rating", "review", "comment", "listen"]);
  });

  describe("reseñas en el feed (rework-feed-tiers)", () => {
    const reviewRow = (over: Record<string, unknown> = {}) => ({
      id: "00000000-0000-4000-8000-0000000000f0",
      title: "Una escucha total",
      body: "Cuerpo largo de la reseña, con varias frases sobre el disco.",
      updatedAt: new Date("2026-03-10T00:00:00Z"),
      artistId: null,
      releaseGroupId: "00000000-0000-4000-8000-0000000000f1",
      recordingId: null,
      artistName: null,
      creditedArtist: "Radiohead",
      releaseTitle: "In Rainbows",
      releaseCover: null,
      recordingTitle: null,
      authorId: author.id,
      authorUsername: author.username,
      authorDisplayName: author.displayName,
      ...over,
    });

    it("expone la reseña como entrada con su updatedAt, título y cuerpo", async () => {
      mocks.db.select
        .mockReturnValueOnce(followedQuery(["u2"]))
        .mockReturnValueOnce(sourceQuery([]))  // escuchas
        .mockReturnValueOnce(sourceQuery([]))  // favoritos
        .mockReturnValueOnce(sourceQuery([]))  // listas
        .mockReturnValueOnce(sourceQuery([]))  // ratings
        .mockReturnValueOnce(sourceQuery([]))  // comentarios
        .mockReturnValueOnce(sourceQuery([reviewRow()]))  // reseñas
        .mockReturnValueOnce(sourceQuery([]))  // follows
        .mockReturnValueOnce(sourceQuery([]));  // follow-artist

      const result = await listFeed(author.id, null, 20);

      expect(result.entries).toHaveLength(1);
      expect(result.entries[0]).toMatchObject({
        kind: "review",
        title: "Una escucha total",
        body: "Cuerpo largo de la reseña, con varias frases sobre el disco.",
        createdAt: "2026-03-10T00:00:00.000Z",
        target: { type: "release-group", title: "In Rainbows", artistName: "Radiohead" },
      });
    });

    it("una reseña editada sigue siendo una sola entrada, fechada por su última edición", async () => {
      mocks.db.select
        .mockReturnValueOnce(followedQuery(["u2"]))
        .mockReturnValueOnce(sourceQuery([]))
        .mockReturnValueOnce(sourceQuery([]))
        .mockReturnValueOnce(sourceQuery([]))
        .mockReturnValueOnce(sourceQuery([]))
        .mockReturnValueOnce(sourceQuery([]))
        .mockReturnValueOnce(sourceQuery([reviewRow({ updatedAt: new Date("2026-04-01T12:00:00Z") })]))
        .mockReturnValueOnce(sourceQuery([]))  // follows
        .mockReturnValueOnce(sourceQuery([]));  // follow-artist

      const result = await listFeed(author.id, null, 20);

      expect(result.entries).toHaveLength(1);
      expect(result.entries[0]!.createdAt).toBe("2026-04-01T12:00:00.000Z");
    });

    it("kind=review solo consulta la fuente de reseñas", async () => {
      mocks.db.select
        .mockReturnValueOnce(followedQuery(["u2"]))
        .mockReturnValueOnce(sourceQuery([reviewRow()]));

      const result = await listFeed(author.id, null, 20, { kind: "review" });

      expect(result.entries).toHaveLength(1);
      expect(result.entries[0]!.kind).toBe("review");
      expect(mocks.db.select).toHaveBeenCalledTimes(3); // fuente + amigos + avatares de la página
    });

    it("mantiene el filtro de bloqueo sobre la fuente de reseñas", async () => {
      const capturing = sourceQueryCapturing([]);
      mocks.db.select.mockReturnValueOnce(followedQuery(["u2"])).mockReturnValueOnce(capturing);

      await listFeed(author.id, null, 20, { kind: "review" });

      const { sql } = dialect.sqlToQuery(capturing.where.mock.calls[0]![0]);
      expect(sql.toLowerCase()).toContain("block");
    });

    it("excluye las reseñas ocultas por moderación", async () => {
      const capturing = sourceQueryCapturing([]);
      mocks.db.select.mockReturnValueOnce(followedQuery(["u2"])).mockReturnValueOnce(capturing);

      await listFeed(author.id, null, 20, { kind: "review" });

      const { sql, params } = dialect.sqlToQuery(capturing.where.mock.calls[0]![0]);
      expect(sql).toContain('"review"."moderation_status" = $');
      expect(params).toContain("visible");
    });

    it("excluye los comentarios ocultos por moderación", async () => {
      const capturing = sourceQueryCapturing([]);
      mocks.db.select.mockReturnValueOnce(followedQuery(["u2"])).mockReturnValueOnce(capturing);

      await listFeed(author.id, null, 20, { kind: "comment" });

      const { sql, params } = dialect.sqlToQuery(capturing.where.mock.calls[0]![0]);
      expect(sql).toContain('"comment"."moderation_status" = $');
      expect(params).toContain("visible");
    });

    it("q sobre reseñas filtra por el título del álbum, no por el cuerpo de la reseña", async () => {
      const capturing = sourceQueryCapturing([]);
      mocks.db.select.mockReturnValueOnce(followedQuery(["u2"])).mockReturnValueOnce(capturing);

      await listFeed(author.id, null, 20, { kind: "review", q: "rainbows" });

      const { sql, params } = dialect.sqlToQuery(capturing.where.mock.calls[0]![0]);
      expect(sql.toLowerCase()).toContain("ilike");
      expect(sql.toLowerCase()).not.toContain("body");
      // 3 columnas de título + el artista acreditado, nunca el cuerpo de la reseña
      expect(params.filter((p) => p === "%rainbows%")).toHaveLength(4);
    });
  });

  describe("seguir a un usuario (add-feed-kind-differentiation)", () => {
    const followRow = (over: Record<string, unknown> = {}) => ({
      id: "00000000-0000-4000-8000-000000000f00",
      createdAt: new Date("2026-05-01T00:00:00Z"),
      authorId: author.id,
      authorUsername: author.username,
      authorDisplayName: author.displayName,
      followedId: "00000000-0000-4000-8000-000000000f01",
      followedUsername: "ana",
      followedDisplayName: "Ana",
      ...over,
    });

    it("expone una entrada de seguir a un usuario con autor y persona seguida", async () => {
      mocks.db.select
        .mockReturnValueOnce(followedQuery(["u2"]))
        .mockReturnValueOnce(sourceQuery([])) // escuchas
        .mockReturnValueOnce(sourceQuery([])) // favoritos
        .mockReturnValueOnce(sourceQuery([])) // listas
        .mockReturnValueOnce(sourceQuery([])) // ratings
        .mockReturnValueOnce(sourceQuery([])) // comentarios
        .mockReturnValueOnce(sourceQuery([])) // reseñas
        .mockReturnValueOnce(sourceQuery([followRow()])) // follows
        .mockReturnValueOnce(sourceQuery([])); // follow-artist

      const result = await listFeed(author.id, null, 20);

      expect(result.entries).toHaveLength(1);
      expect(result.entries[0]).toMatchObject({
        kind: "follow",
        author: { id: author.id, username: author.username },
        followedUser: { id: "00000000-0000-4000-8000-000000000f01", username: "ana", displayName: "Ana" },
      });
    });

    it("la condición incluye perfil público o ya seguido, exclusión del propio lector y bloqueo", async () => {
      const capturing = sourceQueryCapturing([]);
      mocks.db.select
        .mockReturnValueOnce(followedQuery(["u2"]))
        .mockReturnValueOnce(sourceQuery([]))
        .mockReturnValueOnce(sourceQuery([]))
        .mockReturnValueOnce(sourceQuery([]))
        .mockReturnValueOnce(sourceQuery([]))
        .mockReturnValueOnce(sourceQuery([]))
        .mockReturnValueOnce(sourceQuery([]))
        .mockReturnValueOnce(capturing)
        .mockReturnValueOnce(sourceQuery([])); // follow-artist

      await listFeed(author.id, null, 20);

      const { sql, params } = dialect.sqlToQuery(capturing.where.mock.calls[0]![0]);
      const lower = sql.toLowerCase();
      expect(lower).toContain("profile_visibility");
      expect(lower).toContain("block");
      expect(params).toContain("accepted");
    });

    it("con `q` o `kind` de otro tipo, no consulta la fuente de seguir a un usuario", async () => {
      mocks.db.select.mockReturnValueOnce(followedQuery(["u2"])).mockReturnValueOnce(sourceQuery([]));

      await listFeed(author.id, null, 20, { kind: "comment", q: "algo" });

      // Solo seguidos + la única fuente pedida (comment): la fuente de
      // seguir a un usuario no tiene título que buscar, así que se saltea
      // directo con cualquier filtro de texto o de tipo.
      expect(mocks.db.select).toHaveBeenCalledTimes(2);
    });
  });

  describe("colección, wishlist y Caminos (expand-feed-coverage)", () => {
    // Orden de fuentes en `listFeed`: seguidos, escuchas, favoritos, listas,
    // ratings, comentarios, reseñas, seguir usuario, seguir artista, colección,
    // wishlist, Camino creado, Camino completado.
    function withSources(sources: Record<number, unknown>) {
      mocks.db.select.mockReturnValueOnce(followedQuery(["u2"]));
      for (let index = 0; index < 12; index++) {
        mocks.db.select.mockReturnValueOnce(sources[index] ?? sourceQuery([]));
      }
    }

    const albumRow = {
      releaseGroupId: "00000000-0000-4000-8000-0000000000b1",
      releaseTitle: "Wish You Were Here",
      releaseCover: "https://cover/wywh.jpg",
      creditedArtist: "Pink Floyd",
      creditedArtistId: "00000000-0000-4000-8000-000000000001",
      authorId: author.id,
      authorUsername: author.username,
      authorDisplayName: author.displayName,
    };

    it("expone un alta de colección con formato y álbum, sin nota", async () => {
      withSources({
        8: sourceQuery([{
          ...albumRow,
          id: "00000000-0000-4000-8000-0000000000c1",
          format: "vinyl",
          audience: "followers",
          createdAt: new Date("2026-03-01T00:00:00Z"),
        }]),
      });

      const result = await listFeed(author.id, null, 20);

      expect(result.entries).toEqual([
        {
          kind: "collection",
          id: "00000000-0000-4000-8000-0000000000c1",
          format: "vinyl",
          audience: "followers",
          createdAt: "2026-03-01T00:00:00.000Z",
          target: {
            type: "release-group",
            id: albumRow.releaseGroupId,
            title: "Wish You Were Here",
            artistName: "Pink Floyd",
            artistId: albumRow.creditedArtistId,
            coverThumbUrl: "https://cover/wywh.jpg",
          },
          author: { ...author, avatarUrl: null },
        },
      ]);
    });

    it("expone un alta de wishlist con formato nulo como 'cualquier formato'", async () => {
      withSources({
        9: sourceQuery([{
          ...albumRow,
          id: "00000000-0000-4000-8000-0000000000c2",
          format: null,
          audience: "public",
          createdAt: new Date("2026-03-02T00:00:00Z"),
        }]),
      });

      const result = await listFeed(author.id, null, 20);

      expect(result.entries[0]).toMatchObject({ kind: "wanted", format: null, audience: "public" });
    });

    it("colección y wishlist solo incluyen audiencias followers/public, con bloqueo y búsqueda", async () => {
      const collection = sourceQueryCapturing([]);
      const wanted = sourceQueryCapturing([]);
      withSources({ 8: collection, 9: wanted });

      await listFeed(author.id, null, 20, { q: "wish" });

      for (const capturing of [collection, wanted]) {
        const { sql, params } = dialect.sqlToQuery(capturing.where.mock.calls[0]![0]);
        expect(sql).toContain('"audience" in');
        expect(params).toEqual(expect.arrayContaining(["followers", "public", "%wish%"]));
        expect(params).not.toContain("private");
        expect(sql.toLowerCase()).toContain("user_block");
      }
    });

    it("Camino creado y completado: dos entradas del mismo Camino con su fecha", async () => {
      const caminoRow = {
        id: "00000000-0000-4000-8000-0000000000d1",
        title: "Krautrock esencial",
        audience: "followers",
        albumCount: 3,
        authorId: author.id,
        authorUsername: author.username,
        authorDisplayName: author.displayName,
      };
      withSources({
        10: sourceQuery([{ ...caminoRow, at: new Date("2026-03-01T00:00:00Z") }]),
        // La subconsulta de completado vuelve del driver como texto.
        11: sourceQuery([{ ...caminoRow, at: "2026-03-05 10:00:00+00" }]),
      });

      const result = await listFeed(author.id, null, 20);

      expect(result.entries.map((entry) => entry.kind === "camino" && [entry.event, entry.createdAt])).toEqual([
        ["completed", "2026-03-05T10:00:00.000Z"],
        ["created", "2026-03-01T00:00:00.000Z"],
      ]);
      expect(result.entries[0]).toMatchObject({
        camino: { id: caminoRow.id, title: "Krautrock esencial", albumCount: 3 },
      });
    });

    it("las fuentes de Camino exigen custom_journey visible, no archivado ni moderado", async () => {
      const created = sourceQueryCapturing([]);
      const completed = sourceQueryCapturing([]);
      withSources({ 10: created, 11: completed });

      await listFeed(author.id, null, 20);

      for (const capturing of [created, completed]) {
        const { sql, params } = dialect.sqlToQuery(capturing.where.mock.calls[0]![0]);
        expect(params).toEqual(expect.arrayContaining(["custom_journey", "visible", "followers", "public"]));
        expect(params).not.toContain("artist_journey");
        expect(sql).toContain('"journey_archived_at" is null');
        expect(sql.toLowerCase()).toContain("user_block");
      }
      // Solo el completado filtra por la fecha derivada.
      expect(dialect.sqlToQuery(completed.where.mock.calls[0]![0]).sql).toContain("bool_and");
      expect(dialect.sqlToQuery(created.where.mock.calls[0]![0]).sql).not.toContain("bool_and");
    });

    it("kind=camino solo consulta las dos fuentes de Camino", async () => {
      mocks.db.select
        .mockReturnValueOnce(followedQuery(["u2"]))
        .mockReturnValueOnce(sourceQuery([]))
        .mockReturnValueOnce(sourceQuery([]));

      await listFeed(author.id, null, 20, { kind: "camino" });

      expect(mocks.db.select).toHaveBeenCalledTimes(3);
    });

    it("una lista oculta por moderación no genera evento de lista", async () => {
      const lists = sourceQueryCapturing([]);
      withSources({ 2: lists });

      await listFeed(author.id, null, 20);

      const { params } = dialect.sqlToQuery(lists.where.mock.calls[0]![0]);
      expect(params).toEqual(expect.arrayContaining(["standard", "visible"]));
    });
  });

  describe("seguir a un artista (add-artist-follow-feed-entry)", () => {
    const followArtistRow = (over: Record<string, unknown> = {}) => ({
      id: "00000000-0000-4000-8000-000000000f10",
      createdAt: new Date("2026-05-02T00:00:00Z"),
      authorId: author.id,
      authorUsername: author.username,
      authorDisplayName: author.displayName,
      artistId: "00000000-0000-4000-8000-000000000f11",
      artistName: "Radiohead",
      ...over,
    });

    it("expone una entrada de seguir a un artista con autor y artista seguido", async () => {
      mocks.db.select
        .mockReturnValueOnce(followedQuery(["u2"]))
        .mockReturnValueOnce(sourceQuery([])) // escuchas
        .mockReturnValueOnce(sourceQuery([])) // favoritos
        .mockReturnValueOnce(sourceQuery([])) // listas
        .mockReturnValueOnce(sourceQuery([])) // ratings
        .mockReturnValueOnce(sourceQuery([])) // comentarios
        .mockReturnValueOnce(sourceQuery([])) // reseñas
        .mockReturnValueOnce(sourceQuery([])) // follows
        .mockReturnValueOnce(sourceQuery([followArtistRow()])); // follow-artist

      const result = await listFeed(author.id, null, 20);

      expect(result.entries).toHaveLength(1);
      expect(result.entries[0]).toMatchObject({
        kind: "follow-artist",
        author: { id: author.id, username: author.username },
        artist: { id: "00000000-0000-4000-8000-000000000f11", name: "Radiohead" },
      });
    });

    it("la condición solo excluye por bloqueo, sin regla de visibilidad de perfil", async () => {
      const capturing = sourceQueryCapturing([]);
      mocks.db.select
        .mockReturnValueOnce(followedQuery(["u2"]))
        .mockReturnValueOnce(sourceQuery([]))
        .mockReturnValueOnce(sourceQuery([]))
        .mockReturnValueOnce(sourceQuery([]))
        .mockReturnValueOnce(sourceQuery([]))
        .mockReturnValueOnce(sourceQuery([]))
        .mockReturnValueOnce(sourceQuery([]))
        .mockReturnValueOnce(sourceQuery([]))
        .mockReturnValueOnce(capturing);

      await listFeed(author.id, null, 20);

      const { sql } = dialect.sqlToQuery(capturing.where.mock.calls[0]![0]);
      const lower = sql.toLowerCase();
      expect(lower).toContain("block");
      expect(lower).not.toContain("profile_visibility");
    });

    it("con `q` o `kind` de otro tipo, no consulta la fuente de seguir a un artista", async () => {
      mocks.db.select.mockReturnValueOnce(followedQuery(["u2"])).mockReturnValueOnce(sourceQuery([]));

      await listFeed(author.id, null, 20, { kind: "comment", q: "algo" });

      // Solo seguidos + la única fuente pedida (comment): mismo criterio que
      // "follow", no tiene título que buscar.
      expect(mocks.db.select).toHaveBeenCalledTimes(2);
    });
  });

  describe("filtros de listFeed (add-feed-filters)", () => {
    it("rechaza un authorId que no pertenece a los seguidos, sin consultar ninguna fuente", async () => {
      mocks.db.select.mockReturnValueOnce(followedQuery(["u2"]));

      await expect(
        listFeed(author.id, null, 20, { authorId: "u9-no-seguido" }),
      ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });

      // Solo la consulta de seguidos: ninguna de las cinco fuentes se llegó a pedir.
      expect(mocks.db.select).toHaveBeenCalledTimes(1);
    });

    it("kind: solo consulta la fuente pedida, saltea las otras cuatro", async () => {
      mocks.db.select
        .mockReturnValueOnce(followedQuery(["u2"]))
        .mockReturnValueOnce(sourceQuery([{
          id: "00000000-0000-4000-8000-00000000000d",
          stars: "3.0",
          detailedScore: null,
          updatedAt: new Date("2026-01-08T00:00:00Z"),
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
        }]));
      // Las fuentes no registradas caen en el fallback vacío: la cuenta de
      // llamadas de abajo es la que verifica que no se consultaron.

      const result = await listFeed(author.id, null, 20, { kind: "rating" });

      expect(result.entries).toHaveLength(1);
      expect(result.entries[0]!.kind).toBe("rating");
      expect(mocks.db.select).toHaveBeenCalledTimes(3);
    });

    it("authorId: acota la condición de autor a ese único seguido", async () => {
      const followedHelper = followedQuery(["u2", "u3"]);
      const capturing = sourceQueryCapturing([]);
      mocks.db.select
        .mockReturnValueOnce(followedHelper)
        .mockReturnValueOnce(capturing);

      await listFeed(author.id, null, 20, { kind: "listen", authorId: "u3" });

      const { params } = dialect.sqlToQuery(capturing.where.mock.calls[0]![0]);
      expect(params).toContain("u3");
      expect(params).not.toContain("u2");
    });

    it("q: agrega ILIKE sobre las columnas de título de la fuente consultada, incluido el artista acreditado", async () => {
      const capturing = sourceQueryCapturing([]);
      mocks.db.select.mockReturnValueOnce(followedQuery(["u2"])).mockReturnValueOnce(capturing);

      await listFeed(author.id, null, 20, { kind: "comment", q: "  Radiohead  " });

      const { sql, params } = dialect.sqlToQuery(capturing.where.mock.calls[0]![0]);
      expect(sql.toLowerCase()).toContain("ilike");
      // el subquery de artista acreditado (para álbumes/canciones) usa la tabla credit —
      // sin esto, buscar "Fleetwood Mac" no encontraría sus canciones, solo entradas
      // cuyo objetivo es la artista misma.
      expect(sql.toLowerCase()).toContain("credit");
      // recortado y con comodines: 3 columnas de título + el artista acreditado
      expect(params.filter((p) => p === "%Radiohead%")).toHaveLength(4);
    });

    it("q no agrega condición cuando está vacío o solo tiene espacios", async () => {
      const capturing = sourceQueryCapturing([]);
      mocks.db.select.mockReturnValueOnce(followedQuery(["u2"])).mockReturnValueOnce(capturing);

      await listFeed(author.id, null, 20, { kind: "comment", q: "   " });

      const { sql } = dialect.sqlToQuery(capturing.where.mock.calls[0]![0]);
      expect(sql.toLowerCase()).not.toContain("ilike");
    });

    it("q sobre la fuente de listas filtra por el título de la lista, no por artist/release/recording", async () => {
      const capturing = sourceQueryCapturing([]);
      mocks.db.select.mockReturnValueOnce(followedQuery(["u2"])).mockReturnValueOnce(capturing);

      await listFeed(author.id, null, 20, { kind: "list", q: "favoritos" });

      const { sql, params } = dialect.sqlToQuery(capturing.where.mock.calls[0]![0]);
      expect(sql.toLowerCase()).toContain("ilike");
      expect(sql).toContain("title");
      expect(params).toContain("%favoritos%");
    });

    it("combina kind, authorId y q a la vez", async () => {
      const capturing = sourceQueryCapturing([]);
      mocks.db.select.mockReturnValueOnce(followedQuery(["u2", "u3"])).mockReturnValueOnce(capturing);

      await listFeed(author.id, null, 20, { kind: "favorite", authorId: "u2", q: "currents" });

      const { sql, params } = dialect.sqlToQuery(capturing.where.mock.calls[0]![0]);
      expect(sql.toLowerCase()).toContain("ilike");
      expect(params).toContain("u2");
      expect(params).not.toContain("u3");
      expect(params).toContain("%currents%");
      // Solo se llamó `db.select` para seguidos + la única fuente pedida.
      expect(mocks.db.select).toHaveBeenCalledTimes(2);
    });

    it("filtros sin resultados devuelven lista vacía con paginación válida", async () => {
      mocks.db.select.mockReturnValueOnce(followedQuery(["u2"])).mockReturnValueOnce(sourceQuery([]));

      const result = await listFeed(author.id, null, 20, { kind: "rating", q: "nada-coincide" });

      expect(result.entries).toEqual([]);
      expect(result.hasNext).toBe(false);
      expect(result.nextCursor).toBeNull();
    });
  });
});