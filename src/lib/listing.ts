// Listados públicos paginados con `?page=` y filtrados con `?type=` (openspec: split-play-hub-phase1, design D4): las vistas de Torneos y
// la pestaña de tier lists. Un valor inválido es el predeterminado, y una página más allá de la última muestra la última.

import { DUEL_ENTITY_TYPES, type DuelEntityType } from "@/lib/duels";

/** Elementos por página de cada vista completa. */
export const LISTING_PAGE_SIZE = 24;

/** Ventana y filtro de una consulta de listado. */
export interface ListingQuery {
  offset?: number;
  entityType?: DuelEntityType;
}

type Param = string | string[] | undefined;

/** Página pedida: un entero ≥ 1; cualquier otra cosa es la primera. */
export function parseListingPage(value: Param): number {
  const page = typeof value === "string" && /^\d{1,6}$/.test(value) ? Number(value) : 1;
  return Math.max(1, page);
}

/** Valor permitido o `undefined`. */
export function parseListingChoice<T extends string>(value: Param, allowed: readonly T[]): T | undefined {
  return allowed.find((option) => option === value);
}

export function parseListingType(value: Param): DuelEntityType | undefined {
  return parseListingChoice(value, DUEL_ENTITY_TYPES);
}

export interface ListingPage {
  page: number;
  pages: number;
  offset: number;
}

/** La página que se muestra de verdad, con su desplazamiento. */
export function resolveListingPage(requested: number, total: number, pageSize = LISTING_PAGE_SIZE): ListingPage {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(Math.max(1, requested), pages);
  return { page, pages, offset: (page - 1) * pageSize };
}

/** Dirección de un listado: solo los parámetros con valor, y sin `page` en la primera. */
export function listingHref(base: string, params: Record<string, string | undefined>, page = 1): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value) query.set(key, value);
  if (page > 1) query.set("page", String(page));
  const text = query.toString();
  return text ? `${base}?${text}` : base;
}
