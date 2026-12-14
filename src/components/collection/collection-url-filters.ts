import { enumParam, singleParam, type RawSearchParams } from "@/lib/search-params";
import { COLLECTION_GROUPINGS, COLLECTION_SORTS, type CollectionFilters } from "@/services/collection/types";
import { COLLECTION_FORMATS, EDITION_ATTRIBUTES } from "@/services/collection/vocabulary";

/**
 * Filtros de una página de colección (propia o de un perfil) leídos de la URL; los escribe `CollectionShelf`. Un valor
 * inválido se ignora. La API valida aparte y responde con error (`parseCollectionFilters`).
 */
export function readCollectionUrlFilters(params: RawSearchParams): CollectionFilters {
  return {
    q: singleParam(params.q)?.trim().slice(0, 100) || undefined,
    format: enumParam(params.format, COLLECTION_FORMATS),
    attribute: enumParam(params.attribute, EDITION_ATTRIBUTES),
    sort: enumParam(params.sort, COLLECTION_SORTS),
    group: enumParam(params.group, COLLECTION_GROUPINGS),
  };
}
