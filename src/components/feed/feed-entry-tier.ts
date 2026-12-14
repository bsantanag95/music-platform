import type { FeedEntry } from "@/lib/api/schemas/feed";

/**
 * Tier de intención de una entrada del feed (openspec: rework-feed-tiers,
 * reemplaza el criterio binario "con texto / sola presencia"):
 *
 *   1 Expresivo         — comentario · escucha con nota · reseña · evento de lista
 *                         · evento de Camino (openspec: expand-feed-coverage)
 *                         · torneo en vivo o liga (openspec: add-games-to-activity)
 *   2 Señal de opinión  — rating de ÁLBUM · favorito de ÁLBUM
 *   3 Presencia cotidiana — rating de canción · favorito de canción/artista · escucha sin nota
 *                         · alta en la colección física · alta en la wishlist
 *                         (openspec: expand-feed-coverage, D4: el objetivo es
 *                         un álbum, así que llevan celda de carátula)
 *   4 Ambiente          — seguir usuario (openspec: add-feed-kind-differentiation)
 *                         y seguir artista (openspec: add-artist-follow-feed-entry)
 *
 * El tier depende del tipo Y del objetivo: el mismo rating pesa distinto sobre
 * un álbum que sobre una canción.
 */
export function feedEntryTier(entry: FeedEntry): 1 | 2 | 3 | 4 {
  switch (entry.kind) {
    case "comment":
    case "review":
    case "list":
    case "camino":
    case "game":
      return 1;
    case "listen":
      return hasNote(entry) ? 1 : 3;
    case "rating":
      return entry.target.type === "release-group" ? 2 : 3;
    case "favorite":
      return entry.targetType === "release-group" ? 2 : 3;
    case "collection":
    case "wanted":
      return 3;
    case "follow":
    case "follow-artist":
      return 4;
  }
}

function hasNote(entry: Extract<FeedEntry, { kind: "listen" }>): boolean {
  return entry.body != null && entry.body.trim() !== "";
}

/**
 * ¿La entrada se renderiza como cita (borde izquierdo, texto indentado)?
 * Las tres formas expresivas con prosa: comentario, escucha con nota, reseña.
 * Un evento de lista es tier 1 pero fila de título, no cita.
 */
export function isFeedEntryQuote(entry: FeedEntry): boolean {
  if (entry.kind === "comment" || entry.kind === "review") return true;
  if (entry.kind === "listen") return hasNote(entry);
  return false;
}
