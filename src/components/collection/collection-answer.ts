import type { CollectionCounts } from "@/lib/api/schemas/collection";
import { COLLECTION_FORMATS, type CollectionFormat } from "@/services/collection/vocabulary";

/** Respuesta a "¿ya lo tengo?" (openspec: redesign-collection-vitrina-phase2, D2). */
export type CollectionAnswer =
  /** Lo que se sabe con certeza. `wantedMore`: hay más búsquedas que las contadas. */
  | { kind: "known"; copies: number; formats: CollectionFormat[]; wanted: number; wantedMore: boolean }
  /** Con un filtro de edición: solo se cuentan las copias que lo cumplen. */
  | { kind: "filtered"; copies: number; formats: CollectionFormat[] };

interface AnswerInput {
  /** Texto del buscador. */
  q: string;
  /** Filtro de edición activo: `counts` deja fuera las copias sin ese atributo. */
  editionFiltered: boolean;
  /** Las dos consultas respondieron a este mismo texto, sin error ni recarga en curso. */
  settled: boolean;
  /** Copias que coinciden por formato (ignora el filtro de formato). */
  counts: CollectionCounts;
  /** Búsquedas de la primera página y si quedan más. */
  wanted: number;
  wantedMore: boolean;
}

/** `null` cuando no hay nada que afirmar: sin texto o sin datos de ese texto. */
export function collectionAnswer(input: AnswerInput): CollectionAnswer | null {
  if (!input.q.trim() || !input.settled) return null;
  const formats = COLLECTION_FORMATS.filter((format) => input.counts[format] > 0);
  const copies = formats.reduce((sum, format) => sum + input.counts[format], 0);
  if (input.editionFiltered) return { kind: "filtered", copies, formats };
  return { kind: "known", copies, formats, wanted: input.wanted, wantedMore: input.wantedMore };
}
