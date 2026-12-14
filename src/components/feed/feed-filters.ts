import { FEED_KINDS } from "@/lib/api/rules/feed";
import type { AuthorSummary } from "@/lib/api/schemas/diary";
import type { FeedKind } from "@/lib/api/schemas/feed";
import { enumParam, singleParam, type RawSearchParams } from "@/lib/search-params";

// Filtros de `/me/feed`. `""` es "sin filtrar". `author` es el nombre de usuario, que es lo que viaja en la URL; `q` es el
// valor tal cual se escribió (se recorta al enviarlo al servidor).
export interface FeedFiltersState {
  kind: FeedKind | "";
  author: string;
  q: string;
}

/**
 * Filtros de la URL (refine-feed-page-phase1, D2): un `kind` fuera del enum o un `author` que no es un seguido aceptado se
 * ignoran — es un enlace viejo o editado a mano, no una petición inválida.
 */
export function parseFeedFilters(params: RawSearchParams, authors: AuthorSummary[]): FeedFiltersState {
  const author = singleParam(params.author);
  return {
    kind: enumParam(params.kind, FEED_KINDS) ?? "",
    author: authors.some((candidate) => candidate.username === author) ? author! : "",
    q: singleParam(params.q)?.trim() ?? "",
  };
}
