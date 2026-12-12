// Descubrir listas públicas de la comunidad (cambios rework-lists-section,
// add-community-lists-surface).
//
// Vidriera cronológica: listas de audiencia `public` de perfiles `public`,
// excluyendo cualquier bloqueo y —cuando hay lector con sesión— las propias.
// Sin recomendación algorítmica: orden estricto por fecha de creación
// descendente. Accesible con y sin sesión (la sección "Recientes" de `/lists`).

import { and, count, desc, eq, ilike, inArray, isNull, ne, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { appUser, listSave, userBlock, userList, userListItem } from "@/db/schema";
import { ApiError } from "@/lib/api/errors";
import { enrichLists, type ListSubject } from "./lists";
import { saveCountsFor, savedStateFor } from "./saved-lists";
import {
  LIST_ENTITY_TYPES,
  PUBLIC_LIST_SORTS,
  type ListEntityType,
  type ListTheme,
  type PublicListSort,
} from "./types";
import { activeUserCondition } from "@/services/auth/account-status";
import { notGeneratedCollectionCondition } from "@/services/discovery/collections/conditions";
import { generatedRefsFor } from "@/services/discovery/collections/generated";
import type { GeneratedRef } from "@/services/discovery/collections/titles";

/** Filtros opcionales del listado público (cambio rework-public-lists-surface). */
export interface DiscoverListFilters {
  /** Búsqueda por texto sobre título y descripción. */
  q?: string;
  entityType?: ListEntityType;
  /** `recent` (default) o `popular` (conteo agregado de guardados). */
  sort?: PublicListSort;
  /** Solo listas con este tema (openspec: add-list-themes-phase1). Sin tema = sin filtro. */
  theme?: ListTheme;
}

export interface DiscoverListSummary {
  id: string;
  entityType: ListEntityType;
  title: string;
  description: string | null;
  createdAt: string;
  updatedAt: string;
  itemCount: number;
  coverThumbs: string[];
  owner: { id: string; username: string; displayName: string | null };
  /** Tema y "sobre" de la lista (openspec: add-list-themes-phase1). */
  theme: ListTheme | null;
  subject: ListSubject | null;
  isOfficial: boolean;
  saved: boolean;
  following: boolean;
  /** El lector es el dueño de esta lista (ver `DiscoverListSummarySchema`). */
  isOwn: boolean;
  // Plantilla y período si la lista es una colección generada (redesign-lists-page, D2): con ellos la tarjeta enlaza
  // directo a la ruta de colecciones y muestra el título del idioma, como ya hacen las listas guardadas.
  generated: GeneratedRef | null;
  /** Primeros nombres de la lista. Solo lo puebla "Destacadas" (portada de una destacada única). */
  previewNames?: string[];
  /** Conteo agregado de guardados. Solo lo puebla "Populares". */
  saveCount?: number;
}

/** Columnas comunes de una fila de lista pública con su dueño. */
export const PUBLIC_LIST_COLUMNS = {
  id: userList.id,
  entityType: userList.entityType,
  title: userList.title,
  description: userList.description,
  createdAt: userList.createdAt,
  updatedAt: userList.updatedAt,
  ownerId: appUser.id,
  ownerUsername: appUser.username,
  ownerDisplayName: appUser.displayName,
  isOfficial: userList.isOfficial,
} as const;

export interface PublicListRow {
  id: string;
  entityType: string;
  title: string;
  description: string | null;
  createdAt: Date;
  updatedAt: Date;
  ownerId: string;
  ownerUsername: string;
  ownerDisplayName: string | null;
  isOfficial: boolean;
}

/**
 * Sin bloqueo en ninguna dirección entre `readerId` y el dueño de la lista.
 * Con `readerId` nulo (lector anónimo) no aplica ningún bloqueo.
 */
export function notBlockedByReader(readerId: string | null): SQL | undefined {
  if (!readerId) return undefined;
  return sql`not exists (
    select 1 from ${userBlock}
    where (${userBlock.blockerId} = ${readerId} and ${userBlock.blockedId} = ${userList.ownerId})
       or (${userBlock.blockerId} = ${userList.ownerId} and ${userBlock.blockedId} = ${readerId})
  )`;
}

/**
 * Enriquece filas de listas públicas con conteo de ítems, carátulas, estado de
 * guardado del lector (vacío para anónimo) y, opcionalmente, conteo agregado de
 * guardados.
 */
export async function enrichPublicLists(
  rows: PublicListRow[],
  readerId: string | null,
  options: { withSaveCount?: boolean } = {},
): Promise<DiscoverListSummary[]> {
  const ids = rows.map((row) => row.id);
  const [enrichment, savedState, saveCounts, generated] = await Promise.all([
    enrichLists(ids),
    readerId
      ? savedStateFor(readerId, ids)
      : Promise.resolve(new Map<string, { saved: boolean; following: boolean }>()),
    options.withSaveCount
      ? saveCountsFor(ids)
      : Promise.resolve(new Map<string, number>()),
    generatedRefsFor(ids),
  ]);

  return rows.map((row): DiscoverListSummary => {
    const enriched = enrichment.get(row.id);
    const state = savedState.get(row.id);
    return {
      id: row.id,
      entityType: row.entityType as ListEntityType,
      title: row.title,
      description: row.description,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
      itemCount: enriched?.itemCount ?? 0,
      coverThumbs: enriched?.coverThumbs ?? [],
      theme: enriched?.theme ?? null,
      subject: enriched?.subject ?? null,
      owner: {
        id: row.ownerId,
        username: row.ownerUsername,
        displayName: row.ownerDisplayName,
      },
      isOfficial: row.isOfficial,
      saved: state?.saved ?? false,
      following: state?.following ?? false,
      isOwn: readerId !== null && readerId === row.ownerId,
      generated: generated.get(row.id) ?? null,
      ...(options.withSaveCount ? { saveCount: saveCounts.get(row.id) ?? 0 } : {}),
    };
  });
}

export function assertPagination(page: number, pageSize: number): void {
  if (page < 1 || pageSize < 1 || pageSize > 50) {
    throw new ApiError("VALIDATION_ERROR", 400, "La paginación no es válida");
  }
}

function normalizeDiscoverFilters(filters?: DiscoverListFilters): {
  q: string | undefined;
  entityType: ListEntityType | undefined;
  theme: ListTheme | undefined;
  sort: PublicListSort;
} {
  const q = filters?.q?.trim();
  if (filters?.entityType && !LIST_ENTITY_TYPES.includes(filters.entityType)) {
    throw new ApiError("VALIDATION_ERROR", 400, "El tipo de contenido no es válido");
  }
  const sort = filters?.sort ?? "recent";
  if (!PUBLIC_LIST_SORTS.includes(sort)) {
    throw new ApiError("VALIDATION_ERROR", 400, "El orden no es válido");
  }
  return { q: q ? q : undefined, entityType: filters?.entityType, theme: filters?.theme, sort };
}

/**
 * Listas públicas de otros usuarios. Por defecto en orden cronológico
 * descendente; con `filters` se acota por texto/tipo y se puede ordenar por
 * guardados (`sort=popular`, listas sin guardados al final). `readerId` nulo =
 * lector anónimo: sin exclusión de listas propias y sin estado de guardado.
 */
export async function listDiscoverLists(
  readerId: string | null,
  page = 1,
  pageSize = 20,
  filters?: DiscoverListFilters,
) {
  assertPagination(page, pageSize);
  const { q, entityType, theme, sort } = normalizeDiscoverFilters(filters);

  const conditions: (SQL | undefined)[] = [
    eq(userList.audience, "public"),
    eq(userList.kind, "standard"),
    eq(userList.moderationStatus, "visible"),
    eq(appUser.profileVisibility, "public"),
    activeUserCondition(),
    // Listas retiradas por un administrador no reaparecen en el descubrimiento
    // público mientras permanezcan retiradas (spec official-editorial-content).
    isNull(userList.officialWithdrawnAt),
    readerId ? ne(userList.ownerId, readerId) : undefined,
    notBlockedByReader(readerId),
    // Una lista vacía no se descubre (Recientes, búsqueda y orden de `/lists`, pestaña Descubrir): aparece con
    // su primer ítem. Sigue visible en el perfil de su dueño y por enlace. En SQL, para no acortar páginas.
    sql`exists (select 1 from ${userListItem} where ${userListItem.listId} = ${userList.id})`,
  ];
  // Sin texto de búsqueda, sin las colecciones generadas por plantilla de `@exploracion` (openspec: polish-community-lists,
  // redesign-lists-page D3): son contenido de la plataforma, se recorren en Explorar, y llenaban "Lo último que publicó
  // la comunidad". Una búsqueda por texto sí las encuentra; un cambio de orden o de tipo, no: es una manera de recorrer
  // las listas de la comunidad, no de buscar en el catálogo de la plataforma.
  if (!filters?.q?.trim()) conditions.push(notGeneratedCollectionCondition());
  if (entityType) conditions.push(eq(userList.entityType, entityType));
  if (theme) conditions.push(eq(userList.theme, theme));
  if (q) {
    conditions.push(
      or(ilike(userList.title, `%${q}%`), ilike(userList.description, `%${q}%`)),
    );
  }

  // Orden por guardados: TODO parte de la misma visibilidad, con las listas sin
  // guardados al final (LEFT JOIN + conteo 0), a diferencia de la sección
  // "Populares" que exige al menos un guardado.
  if (sort === "popular") {
    const saves = count(listSave.saverId);
    const rows = await db
      .select({ ...PUBLIC_LIST_COLUMNS, saves })
      .from(userList)
      .innerJoin(appUser, eq(userList.ownerId, appUser.id))
      .leftJoin(listSave, eq(listSave.listId, userList.id))
      .where(and(...conditions))
      .groupBy(userList.id, appUser.id)
      .orderBy(desc(saves), desc(userList.createdAt), desc(userList.id))
      .limit(pageSize + 1)
      .offset((page - 1) * pageSize);

    const pageRows = rows.slice(0, pageSize);
    return {
      lists: await enrichPublicLists(pageRows, readerId, { withSaveCount: true }),
      page,
      pageSize,
      hasNext: rows.length > pageSize,
    };
  }

  const rows = await db
    .select(PUBLIC_LIST_COLUMNS)
    .from(userList)
    .innerJoin(appUser, eq(userList.ownerId, appUser.id))
    .where(and(...conditions))
    .orderBy(desc(userList.createdAt), desc(userList.id))
    .limit(pageSize + 1)
    .offset((page - 1) * pageSize);

  const pageRows = rows.slice(0, pageSize);
  return {
    lists: await enrichPublicLists(pageRows, readerId, { withSaveCount: true }),
    page,
    pageSize,
    hasNext: rows.length > pageSize,
  };
}

function itemColumnFor(type: ListEntityType) {
  if (type === "artist") return userListItem.artistId;
  if (type === "release-group") return userListItem.releaseGroupId;
  return userListItem.recordingId;
}

/**
 * Condiciones base de "lista pública visible", compartidas por todas las superficies que listan
 * listas de la comunidad por su contenido: audiencia pública, tipo estándar, visible para
 * moderación, dueño con perfil público y cuenta activa, sin retiro de marca oficial y sin bloqueo
 * con el lector. Una sola definición para que la cifra del álbum, "Mostrar en listas" y las listas
 * de un género (openspec: redesign-genre-page) no diverjan. Las tier lists de un artista (openspec:
 * add-artist-community-tiers) usan la misma base con `kind = 'tier'`, y la pestaña «Tier lists y Tops» de Listas, con los dos.
 */
export function publicListBaseConditions(
  readerId: string | null,
  kind: PublicListKind | readonly PublicListKind[] = "standard",
): (SQL | undefined)[] {
  return [
    eq(userList.audience, "public"),
    typeof kind === "string" ? eq(userList.kind, kind) : inArray(userList.kind, [...kind]),
    eq(userList.moderationStatus, "visible"),
    eq(appUser.profileVisibility, "public"),
    activeUserCondition(),
    isNull(userList.officialWithdrawnAt),
    notBlockedByReader(readerId),
  ];
}

type PublicListKind = "standard" | "tier" | "top";

/**
 * Condiciones de "lista pública que contiene el ítem", compartidas por el listado
 * (`listPublicListsContainingItem`) y el conteo (`countPublicListsContainingItem`) para
 * que la cifra de la página de álbum coincida con la página "Mostrar en listas".
 */
function publicListsContainingItemConditions(
  target: { type: ListEntityType; id: string },
  readerId: string | null,
): (SQL | undefined)[] {
  const itemColumn = itemColumnFor(target.type);
  return [
    ...publicListBaseConditions(readerId),
    eq(userList.entityType, target.type),
    sql`exists (
      select 1 from ${userListItem}
      where ${userListItem.listId} = ${userList.id} and ${itemColumn} = ${target.id}
    )`,
  ];
}

/**
 * Cantidad de listas públicas que contienen un ítem (openspec: redesign-album-page,
 * bloque de comunidad). Sin lector: el agregado es el mismo para cualquier visitante.
 */
export async function countPublicListsContainingItem(target: {
  type: ListEntityType;
  id: string;
}): Promise<number> {
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(userList)
    .innerJoin(appUser, eq(userList.ownerId, appUser.id))
    .where(and(...publicListsContainingItemConditions(target, null)));
  return row?.n ?? 0;
}

/**
 * Listas públicas (de cualquier usuario, incluido el propio lector) que
 * contienen un artista, álbum o canción puntual — acción "Mostrar en listas"
 * (openspec: show-item-in-lists). A diferencia de `listDiscoverLists`, no
 * excluye las listas del propio lector: acá la pregunta es "¿en qué listas
 * públicas aparece esto?", no "qué hay nuevo para descubrir", así que las
 * listas propias sí deben aparecer. Mismo filtro de bloqueos y visibilidad de
 * perfil, más el filtro por ítem vía `EXISTS` sobre `user_list_item` (sin
 * JOIN, para no duplicar filas si el ítem apareciera más de una vez en la
 * misma lista). Por defecto ordena por popularidad (guardados) — mismo
 * criterio que "Populares" en `listDiscoverLists` — porque tanto el panel
 * acotado a 4 resultados como la página dedicada quieren mostrar primero las
 * listas más relevantes de la comunidad, no las más nuevas.
 */
export async function listPublicListsContainingItem(
  readerId: string | null,
  target: { type: ListEntityType; id: string },
  page = 1,
  pageSize = 20,
  sort: PublicListSort = "popular",
) {
  assertPagination(page, pageSize);
  const conditions = publicListsContainingItemConditions(target, readerId);

  if (sort === "popular") {
    const saves = count(listSave.saverId);
    const rows = await db
      .select({ ...PUBLIC_LIST_COLUMNS, saves })
      .from(userList)
      .innerJoin(appUser, eq(userList.ownerId, appUser.id))
      .leftJoin(listSave, eq(listSave.listId, userList.id))
      .where(and(...conditions))
      .groupBy(userList.id, appUser.id)
      .orderBy(desc(saves), desc(userList.createdAt), desc(userList.id))
      .limit(pageSize + 1)
      .offset((page - 1) * pageSize);

    const pageRows = rows.slice(0, pageSize);
    return {
      lists: await enrichPublicLists(pageRows, readerId, { withSaveCount: true }),
      page,
      pageSize,
      hasNext: rows.length > pageSize,
    };
  }

  const rows = await db
    .select(PUBLIC_LIST_COLUMNS)
    .from(userList)
    .innerJoin(appUser, eq(userList.ownerId, appUser.id))
    .where(and(...conditions))
    .orderBy(desc(userList.createdAt), desc(userList.id))
    .limit(pageSize + 1)
    .offset((page - 1) * pageSize);

  const pageRows = rows.slice(0, pageSize);
  return {
    lists: await enrichPublicLists(pageRows, readerId),
    page,
    pageSize,
    hasNext: rows.length > pageSize,
  };
}
