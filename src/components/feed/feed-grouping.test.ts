import { describe, it, expect } from "vitest";
import { groupFeedRuns, type FeedEntryGroup, type FeedOpinionRow, type FeedRotationPeak } from "./feed-grouping";
import type { FeedEntry } from "@/lib/api/schemas/feed";

const ana = { id: "ana", username: "ana", displayName: "Ana" };
const beto = { id: "beto", username: "beto", displayName: "Beto" };

let seq = 0;
const iso = () => `2026-08-${String(30 - (seq % 28)).padStart(2, "0")}T00:00:00Z`;

// Para los tests de pico de rotación: `now` fijo y fechas controladas dentro
// o fuera de la ventana de 7 días.
const NOW = new Date("2026-09-10T00:00:00Z");
const dayBefore = (n: number) =>
  new Date(NOW.getTime() - n * 24 * 60 * 60 * 1000).toISOString();

function targetListen(
  target: Extract<FeedEntry, { kind: "listen" }>["target"],
  createdAt: string,
  author = ana,
): FeedEntry {
  seq += 1;
  return {
    kind: "listen",
    id: `l${seq}`,
    listenContext: "relisten",
    body: null,
    reaction: null,
    audience: "public",
    createdAt,
    target,
    author,
  };
}
const song = (id: string): Extract<FeedEntry, { kind: "listen" }>["target"] => ({
  type: "recording",
  id,
  title: `Tema ${id}`,
  subtitle: null,
  artistName: "Artista",
  coverThumbUrl: null,
});
const album = (id: string): Extract<FeedEntry, { kind: "listen" }>["target"] => ({
  type: "release-group",
  id,
  title: `Disco ${id}`,
  subtitle: null,
  artistName: "Artista",
  coverThumbUrl: null,
});
const artistTarget = (id: string): Extract<FeedEntry, { kind: "listen" }>["target"] => ({
  type: "artist",
  id,
  title: `Artista ${id}`,
  subtitle: null,
  artistName: null,
  coverThumbUrl: null,
});

function listen(author = ana, overrides: Partial<Extract<FeedEntry, { kind: "listen" }>> = {}): FeedEntry {
  seq += 1;
  return {
    kind: "listen", id: `l${seq}`, listenContext: "first_listen", body: null, reaction: null,
    audience: "public", createdAt: iso(),
    target: { type: "recording", id: `rec${seq}`, title: `Tema ${seq}`, subtitle: null, artistName: null, coverThumbUrl: null },
    author, ...overrides,
  };
}
function favoriteAlbum(author = ana): FeedEntry {
  seq += 1;
  return {
    kind: "favorite", id: `f${seq}`, targetType: "release-group", audience: "public", createdAt: iso(),
    target: { id: `rg${seq}`, title: `Disco ${seq}`, artistName: null, coverThumbUrl: null }, author,
  };
}
function favoriteSong(author = ana): FeedEntry {
  seq += 1;
  return {
    kind: "favorite", id: `fs${seq}`, targetType: "recording", audience: "public", createdAt: iso(),
    target: { id: `rec${seq}`, title: `Tema ${seq}`, artistName: null, coverThumbUrl: null }, author,
  };
}
function ratingAlbum(author = ana): FeedEntry {
  seq += 1;
  return {
    kind: "rating", id: `ra${seq}`, stars: "4.0", detailedScore: null, createdAt: iso(),
    target: { type: "release-group", id: `rg${seq}`, title: `Disco ${seq}`, artistName: null, coverThumbUrl: null }, author,
  };
}
function ratingSong(author = ana): FeedEntry {
  seq += 1;
  return {
    kind: "rating", id: `rs${seq}`, stars: "4.0", detailedScore: null, createdAt: iso(),
    target: { type: "recording", id: `rec${seq}`, title: `Tema ${seq}`, artistName: null, coverThumbUrl: null }, author,
  };
}
function albumSongListen(albumId: string, songId: string, author = ana): FeedEntry {
  seq += 1;
  return {
    kind: "listen", id: `als${seq}`, listenContext: "first_listen", body: null, reaction: null,
    audience: "public", createdAt: iso(),
    target: {
      type: "recording", id: songId, title: `Tema ${songId}`, subtitle: null,
      artistName: "Artista del álbum", albumId, albumTitle: "Álbum de prueba", coverThumbUrl: null,
    },
    author,
  };
}
function albumSongRating(albumId: string, songId: string, author = ana): FeedEntry {
  seq += 1;
  return {
    kind: "rating", id: `ars${seq}`, stars: "4.0", detailedScore: null, createdAt: iso(),
    target: {
      type: "recording", id: songId, title: `Tema ${songId}`,
      artistName: "Artista del álbum", albumId, albumTitle: "Álbum de prueba", coverThumbUrl: null,
    },
    author,
  };
}
function albumSongFavorite(albumId: string, songId: string, author = ana): FeedEntry {
  seq += 1;
  return {
    kind: "favorite", id: `afv${seq}`, targetType: "recording", audience: "public", createdAt: iso(),
    target: {
      id: songId, title: `Tema ${songId}`,
      artistName: "Artista del álbum", albumId, albumTitle: "Álbum de prueba", coverThumbUrl: null,
    },
    author,
  };
}
function comment(author = ana): FeedEntry {
  seq += 1;
  return {
    kind: "comment", id: `c${seq}`, body: "Algo escrito", language: null, createdAt: iso(),
    target: { type: "release-group", id: `rg${seq}`, title: `Disco ${seq}`, artistName: null, coverThumbUrl: null }, author,
  };
}
function review(author = ana): FeedEntry {
  seq += 1;
  return {
    kind: "review", id: `rv${seq}`, title: null, body: "Reseña", language: null, createdAt: iso(),
    target: { type: "release-group", id: `rg${seq}`, title: `Disco ${seq}`, artistName: null, coverThumbUrl: null }, author,
  };
}
function follow(author = ana): FeedEntry {
  seq += 1;
  return {
    kind: "follow", id: `fo${seq}`, createdAt: iso(), author,
    followedUser: { id: `u${seq}`, username: `user${seq}`, displayName: `User ${seq}` },
  };
}
function followArtist(author = ana): FeedEntry {
  seq += 1;
  return {
    kind: "follow-artist", id: `fa${seq}`, createdAt: iso(), author,
    artist: { id: `art${seq}`, name: `Artista ${seq}` },
  };
}

describe("groupFeedRuns", () => {
  it("pliega 3+ escuchas consecutivas del mismo autor (tier 3)", () => {
    const rows = groupFeedRuns([listen(), listen(), listen()]);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.kind).toBe("group");
    expect((rows[0] as FeedEntryGroup).groupedKind).toBe("listen");
    expect((rows[0] as FeedEntryGroup).tier).toBe(3);
  });

  it("no pliega solo 2", () => {
    expect(groupFeedRuns([listen(), listen()]).map((r) => r.kind)).toEqual(["listen", "listen"]);
  });

  it("pliega 3+ favoritos de álbum como grupo tier 2", () => {
    const rows = groupFeedRuns([favoriteAlbum(), favoriteAlbum(), favoriteAlbum()]);
    expect(rows[0]!.kind).toBe("group");
    expect((rows[0] as FeedEntryGroup).tier).toBe(2);
  });

  it("valoraciones de álbum y de canción seguidas forman una sola corrida (group-mixed-feed-runs)", () => {
    const rows = groupFeedRuns([ratingAlbum(), ratingAlbum(), ratingSong(), ratingSong(), ratingSong()]);
    expect(rows.map((r) => r.kind)).toEqual(["group"]);
    // Con un álbum dentro, el grupo toma el tier más alto: señal de opinión.
    expect((rows[0] as FeedEntryGroup).tier).toBe(2);
    expect((rows[0] as FeedEntryGroup).entries).toHaveLength(5);
  });

  it("canción, canción y álbum valorados seguidos se pliegan en una fila", () => {
    const rows = groupFeedRuns([ratingSong(), ratingSong(), ratingAlbum()]);
    expect(rows.map((r) => r.kind)).toEqual(["group"]);
    expect((rows[0] as FeedEntryGroup).groupedKind).toBe("rating");
  });

  it("una escucha entre medio sigue cortando la corrida mixta de valoraciones", () => {
    const rows = groupFeedRuns([ratingSong(), ratingSong(), ratingSong(), listen(), ratingAlbum(), ratingAlbum()]);
    expect(rows.map((r) => r.kind)).toEqual(["group", "listen", "rating", "rating"]);
    expect((rows[0] as FeedEntryGroup).tier).toBe(3);
  });

  it("favoritos de álbum y de canción seguidos se pliegan juntos", () => {
    const rows = groupFeedRuns([favoriteAlbum(), favoriteSong(), favoriteSong()]);
    expect(rows.map((r) => r.kind)).toEqual(["group"]);
    expect((rows[0] as FeedEntryGroup).groupedKind).toBe("favorite");
  });

  it("valoraciones y favoritos no se mezclan entre sí", () => {
    const rows = groupFeedRuns([ratingAlbum(), favoriteSong(), ratingSong()]);
    expect(rows.map((r) => r.kind)).toEqual(["rating", "favorite", "rating"]);
  });

  it("un comentario en el medio corta la corrida", () => {
    const rows = groupFeedRuns([listen(), listen(), comment(), listen(), listen()]);
    expect(rows.map((r) => r.kind)).toEqual(["listen", "listen", "comment", "listen", "listen"]);
  });

  it("una reseña en el medio corta la corrida", () => {
    const rows = groupFeedRuns([favoriteAlbum(), favoriteAlbum(), review(), favoriteAlbum(), favoriteAlbum()]);
    expect(rows.map((r) => r.kind)).toEqual(["favorite", "favorite", "review", "favorite", "favorite"]);
  });

  it("una escucha con nota corta la corrida y nunca se colapsa", () => {
    const rows = groupFeedRuns([
      listen(), listen(), listen(ana, { body: "Me voló" }), listen(), listen(), listen(),
    ]);
    expect(rows.map((r) => r.kind)).toEqual(["listen", "listen", "listen", "group"]);
  });

  it("no mezcla escuchas y favoritos en un mismo grupo", () => {
    const rows = groupFeedRuns([listen(), listen(), favoriteAlbum(), favoriteAlbum(), favoriteAlbum()]);
    expect(rows.map((r) => r.kind)).toEqual(["listen", "listen", "group"]);
    expect((rows[2] as FeedEntryGroup).groupedKind).toBe("favorite");
  });

  it("no agrupa entre autores distintos", () => {
    const rows = groupFeedRuns([listen(ana), listen(ana), listen(beto), listen(beto)]);
    expect(rows.map((r) => r.kind)).toEqual(["listen", "listen", "listen", "listen"]);
  });

  it("pliega 3+ 'seguir a un usuario' consecutivos del mismo autor como grupo tier 4 (add-feed-kind-differentiation)", () => {
    const rows = groupFeedRuns([follow(), follow(), follow()]);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.kind).toBe("group");
    expect((rows[0] as FeedEntryGroup).groupedKind).toBe("follow");
    expect((rows[0] as FeedEntryGroup).tier).toBe(4);
  });

  it("no pliega solo 2 'seguir a un usuario'", () => {
    expect(groupFeedRuns([follow(), follow()]).map((r) => r.kind)).toEqual(["follow", "follow"]);
  });

  it("no mezcla 'seguir a un usuario' con escuchas en un mismo grupo", () => {
    const rows = groupFeedRuns([follow(), follow(), listen(), listen(), listen()]);
    expect(rows.map((r) => r.kind)).toEqual(["follow", "follow", "group"]);
    expect((rows[2] as FeedEntryGroup).groupedKind).toBe("listen");
  });

  it("pliega 3+ 'seguir a un artista' consecutivos del mismo autor como grupo tier 4 (add-artist-follow-feed-entry)", () => {
    const rows = groupFeedRuns([followArtist(), followArtist(), followArtist()]);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.kind).toBe("group");
    expect((rows[0] as FeedEntryGroup).groupedKind).toBe("follow-artist");
    expect((rows[0] as FeedEntryGroup).tier).toBe(4);
  });

  it("no pliega solo 2 'seguir a un artista'", () => {
    expect(groupFeedRuns([followArtist(), followArtist()]).map((r) => r.kind)).toEqual([
      "follow-artist",
      "follow-artist",
    ]);
  });

  it("no mezcla 'seguir a un usuario' y 'seguir a un artista' en una misma corrida", () => {
    const rows = groupFeedRuns([follow(), follow(), follow(), followArtist(), followArtist(), followArtist()]);
    expect(rows.map((r) => r.kind)).toEqual(["group", "group"]);
    expect((rows[0] as FeedEntryGroup).groupedKind).toBe("follow");
    expect((rows[1] as FeedEntryGroup).groupedKind).toBe("follow-artist");
  });

  it("la fecha del grupo es la de la entrada más reciente (la primera)", () => {
    const first = listen();
    const rows = groupFeedRuns([first, listen(), listen()]);
    expect((rows[0] as FeedEntryGroup).createdAt).toBe(first.createdAt);
  });

  describe("tramo de álbum: agrupación por tipo no contigua (add-feed-album-sweep)", () => {
    it("3 canciones valoradas del mismo álbum, seguidas, se agrupan (caso ya cubierto por la agrupación contigua)", () => {
      const rows = groupFeedRuns([
        albumSongRating("alb1", "s1"),
        albumSongRating("alb1", "s2"),
        albumSongRating("alb1", "s3"),
      ]);

      expect(rows).toHaveLength(1);
      expect(rows[0]!.kind).toBe("group");
      expect((rows[0] as FeedEntryGroup).groupedKind).toBe("rating");
      expect((rows[0] as FeedEntryGroup).entries).toHaveLength(3);
    });

    it("escucha + rating intercalados por canción se agrupan por tipo, cada uno por separado", () => {
      const rows = groupFeedRuns([
        albumSongListen("alb1", "s1"),
        albumSongRating("alb1", "s1"),
        albumSongListen("alb1", "s2"),
        albumSongRating("alb1", "s2"),
        albumSongListen("alb1", "s3"),
        albumSongRating("alb1", "s3"),
      ]);

      // dos grupos: 3 ratings + 3 escuchas, aunque nunca hubo dos seguidas del mismo kind
      const groups = rows.filter((r): r is FeedEntryGroup => r.kind === "group");
      expect(groups).toHaveLength(2);
      expect(groups.map((g) => g.groupedKind).sort()).toEqual(["listen", "rating"]);
      expect(groups.every((g) => g.entries.length === 3)).toBe(true);
    });

    it("solo 2 canciones valoradas no alcanza el umbral: se muestran sueltas", () => {
      const rows = groupFeedRuns([albumSongRating("alb1", "s1"), albumSongRating("alb1", "s2")]);

      expect(rows.every((r) => r.kind !== "group")).toBe(true);
      expect(rows).toHaveLength(2);
    });

    it("no mezcla canciones de álbumes distintos en un mismo grupo", () => {
      const rows = groupFeedRuns([
        albumSongRating("alb1", "s1"),
        albumSongRating("alb1", "s2"),
        albumSongRating("alb2", "s3"),
        albumSongRating("alb2", "s4"),
        albumSongRating("alb2", "s5"),
      ]);

      // el segundo álbum sí alcanza el umbral (3); el primero no (2 sueltas)
      const groups = rows.filter((r): r is FeedEntryGroup => r.kind === "group");
      expect(groups).toHaveLength(1);
      expect(groups[0]!.entries.map((e) => (e.kind === "rating" ? e.target.id : null))).toEqual(["s3", "s4", "s5"]);
      expect(rows.filter((r) => r.kind === "rating")).toHaveLength(2);
    });

    it("no mezcla entre autores distintos", () => {
      const rows = groupFeedRuns([
        albumSongRating("alb1", "s1", ana),
        albumSongRating("alb1", "s2", ana),
        albumSongRating("alb1", "s3", beto),
      ]);

      expect(rows.every((r) => r.kind !== "group")).toBe(true);
      expect(rows).toHaveLength(3);
    });

    it("un comentario entre medio corta el tramo", () => {
      const rows = groupFeedRuns([
        albumSongRating("alb1", "s1"),
        albumSongRating("alb1", "s2"),
        comment(),
        albumSongRating("alb1", "s3"),
      ]);

      expect(rows.every((r) => r.kind !== "group")).toBe(true);
      expect(rows.map((r) => r.kind)).toEqual(["rating", "rating", "comment", "rating"]);
    });

    it("una entrada sin álbum resuelto después del tramo queda afuera, sin romper el grupo ya formado", () => {
      const rows = groupFeedRuns([
        albumSongRating("alb1", "s1"),
        albumSongRating("alb1", "s2"),
        albumSongRating("alb1", "s3"),
        ratingSong(), // sin albumId — corta el tramo, se evalúa aparte
      ]);

      expect(rows[0]!.kind).toBe("group");
      expect((rows[0] as FeedEntryGroup).entries).toHaveLength(3);
      expect(rows[1]!.kind).toBe("rating");
    });

    it("3 canciones marcadas como favorito (sin rating) también se agrupan", () => {
      const rows = groupFeedRuns([
        albumSongFavorite("alb1", "s1"),
        albumSongFavorite("alb1", "s2"),
        albumSongFavorite("alb1", "s3"),
      ]);

      expect(rows).toHaveLength(1);
      expect(rows[0]!.kind).toBe("group");
      expect((rows[0] as FeedEntryGroup).groupedKind).toBe("favorite");
      expect((rows[0] as FeedEntryGroup).entries).toHaveLength(3);
    });

    it("un favorito de paso (agregado y quitado) no le quita a un grupo de ratings la chance de alcanzar el umbral", () => {
      const rows = groupFeedRuns([
        albumSongRating("alb1", "s1"),
        albumSongFavorite("alb1", "s2"), // favorito de paso, entre medio
        albumSongRating("alb1", "s2"),
        albumSongRating("alb1", "s3"),
      ]);

      const ratingGroup = rows.find((r): r is FeedEntryGroup => r.kind === "group" && r.groupedKind === "rating");
      expect(ratingGroup?.entries).toHaveLength(3);
      // el favorito de paso queda como su propia fila suelta, no rompe el grupo de ratings
      expect(rows.some((r) => r.kind === "favorite")).toBe(true);
    });

    it("favorito y rating no se fusionan: cada uno necesita sus propias 3 canciones", () => {
      const rows = groupFeedRuns([
        albumSongFavorite("alb1", "s1"),
        albumSongRating("alb1", "s1"),
        albumSongFavorite("alb1", "s2"),
        albumSongRating("alb1", "s2"),
      ]);

      // 2 favoritos y 2 ratings — ninguno de los dos buckets alcanza el umbral
      expect(rows.every((r) => r.kind !== "group")).toBe(true);
      expect(rows).toHaveLength(4);
    });
  });

  describe("pico de rotación (add-feed-rotation-peak)", () => {
    it("3 escuchas del mismo tema en la ventana se sintetizan como pico de canción", () => {
      const rows = groupFeedRuns(
        [
          targetListen(song("rec-x"), dayBefore(1)),
          targetListen(song("rec-x"), dayBefore(3)),
          targetListen(song("rec-x"), dayBefore(5)),
        ],
        NOW,
      );
      expect(rows).toHaveLength(1);
      expect(rows[0]!.kind).toBe("rotation-peak");
      const peak = rows[0] as FeedRotationPeak;
      expect(peak.target).toMatchObject({ type: "recording", id: "rec-x", title: "Tema rec-x" });
      expect(peak.count).toBe(3);
      expect(peak.createdAt).toBe(dayBefore(1)); // el más reciente de la corrida
    });

    it("2 escuchas del mismo álbum en la ventana forman pico, aunque no alcancen GROUP_MIN", () => {
      const rows = groupFeedRuns(
        [targetListen(album("rg-y"), dayBefore(2)), targetListen(album("rg-y"), dayBefore(6))],
        NOW,
      );
      expect(rows).toHaveLength(1);
      expect(rows[0]!.kind).toBe("rotation-peak");
      expect((rows[0] as FeedRotationPeak).count).toBe(2);
      expect((rows[0] as FeedRotationPeak).target.type).toBe("release-group");
    });

    it("2 escuchas del mismo tema no forman pico (umbral de canción es 3)", () => {
      const rows = groupFeedRuns(
        [targetListen(song("rec-x"), dayBefore(1)), targetListen(song("rec-x"), dayBefore(2))],
        NOW,
      );
      expect(rows.map((r) => r.kind)).toEqual(["listen", "listen"]);
    });

    it("corrida del mismo tema con solo 1 registro en la ventana cae al grupo genérico", () => {
      const rows = groupFeedRuns(
        [
          targetListen(song("rec-x"), dayBefore(2)),
          targetListen(song("rec-x"), dayBefore(20)),
          targetListen(song("rec-x"), dayBefore(25)),
        ],
        NOW,
      );
      expect(rows).toHaveLength(1);
      expect(rows[0]!.kind).toBe("group");
    });

    it("corrida de temas distintos sigue siendo grupo genérico, no pico", () => {
      const rows = groupFeedRuns(
        [
          targetListen(song("rec-a"), dayBefore(1)),
          targetListen(song("rec-b"), dayBefore(2)),
          targetListen(song("rec-c"), dayBefore(3)),
        ],
        NOW,
      );
      expect(rows).toHaveLength(1);
      expect(rows[0]!.kind).toBe("group");
    });

    it("corrida del mismo artista nunca produce pico", () => {
      const rows = groupFeedRuns(
        [
          targetListen(artistTarget("art-1"), dayBefore(1)),
          targetListen(artistTarget("art-1"), dayBefore(2)),
          targetListen(artistTarget("art-1"), dayBefore(3)),
        ],
        NOW,
      );
      expect(rows).toHaveLength(1);
      expect(rows[0]!.kind).toBe("group");
    });

    it("una entrada con texto entre medio corta el pico", () => {
      const rows = groupFeedRuns(
        [
          targetListen(song("rec-x"), dayBefore(1)),
          targetListen(song("rec-x"), dayBefore(2)),
          comment(),
          targetListen(song("rec-x"), dayBefore(3)),
        ],
        NOW,
      );
      expect(rows.map((r) => r.kind)).toEqual(["listen", "listen", "comment", "listen"]);
    });

    it("el rastro reciente (self) también sintetiza el pico", () => {
      // `groupFeedRuns` es agnóstico a la variante; la omisión del autor la
      // decide el render. Acá solo verificamos que el pico se forma igual.
      const rows = groupFeedRuns(
        [
          targetListen(song("rec-x"), dayBefore(1), beto),
          targetListen(song("rec-x"), dayBefore(2), beto),
          targetListen(song("rec-x"), dayBefore(4), beto),
        ],
        NOW,
      );
      expect(rows[0]!.kind).toBe("rotation-peak");
      expect((rows[0] as FeedRotationPeak).author.id).toBe("beto");
    });
  });

  describe("fusión de opinión (expand-feed-coverage)", () => {
    const disco = { type: "release-group" as const, id: "rg-op", title: "Disco", artistName: null, coverThumbUrl: null };
    const op = {
      rating: (author = ana, at = "2026-08-10T00:00:03Z"): FeedEntry => ({
        kind: "rating", id: "op-r", stars: "4.5", detailedScore: 86, createdAt: at, target: disco, author,
      }),
      review: (author = ana, at = "2026-08-10T00:00:02Z"): FeedEntry => ({
        kind: "review", id: "op-rv", title: "Título", body: "Cuerpo", language: null, createdAt: at, target: disco, author,
      }),
      comment: (id = "op-c", at = "2026-08-10T00:00:01Z"): FeedEntry => ({
        kind: "comment", id, body: "Comentario", language: null, createdAt: at, target: disco, author: ana,
      }),
    };

    it("valoración, reseña y comentario contiguos del mismo objetivo se fusionan en una fila", () => {
      const rows = groupFeedRuns([op.rating(), op.review(), op.comment()]);
      expect(rows).toHaveLength(1);
      const row = rows[0] as FeedOpinionRow;
      expect(row.kind).toBe("opinion");
      expect(row.rating?.id).toBe("op-r");
      expect(row.review?.id).toBe("op-rv");
      expect(row.comment?.id).toBe("op-c");
      expect(row.createdAt).toBe("2026-08-10T00:00:03Z");
    });

    it("una valoración y una reseña bastan para fusionar", () => {
      const rows = groupFeedRuns([op.review(), op.rating()]);
      expect(rows.map((r) => r.kind)).toEqual(["opinion"]);
    });

    it("objetivos distintos no se fusionan", () => {
      expect(groupFeedRuns([ratingAlbum(), comment()]).map((r) => r.kind)).toEqual(["rating", "comment"]);
    });

    it("otra persona entre medio impide la fusión", () => {
      const rows = groupFeedRuns([op.rating(), comment(beto), op.review()]);
      expect(rows.map((r) => r.kind)).toEqual(["rating", "comment", "review"]);
    });

    it("otro autor sobre el mismo objetivo no se fusiona", () => {
      expect(groupFeedRuns([op.rating(ana), op.review(beto)]).map((r) => r.kind)).toEqual(["rating", "review"]);
    });

    it("un segundo comentario queda como fila propia; el contiguo a la valoración se fusiona", () => {
      const rows = groupFeedRuns([op.comment("c-new", "2026-08-10T00:00:05Z"), op.comment("c-old", "2026-08-10T00:00:04Z"), op.rating()]);
      expect(rows.map((r) => r.kind)).toEqual(["comment", "opinion"]);
      expect((rows[1] as FeedOpinionRow).comment?.id).toBe("c-old");
    });

    it("la fila fusionada corta una corrida de valoraciones de canción", () => {
      const rows = groupFeedRuns([ratingSong(), ratingSong(), op.rating(), op.review(), ratingSong()]);
      expect(rows.map((r) => r.kind)).toEqual(["rating", "rating", "opinion", "rating"]);
    });
  });

  describe("colección y wishlist (expand-feed-coverage)", () => {
    function added(kind: "collection" | "wanted", author = ana): FeedEntry {
      seq += 1;
      const target = { type: "release-group" as const, id: `rg${seq}`, title: `Disco ${seq}`, artistName: null, coverThumbUrl: null };
      return kind === "collection"
        ? { kind, id: `co${seq}`, format: "vinyl", audience: "public", createdAt: iso(), target, author }
        : { kind, id: `w${seq}`, format: null, audience: "public", createdAt: iso(), target, author };
    }

    it("3 altas de colección seguidas se pliegan en una fila", () => {
      const rows = groupFeedRuns([added("collection"), added("collection"), added("collection")]);
      expect(rows).toHaveLength(1);
      expect((rows[0] as FeedEntryGroup).groupedKind).toBe("collection");
    });

    it("colección y wishlist no se mezclan en una misma corrida", () => {
      const rows = groupFeedRuns([added("collection"), added("collection"), added("wanted"), added("wanted")]);
      expect(rows.map((r) => r.kind)).toEqual(["collection", "collection", "wanted", "wanted"]);
    });
  });
});

describe("fila por persona, disco y día (redesign-feed-entries, D1)", () => {
  const disc = { type: "release-group" as const, id: "rg-day", title: "Short n' Sweet", artistName: "Sabrina Carpenter", coverThumbUrl: null };
  const at = (hour: number, day = 22) => `2026-09-${day}T${String(hour).padStart(2, "0")}:00:00Z`;
  const onDisc = {
    rating: (createdAt: string, author = ana): FeedEntry => ({ kind: "rating", id: `d-ra-${createdAt}`, stars: "4.5", detailedScore: null, createdAt, target: disc, author }),
    favorite: (createdAt: string, author = ana): FeedEntry => ({ kind: "favorite", id: `d-fa-${createdAt}`, targetType: "release-group", audience: "public", createdAt, target: { id: disc.id, title: disc.title, artistName: disc.artistName, coverThumbUrl: null }, author }),
    listen: (createdAt: string, author = ana): FeedEntry => ({ kind: "listen", id: `d-li-${createdAt}`, listenContext: "first_listen", body: null, reaction: null, audience: "public", createdAt, target: { ...disc, subtitle: null }, author }),
    review: (createdAt: string, author = ana): FeedEntry => ({ kind: "review", id: `d-rv-${createdAt}`, title: "Discazo", body: "Reseña", language: null, createdAt, target: disc, author }),
    comment: (createdAt: string, author = ana): FeedEntry => ({ kind: "comment", id: `d-co-${createdAt}`, body: "Un comentario", language: null, createdAt, target: disc, author }),
  };
  const opts = { albumDays: true, timeZone: "UTC" };

  it("funde lo que una persona hizo con el mismo disco el mismo día", () => {
    const rows = groupFeedRuns(
      [onDisc.rating(at(20)), onDisc.favorite(at(19)), onDisc.listen(at(18)), onDisc.review(at(17))],
      NOW,
      opts,
    );
    expect(rows).toHaveLength(1);
    const row = rows[0] as Extract<(typeof rows)[number], { kind: "album-day" }>;
    expect(row.kind).toBe("album-day");
    expect(row.createdAt).toBe(at(20));
    expect([row.rating, row.favorite, row.listen, row.review].every(Boolean)).toBe(true);
    expect(row.comment).toBeNull();
  });

  it("otro día es otra fila", () => {
    const rows = groupFeedRuns([onDisc.rating(at(10, 23)), onDisc.listen(at(10, 22))], NOW, opts);
    expect(rows.map((r) => r.kind)).toEqual(["rating", "listen"]);
  });

  it("otra persona o un tipo repetido cortan la fila", () => {
    const rows = groupFeedRuns(
      [onDisc.favorite(at(20)), onDisc.listen(at(19)), onDisc.listen(at(18)), onDisc.rating(at(17), beto)],
      NOW,
      opts,
    );
    expect(rows.map((r) => r.kind)).toEqual(["album-day", "listen", "rating"]);
  });

  it("solo valoración, reseña y comentario siguen siendo una fila de opinión", () => {
    const rows = groupFeedRuns([onDisc.rating(at(20)), onDisc.review(at(19)), onDisc.comment(at(18))], NOW, opts);
    expect(rows.map((r) => r.kind)).toEqual(["opinion"]);
  });

  it("sin la opción no hay filas por disco y día", () => {
    const rows = groupFeedRuns([onDisc.favorite(at(20)), onDisc.listen(at(19))], NOW);
    expect(rows.map((r) => r.kind)).toEqual(["favorite", "listen"]);
  });

  it("el día es el calendario de la zona horaria", () => {
    // 02:00 UTC del 23 y 22:00 UTC del 22 son el mismo día (22) en Santiago (UTC-3).
    const entries = [onDisc.favorite("2026-09-23T02:00:00Z"), onDisc.listen("2026-09-22T22:00:00Z")];
    expect(groupFeedRuns(entries, NOW, { albumDays: true, timeZone: "America/Santiago" })[0]!.kind).toBe("album-day");
    expect(groupFeedRuns(entries, NOW, { albumDays: true, timeZone: "UTC" }).map((r) => r.kind)).toEqual([
      "favorite",
      "listen",
    ]);
  });
});
