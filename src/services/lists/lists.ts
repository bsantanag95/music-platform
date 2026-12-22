import { and, asc, count, desc, eq, ilike, inArray, isNull, max, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import {
  artist,
  genre,
  recording,
  releaseGroup,
  userList,
  userListItem,
  userListPin,
} from "@/db/schema";
import { ApiError } from "@/lib/api/errors";
import { audiencesForProfile } from "@/services/social/visibility";
import type { Audience } from "@/services/social/types";
import {
  LIST_DESCRIPTION_MAX,
  LIST_SORTS,
  LIST_TITLE_MAX,
  type ListEntityType,
  type ListSort,
  type ListTheme,
} from "./types";
import { resolveNewContentAudience } from "@/services/social/default-audience";
import { resolveArtistPortraitCovers } from "@/services/catalog/artist-portrait-covers";
import { scheduleCoverMirrorsForUrls } from "@/services/catalog/cover-mirror";
import { applyItemPlacements } from "./reorder";
import { notGeneratedCollectionCondition } from "@/services/discovery/collections/conditions";

/** Cantidad máxima de carátulas que se llevan a la tarjeta de una lista. */
export const LIST_COVER_THUMBS_MAX = 4;

export interface ListTarget {
  type: ListEntityType;
  id: string;
}

export interface ListFilters {
  q?: string;
  entityType?: ListEntityType;
  sort?: ListSort;
  /** Tema; `none` = listas sin tema (solo en la superficie propia, para clasificarlas). */
  theme?: ListTheme | "none";
  /** Las listas sin elementos, después de las que tienen (solo `listMyLists`). */
  emptyLast?: boolean;
}

/** De qué trata una lista (openspec: add-list-themes-phase1): un artista o un género. */
export type ListSubject =
  | { type: "artist"; id: string; name: string }
  | { type: "genre"; id: string; slug: string; name: string; nameEs: string | null };

export interface UserListSummary {
  id: string;
  entityType: ListEntityType;
  title: string;
  description: string | null;
  audience: Audience;
  /** Tema de la lista; `null` = sin tema (listas previas a 0098 y altas del sistema sin tema). */
  theme: ListTheme | null;
  subject: ListSubject | null;
  createdAt: string;
  updatedAt: string;
  /** Cantidad total de ítems de la lista. */
  itemCount: number;
  /** Primeras carátulas disponibles de los ítems (para el mosaico). */
  coverThumbs: string[];
  /** Fijada por su propietario (también en el listado de un perfil ajeno). */
  pinned: boolean;
  /** Estado de guardado del lector — solo lo puebla `listUserLists`. */
  saved?: boolean;
  following?: boolean;
}

export interface UserListDetail extends UserListSummary {
  items: UserListItemEntry[];
}

export interface UserListItemEntry {
  id: string;
  position: number;
  target: {
    id: string;
    title: string;
    /**
     * Artista principal acreditado — para la línea "título · artista" del
     * detalle. `null` para ítems de tipo artista (el título ya es el artista).
     */
    artistName: string | null;
    /**
     * Carátula del ítem. Para álbumes, la del release group; para canciones, la
     * de un álbum representativo que las contenga; `null` para artistas o cuando
     * no hay arte disponible.
     */
    coverThumbUrl: string | null;
  };
}

export interface UpdateListChanges {
  title?: string;
  description?: string | null;
  audience?: Audience;
  /** Cambia el tema; nunca vuelve a `null` (el contrato lo rechaza antes). */
  theme?: ListTheme;
  /** Fijar uno limpia el otro; `null` quita el "sobre". */
  subjectArtistId?: string | null;
  subjectGenreId?: string | null;
}

/** "Sobre" a guardar: valida que exista y que no vengan los dos. */
export async function resolveListSubject(input: {
  subjectArtistId?: string | null;
  subjectGenreId?: string | null;
}): Promise<{ subjectArtistId: string | null; subjectGenreId: string | null }> {
  const artistId = input.subjectArtistId ?? null;
  const genreId = input.subjectGenreId ?? null;
  if (artistId && genreId) {
    throw new ApiError("VALIDATION_ERROR", 400, "Una lista trata sobre un artista o un género, no ambos");
  }
  if (artistId) {
    const [row] = await db.select({ id: artist.id }).from(artist).where(eq(artist.id, artistId)).limit(1);
    if (!row) throw new ApiError("VALIDATION_ERROR", 400, "El artista de la lista no existe");
  }
  if (genreId) {
    const [row] = await db.select({ id: genre.id }).from(genre).where(eq(genre.id, genreId)).limit(1);
    if (!row) throw new ApiError("VALIDATION_ERROR", 400, "El género de la lista no existe");
  }
  return { subjectArtistId: artistId, subjectGenreId: genreId };
}

function targetValues(type: ListEntityType, id: string) {
  return {
    artistId: type === "artist" ? id : null,
    releaseGroupId: type === "release-group" ? id : null,
    recordingId: type === "recording" ? id : null,
  };
}

// Artista principal acreditado de un álbum o canción, para la línea
// "título · artista" del detalle. Subquery escalar: no multiplica filas aunque
// el objetivo tenga varios créditos primarios (toma el de menor `position`).
// Para ítems de tipo artista ambas columnas son NULL y devuelve NULL.
const LIST_ITEM_PRIMARY_ARTIST = sql<string | null>`(
  SELECT a.name FROM credit c
  JOIN artist a ON a.id = c.artist_id
  WHERE (
    (${userListItem.releaseGroupId} IS NOT NULL AND c.release_group_id = ${userListItem.releaseGroupId})
    OR (${userListItem.recordingId} IS NOT NULL AND c.recording_id = ${userListItem.recordingId})
  ) AND c.role = 'primary'
  ORDER BY c.position
  LIMIT 1
)`;

// Carátula de un álbum representativo que contiene la grabación de un ítem de
// canción, para que el modo Gráfico y el mosaico no queden siempre como
// siluetas de disco. Determinista por `created_at, id` del release group.
// NULL si ninguna edición de la grabación tiene arte.
export const LIST_ITEM_SONG_COVER = sql<string | null>`(
  SELECT rg.cover_thumb_url FROM track t
  JOIN release r ON r.id = t.release_id
  JOIN release_group rg ON rg.id = r.release_group_id
  WHERE t.recording_id = ${userListItem.recordingId}
    AND rg.cover_thumb_url IS NOT NULL
  ORDER BY rg.created_at, rg.id
  LIMIT 1
)`;

export function normalizeTitle(title: string): string {
  const trimmed = title.trim();
  if (trimmed.length === 0 || trimmed.length > LIST_TITLE_MAX) {
    throw new ApiError(
      "VALIDATION_ERROR",
      400,
      `El título debe tener entre 1 y ${LIST_TITLE_MAX} caracteres`,
    );
  }
  return trimmed;
}

export function normalizeDescription(value: string | null): string | null {
  if (value === null) return null;
  const trimmed = value.trim();
  if (trimmed.length > LIST_DESCRIPTION_MAX) {
    throw new ApiError(
      "VALIDATION_ERROR",
      400,
      `La descripción no puede superar ${LIST_DESCRIPTION_MAX} caracteres`,
    );
  }
  return trimmed.length === 0 ? null : trimmed;
}

/** Valida que el objetivo exista y que su tipo coincida con entityType. */
export async function resolveListTarget(
  entityType: ListEntityType,
  id: string,
): Promise<ListTarget> {
  let exists = false;
  if (entityType === "artist") {
    const [row] = await db.select({ id: artist.id }).from(artist).where(eq(artist.id, id)).limit(1);
    exists = !!row;
  } else if (entityType === "release-group") {
    const [row] = await db
      .select({ id: releaseGroup.id })
      .from(releaseGroup)
      .where(eq(releaseGroup.id, id))
      .limit(1);
    exists = !!row;
  } else {
    const [row] = await db
      .select({ id: recording.id })
      .from(recording)
      .where(eq(recording.id, id))
      .limit(1);
    exists = !!row;
  }
  if (!exists) throw new ApiError("LIST_TARGET_INVALID", 404, "El objetivo de la lista no existe");
  return { type: entityType, id };
}

export async function createList(params: {
  ownerId: string;
  entityType: ListEntityType;
  title: string;
  description?: string | null;
  audience?: Audience;
  theme: ListTheme;
  subjectArtistId?: string | null;
  subjectGenreId?: string | null;
}): Promise<UserListDetail> {
  const subject = await resolveListSubject(params);
  const [created] = await db
    .insert(userList)
    .values({
      ownerId: params.ownerId,
      entityType: params.entityType,
      title: normalizeTitle(params.title),
      description: normalizeDescription(params.description ?? null),
      theme: params.theme,
      ...subject,
      audience: await resolveNewContentAudience(params.ownerId, "list", params.audience),
    })
    .returning();
  if (!created) throw new ApiError("INTERNAL_ERROR", 500, "No se pudo crear la lista");
  return getOwnedList(created.id, params.ownerId);
}

export async function getOwnedList(listId: string, ownerId: string): Promise<UserListDetail> {
  const [listRow] = await db
    .select()
    .from(userList)
    .where(and(eq(userList.id, listId), eq(userList.ownerId, ownerId), eq(userList.kind, "standard")))
    .limit(1);
  if (!listRow) throw new ApiError("LIST_NOT_FOUND", 404, "La lista no existe");
  const [items, [pin]] = await Promise.all([
    listItems(listId),
    db
      .select({ listId: userListPin.listId })
      .from(userListPin)
      .where(and(eq(userListPin.ownerId, ownerId), eq(userListPin.listId, listId)))
      .limit(1),
  ]);
  return withThemeMeta(serializeDetail(listRow, items, pin !== undefined));
}

export async function updateList(
  listId: string,
  ownerId: string,
  changes: UpdateListChanges,
): Promise<UserListDetail> {
  const set: Partial<{
    title: string;
    description: string | null;
    audience: Audience;
    theme: ListTheme;
    subjectArtistId: string | null;
    subjectGenreId: string | null;
  }> = {};
  if (changes.title !== undefined) set.title = normalizeTitle(changes.title);
  if (changes.description !== undefined) set.description = normalizeDescription(changes.description);
  if (changes.audience !== undefined) set.audience = changes.audience;
  if (changes.theme !== undefined) set.theme = changes.theme;
  if (changes.subjectArtistId !== undefined || changes.subjectGenreId !== undefined) {
    // Fijar uno limpia el otro: cambiar de artista a género es una sola operación.
    const subject = await resolveListSubject(changes);
    set.subjectArtistId = subject.subjectArtistId;
    set.subjectGenreId = subject.subjectGenreId;
  }

  if (Object.keys(set).length === 0) {
    throw new ApiError("VALIDATION_ERROR", 400, "No hay campos para actualizar");
  }

  const [updated] = await db
    .update(userList)
    .set(set)
    .where(and(eq(userList.id, listId), eq(userList.ownerId, ownerId), eq(userList.kind, "standard")))
    .returning();
  if (!updated) throw new ApiError("LIST_NOT_FOUND", 404, "La lista no existe");
  return getOwnedList(updated.id, ownerId);
}

export async function deleteList(listId: string, ownerId: string): Promise<void> {
  const [deleted] = await db
    .delete(userList)
    .where(and(eq(userList.id, listId), eq(userList.ownerId, ownerId), eq(userList.kind, "standard")))
    .returning({ id: userList.id });
  if (!deleted) throw new ApiError("LIST_NOT_FOUND", 404, "La lista no existe");
}

export interface ListEnrichment {
  itemCount: number;
  coverThumbs: string[];
  theme: ListTheme | null;
  subject: ListSubject | null;
}

type ThemeMeta = { theme: ListTheme | null; subject: ListSubject | null };

/** Tema y "sobre" (con su nombre) de un conjunto de listas, en una sola consulta. */
export async function listThemeMeta(listIds: string[]): Promise<Map<string, ThemeMeta>> {
  const result = new Map<string, ThemeMeta>();
  if (listIds.length === 0) return result;
  const rows = await db
    .select({
      id: userList.id,
      theme: userList.theme,
      artistId: artist.id,
      artistName: artist.name,
      genreId: genre.id,
      genreSlug: genre.slug,
      genreName: genre.name,
      genreNameEs: genre.nameEs,
    })
    .from(userList)
    .leftJoin(artist, eq(userList.subjectArtistId, artist.id))
    .leftJoin(genre, eq(userList.subjectGenreId, genre.id))
    .where(inArray(userList.id, listIds));
  for (const row of rows) {
    let subject: ListSubject | null = null;
    if (row.artistId) subject = { type: "artist", id: row.artistId, name: row.artistName ?? "" };
    else if (row.genreId) {
      subject = {
        type: "genre",
        id: row.genreId,
        slug: row.genreSlug ?? "",
        name: row.genreName ?? "",
        nameEs: row.genreNameEs,
      };
    }
    result.set(row.id, { theme: (row.theme as ListTheme | null) ?? null, subject });
  }
  return result;
}

async function withThemeMeta<T extends UserListSummary>(summary: T): Promise<T> {
  const meta = (await listThemeMeta([summary.id])).get(summary.id);
  return { ...summary, theme: meta?.theme ?? null, subject: meta?.subject ?? null };
}

/**
 * Resuelve `itemCount` y `coverThumbs` para un conjunto de listas en dos
 * consultas acotadas (no N+1): un `count(*)` agrupado y un `row_number()` que
 * toma las primeras carátulas disponibles por lista. Las listas sin carátula
 * (artistas/canciones, o álbumes sin arte) quedan con `coverThumbs` vacío.
 */
export async function enrichLists(
  listIds: string[],
  /** Cuántas carátulas por lista (el mosaico usa 4; la tarjeta de colección destacada, más). */
  coverLimit = LIST_COVER_THUMBS_MAX,
): Promise<Map<string, ListEnrichment>> {
  const result = new Map<string, ListEnrichment>();
  if (listIds.length === 0) return result;
  for (const id of listIds) result.set(id, { itemCount: 0, coverThumbs: [], theme: null, subject: null });

  for (const [id, meta] of await listThemeMeta(listIds)) {
    const entry = result.get(id);
    if (entry) Object.assign(entry, meta);
  }

  const counts = await db
    .select({ listId: userListItem.listId, n: count() })
    .from(userListItem)
    .where(inArray(userListItem.listId, listIds))
    .groupBy(userListItem.listId);
  for (const row of counts) {
    const entry = result.get(row.listId);
    if (entry) entry.itemCount = Number(row.n);
  }

  // Imagen por ítem: la carátula del release group para álbumes, la de un álbum representativo para canciones
  // (`LIST_ITEM_SONG_COVER`) y la foto del artista (si no fue retirada) para artistas (openspec: polish-community-lists;
  // antes NULL, y el mosaico de una lista de artistas eran cuatro discos vacíos).
  // El `row_number()` corre después del WHERE, así que ordena solo las
  // disponibles: "las primeras N carátulas disponibles", igual que el detalle.
  const itemCover = sql<string | null>`coalesce(${releaseGroup.coverThumbUrl}, ${LIST_ITEM_SONG_COVER}, case when ${artist.photoBlockedAt} is null then ${artist.photoUrl} end)`;
  const [covers, bareArtists] = await Promise.all([
    db
      .select({
        listId: userListItem.listId,
        position: userListItem.position,
        cover: itemCover,
        rn: sql<number>`row_number() over (partition by ${userListItem.listId} order by ${userListItem.position})`,
      })
      .from(userListItem)
      .leftJoin(releaseGroup, eq(userListItem.releaseGroupId, releaseGroup.id))
      .leftJoin(artist, eq(userListItem.artistId, artist.id))
      .where(and(inArray(userListItem.listId, listIds), sql`${itemCover} is not null`)),
    // Artistas de las listas sin foto (o con la foto retirada): su carátula de respaldo ocupa su lugar en el mosaico
    // (openspec: add-artist-portrait-fallback); antes la lista de artistas poco conocidos quedaba sin imágenes.
    db
      .select({ listId: userListItem.listId, position: userListItem.position, artistId: userListItem.artistId })
      .from(userListItem)
      .leftJoin(releaseGroup, eq(userListItem.releaseGroupId, releaseGroup.id))
      .leftJoin(artist, eq(userListItem.artistId, artist.id))
      .where(and(inArray(userListItem.listId, listIds), sql`${userListItem.artistId} is not null`, sql`${itemCover} is null`)),
  ]);
  const portraitCovers = await resolveArtistPortraitCovers(
    bareArtists.flatMap((row) => (row.artistId ? [row.artistId] : [])),
  );
  const tiles = [
    ...covers.map((row) => ({ listId: row.listId, position: Number(row.position), cover: row.cover, mirror: true })),
    ...bareArtists.map((row) => ({
      listId: row.listId,
      position: Number(row.position),
      cover: row.artistId ? (portraitCovers.get(row.artistId)?.thumbUrl ?? null) : null,
      mirror: false,
    })),
  ]
    .filter((tile) => tile.cover)
    .sort((a, b) => a.position - b.position);
  const perList = new Map<string, number>();
  const sorted = tiles.filter((tile) => {
    const taken = perList.get(tile.listId) ?? 0;
    if (taken >= coverLimit) return false;
    perList.set(tile.listId, taken + 1);
    return true;
  });
  for (const row of sorted) {
    const entry = result.get(row.listId);
    if (entry && row.cover) entry.coverThumbs.push(row.cover);
  }

  // Carátulas que siguen siendo un hotlink a Cover Art Archive: se espejan al terminar la respuesta.
  scheduleCoverMirrorsForUrls(sorted.filter((row) => row.mirror).map((row) => row.cover));

  return result;
}

function withEnrichment(
  summary: UserListSummary,
  enrichment: Map<string, ListEnrichment>,
): UserListSummary {
  const found = enrichment.get(summary.id);
  return {
    ...summary,
    itemCount: found?.itemCount ?? 0,
    coverThumbs: found?.coverThumbs ?? [],
    theme: found?.theme ?? null,
    subject: found?.subject ?? null,
  };
}

export function normalizeListFilters(filters?: ListFilters): Required<Pick<ListFilters, "sort">> &
  Pick<ListFilters, "q" | "entityType" | "theme"> {
  const sort = filters?.sort ?? "recent";
  if (!LIST_SORTS.includes(sort)) {
    throw new ApiError("VALIDATION_ERROR", 400, "El orden no es válido");
  }
  if (filters?.entityType && !["artist", "release-group", "recording"].includes(filters.entityType)) {
    throw new ApiError("VALIDATION_ERROR", 400, "El tipo de contenido no es válido");
  }
  const q = filters?.q?.trim();
  return { q: q ? q : undefined, entityType: filters?.entityType, theme: filters?.theme, sort };
}

/** Condición de tema: un tema concreto, o `none` para las listas sin tema. */
export function listThemeCondition(theme: ListFilters["theme"]): SQL | undefined {
  if (!theme) return undefined;
  return theme === "none" ? isNull(userList.theme) : eq(userList.theme, theme);
}

/** Condiciones de tipo, tema y búsqueda por título, compartidas por los listados propio y ajeno. */
export function listFilterConditions({
  q,
  entityType,
  theme,
}: Pick<ListFilters, "q" | "entityType" | "theme">): SQL[] {
  const conditions: SQL[] = [];
  if (entityType) conditions.push(eq(userList.entityType, entityType));
  const themeCondition = listThemeCondition(theme);
  if (themeCondition) conditions.push(themeCondition);
  if (q) conditions.push(ilike(userList.title, `%${q}%`));
  return conditions;
}

/** Cuántas listas propias de "Mis listas" no tienen tema (aviso de clasificación). */
export async function countMyUnthemedLists(ownerId: string): Promise<number> {
  const [row] = await db
    .select({ n: count() })
    .from(userList)
    .where(and(eq(userList.ownerId, ownerId), eq(userList.kind, "standard"), isNull(userList.theme)));
  return Number(row?.n ?? 0);
}

/** Cuántas listas hay de cada tipo de entidad (openspec: redesign-me-lists-toolbar, D1). */
export type ListTypeCounts = Record<ListEntityType, number>;

export function toListTypeCounts(rows: { entityType: string; n: number }[]): ListTypeCounts {
  const counts: ListTypeCounts = { artist: 0, "release-group": 0, recording: 0 };
  for (const row of rows) {
    if (row.entityType in counts) counts[row.entityType as ListEntityType] = Number(row.n);
  }
  return counts;
}

function listSortOrder(sort: ListSort): SQL[] {
  return sort === "alpha"
    ? [asc(sql`lower(${userList.title})`), asc(userList.id)]
    : [desc(userList.createdAt), desc(userList.id)];
}

// Cifras por tipo de las listas propias, sin `q` ni `entityType`: no cambian mientras se busca y su suma es el total de
// la pestaña (openspec: redesign-me-lists-toolbar, D1).
export async function countMyListsByType(ownerId: string): Promise<ListTypeCounts> {
  const rows = await db
    .select({ entityType: userList.entityType, n: count() })
    .from(userList)
    .where(and(eq(userList.ownerId, ownerId), eq(userList.kind, "standard")))
    .groupBy(userList.entityType);
  return toListTypeCounts(rows);
}

export async function listMyLists(
  ownerId: string,
  page = 1,
  pageSize = 20,
  filters?: ListFilters,
) {
  if (page < 1 || pageSize < 1 || pageSize > 50) {
    throw new ApiError("VALIDATION_ERROR", 400, "La paginación no es válida");
  }
  const { q, entityType, theme, sort } = normalizeListFilters(filters);

  const conditions: SQL[] = [
    eq(userList.ownerId, ownerId),
    eq(userList.kind, "standard"),
    ...listFilterConditions({ q, entityType, theme }),
  ];
  // Vacías al final (openspec: redesign-me-lists-phase2, D1): se ordena en SQL para que la paginación sea correcta. Lo
  // pide "Mis listas"; los selectores de "Añadir a lista" no, o una lista recién creada quedaría al fondo.
  const emptyOrder = filters?.emptyLast
    ? [asc(sql`not exists (select 1 from ${userListItem} where ${userListItem.listId} = ${userList.id})`)]
    : [];
  const sortOrder = [...emptyOrder, ...listSortOrder(sort)];

  const rowsQuery = db
    .select({
      list: userList,
      pinnedAt: userListPin.pinnedAt,
    })
    .from(userList)
    .leftJoin(
      userListPin,
      and(eq(userListPin.listId, userList.id), eq(userListPin.ownerId, ownerId)),
    )
    .where(and(...conditions))
    // Fijadas primero (pinned_at no nulo), por fecha de fijado desc; luego el
    // resto según el orden pedido.
    .orderBy(
      asc(sql`${userListPin.pinnedAt} is null`),
      desc(userListPin.pinnedAt),
      ...sortOrder,
    )
    .limit(pageSize + 1)
    .offset((page - 1) * pageSize);

  const [rows, counts, unthemedCount] = await Promise.all([
    rowsQuery,
    countMyListsByType(ownerId),
    countMyUnthemedLists(ownerId),
  ]);
  const pageRows = rows.slice(0, pageSize);
  const enrichment = await enrichLists(pageRows.map((row) => row.list.id));

  return {
    lists: pageRows.map((row) => ({
      ...withEnrichment(serializeSummary(row.list), enrichment),
      pinned: row.pinnedAt !== null,
    })),
    page,
    pageSize,
    hasNext: rows.length > pageSize,
    counts,
    unthemedCount,
  };
}

// Listas de un perfil ajeno visibles para el lector. Las fijadas por el dueño
// van primero (su vitrina: el estante del perfil solo muestra las primeras) y
// el resto según `sort`; `totalCount` es el total real bajo los mismos filtros,
// no el tamaño de la página, para que el encabezado del estante no se tope en
// `pageSize`.
export async function listUserLists(
  username: string,
  viewerId: string | null,
  page = 1,
  pageSize = 20,
  filters?: ListFilters,
) {
  if (page < 1 || pageSize < 1 || pageSize > 50) {
    throw new ApiError("VALIDATION_ERROR", 400, "La paginación no es válida");
  }
  const { q, entityType, sort } = normalizeListFilters(filters);
  const { getProfileByUsername } = await import("@/services/social/profiles");
  const profile = await getProfileByUsername(username, viewerId);
  const audiences = audiencesForProfile(profile);
  if (audiences.length === 0) {
    return { lists: [], page, pageSize, hasNext: false, totalCount: 0 };
  }
  const visible = and(
    eq(userList.ownerId, profile.id),
    inArray(userList.audience, audiences),
    eq(userList.kind, "standard"),
    // Las colecciones generadas de la cuenta curadora no son listas personales: se descubren en Explorar
    // (openspec: localize-collection-titles).
    notGeneratedCollectionCondition(),
    ...listFilterConditions({ q, entityType }),
  );
  const [rows, [totalRow]] = await Promise.all([
    db
      .select({ list: userList, pinnedAt: userListPin.pinnedAt })
      .from(userList)
      .leftJoin(
        userListPin,
        and(eq(userListPin.listId, userList.id), eq(userListPin.ownerId, profile.id)),
      )
      .where(visible)
      .orderBy(
        asc(sql`${userListPin.pinnedAt} is null`),
        desc(userListPin.pinnedAt),
        ...listSortOrder(sort),
      )
      .limit(pageSize + 1)
      .offset((page - 1) * pageSize),
    db.select({ n: count() }).from(userList).where(visible),
  ]);

  const pageRows = rows.slice(0, pageSize);
  const pageIds = pageRows.map((row) => row.list.id);
  const [enrichment, savedState] = await Promise.all([
    enrichLists(pageIds),
    viewerId && pageIds.length > 0
      ? import("./saved-lists").then((mod) => mod.savedStateFor(viewerId, pageIds))
      : Promise.resolve(new Map<string, { saved: boolean; following: boolean }>()),
  ]);

  return {
    lists: pageRows.map((row) => {
      const state = savedState.get(row.list.id);
      return {
        ...withEnrichment(serializeSummary(row.list), enrichment),
        pinned: row.pinnedAt !== null,
        saved: state?.saved ?? false,
        following: state?.following ?? false,
      };
    }),
    page,
    pageSize,
    hasNext: rows.length > pageSize,
    totalCount: Number(totalRow?.n ?? 0),
  };
}

/** Fija una lista propia. Idempotente. */
export async function pinList(listId: string, ownerId: string): Promise<void> {
  const [listRow] = await db
    .select({ id: userList.id })
    .from(userList)
    .where(and(eq(userList.id, listId), eq(userList.ownerId, ownerId), eq(userList.kind, "standard")))
    .limit(1);
  if (!listRow) throw new ApiError("LIST_NOT_FOUND", 404, "La lista no existe");
  await db
    .insert(userListPin)
    .values({ ownerId, listId })
    .onConflictDoNothing({ target: [userListPin.ownerId, userListPin.listId] });
}

/** Desfija una lista propia. Idempotente. */
export async function unpinList(listId: string, ownerId: string): Promise<void> {
  const [listRow] = await db
    .select({ id: userList.id })
    .from(userList)
    .where(and(eq(userList.id, listId), eq(userList.ownerId, ownerId), eq(userList.kind, "standard")))
    .limit(1);
  if (!listRow) throw new ApiError("LIST_NOT_FOUND", 404, "La lista no existe");
  await db
    .delete(userListPin)
    .where(and(eq(userListPin.ownerId, ownerId), eq(userListPin.listId, listId)));
}

export async function getUserListDetail(
  username: string,
  listId: string,
  viewerId: string | null,
): Promise<UserListDetail> {
  const { getProfileByUsername } = await import("@/services/social/profiles");
  const profile = await getProfileByUsername(username, viewerId);
  const audiences = audiencesForProfile(profile);
  if (audiences.length === 0) {
    throw new ApiError("LIST_NOT_FOUND", 404, "La lista no existe");
  }
  const [listRow] = await db
    .select()
    .from(userList)
    .where(
      and(
        eq(userList.id, listId),
        eq(userList.ownerId, profile.id),
        inArray(userList.audience, audiences),
        eq(userList.kind, "standard"),
        // Oculta por moderación: solo la sigue viendo su dueño.
        profile.relation === "self" ? undefined : eq(userList.moderationStatus, "visible"),
      ),
    )
    .limit(1);
  if (!listRow) throw new ApiError("LIST_NOT_FOUND", 404, "La lista no existe");
  return withThemeMeta(serializeDetail(listRow, await listItems(listId)));
}

type ListTx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * Bloquea la fila de la lista hasta el fin de la transacción (openspec: fix-db-medium-priority, D3). `FOR NO KEY UPDATE`
 * serializa a quienes añaden a la misma lista sin chocar con las inserciones de otras tablas que la referencian.
 */
export async function lockList(tx: ListTx, listId: string): Promise<void> {
  await tx.select({ id: userList.id }).from(userList).where(eq(userList.id, listId)).for("no key update");
}

/** Marca la lista como actualizada: una actualización real (`title = title`) para que el trigger estampe `updated_at`. */
export async function touchList(tx: ListTx, listId: string): Promise<void> {
  await tx.update(userList).set({ title: sql`${userList.title}` }).where(eq(userList.id, listId));
}

/** Agrega un ítem al final de la lista propia. Idempotente: no duplica. */
export async function addItemToList(
  listId: string,
  ownerId: string,
  target: ListTarget,
): Promise<UserListDetail> {
  const [listRow] = await db
    .select()
    .from(userList)
    .where(and(eq(userList.id, listId), eq(userList.ownerId, ownerId), eq(userList.kind, "standard")))
    .limit(1);
  if (!listRow) throw new ApiError("LIST_NOT_FOUND", 404, "La lista no existe");

  await resolveListTarget(target.type, target.id);
  if (target.type !== listRow.entityType) {
    throw new ApiError("VALIDATION_ERROR", 400, "El ítem no coincide con el tipo de la lista");
  }

  // Insertar en posición (maxPos + 1), con la fila de la lista bloqueada mientras se calcula
  // (openspec: fix-db-medium-priority, D3): dos altas simultáneas no leen el mismo máximo. La unicidad por objetivo hace la
  // operación idempotente: el conflict target se especifica explícitamente
  // sobre la columna de objetivo correspondiente, porque la restricción
  // (list_id, position) es DEFERRABLE y PostgreSQL no la acepta como árbitro
  // de ON CONFLICT (error 55000).
  const conflictTarget =
    target.type === "artist"
      ? [userListItem.listId, userListItem.artistId]
      : target.type === "release-group"
        ? [userListItem.listId, userListItem.releaseGroupId]
        : [userListItem.listId, userListItem.recordingId];

  await db.transaction(async (tx) => {
    await lockList(tx, listId);
    const [maxPos] = await tx
      .select({ max: max(userListItem.position) })
      .from(userListItem)
      .where(eq(userListItem.listId, listId));
    const inserted = await tx
      .insert(userListItem)
      .values({
        listId,
        ...targetValues(target.type, target.id),
        position: (maxPos?.max ?? 0) + 1,
      })
      .onConflictDoNothing({ target: conflictTarget })
      .returning({ id: userListItem.id });

    // Solo si insertó de verdad (no un reintento idempotente sobre un ítem ya
    // presente): agregar un ítem cuenta como actualizar la lista, para que
    // vuelva a aparecer en el feed (openspec: add-feed-kind-differentiation).
    // `updated_at` lo estampa el trigger, nunca la app.
    if (inserted.length > 0) await touchList(tx, listId);
  });

  return getOwnedList(listId, ownerId);
}

export async function removeItemFromList(
  listId: string,
  itemId: string,
  ownerId: string,
): Promise<UserListDetail> {
  const [listRow] = await db
    .select({ id: userList.id })
    .from(userList)
    .where(and(eq(userList.id, listId), eq(userList.ownerId, ownerId), eq(userList.kind, "standard")))
    .limit(1);
  if (!listRow) throw new ApiError("LIST_NOT_FOUND", 404, "La lista no existe");

  await db
    .delete(userListItem)
    .where(and(eq(userListItem.listId, listId), eq(userListItem.id, itemId)));

  return getOwnedList(listId, ownerId);
}

/** Reordena los ítems de la lista propia en una transacción. */
export async function reorderListItems(
  listId: string,
  ownerId: string,
  itemIds: string[],
): Promise<UserListDetail> {
  const [listRow] = await db
    .select({ id: userList.id })
    .from(userList)
    .where(and(eq(userList.id, listId), eq(userList.ownerId, ownerId), eq(userList.kind, "standard")))
    .limit(1);
  if (!listRow) throw new ApiError("LIST_NOT_FOUND", 404, "La lista no existe");

  // Una sola sentencia para todo el orden (no un UPDATE por ítem): ver `reorder.ts`.
  await applyItemPlacements(
    db,
    listId,
    itemIds.flatMap((itemId, index) => (itemId ? [{ itemId, position: index + 1 }] : [])),
  );

  return getOwnedList(listId, ownerId);
}

export async function listItems(listId: string): Promise<UserListItemEntry[]> {
  const rows = await db
    .select({
      id: userListItem.id,
      position: userListItem.position,
      artistId: userListItem.artistId,
      releaseGroupId: userListItem.releaseGroupId,
      recordingId: userListItem.recordingId,
      artistName: artist.name,
      releaseTitle: releaseGroup.title,
      releaseCover: releaseGroup.coverThumbUrl,
      recordingTitle: recording.title,
      creditedArtist: LIST_ITEM_PRIMARY_ARTIST,
      songCover: LIST_ITEM_SONG_COVER,
    })
    .from(userListItem)
    .leftJoin(artist, eq(userListItem.artistId, artist.id))
    .leftJoin(releaseGroup, eq(userListItem.releaseGroupId, releaseGroup.id))
    .leftJoin(recording, eq(userListItem.recordingId, recording.id))
    .where(eq(userListItem.listId, listId))
    .orderBy(asc(userListItem.position), asc(userListItem.id));

  scheduleCoverMirrorsForUrls(rows.map((row) => row.releaseCover ?? row.songCover));

  return rows.map((row) => {
    let id = "";
    let title = "";
    let artistName: string | null = null;
    let coverThumbUrl: string | null = null;
    if (row.artistId) {
      id = row.artistId;
      title = row.artistName ?? "";
    } else if (row.releaseGroupId) {
      id = row.releaseGroupId;
      title = row.releaseTitle ?? "";
      artistName = row.creditedArtist ?? null;
      coverThumbUrl = row.releaseCover;
    } else if (row.recordingId) {
      id = row.recordingId ?? "";
      title = row.recordingTitle ?? "";
      artistName = row.creditedArtist ?? null;
      coverThumbUrl = row.songCover ?? null;
    }
    return {
      id: row.id,
      position: row.position,
      target: { id, title, artistName, coverThumbUrl },
    };
  });
}

function serializeSummary(row: {
  id: string;
  entityType: string;
  title: string;
  description: string | null;
  audience: string;
  createdAt: Date;
  updatedAt: Date;
}): UserListSummary {
  return {
    id: row.id,
    entityType: row.entityType as ListEntityType,
    title: row.title,
    description: row.description,
    audience: row.audience as Audience,
    // Tema y "sobre" los ponen enrichLists / withThemeMeta (el "sobre" necesita el nombre).
    theme: null,
    subject: null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    // Los consumidores que enriquecen (listMyLists / listUserLists) sobrescriben
    // estos valores; el detalle los deriva de sus propios ítems.
    itemCount: 0,
    coverThumbs: [],
    pinned: false,
  };
}

function serializeDetail(
  row: {
    id: string;
    entityType: string;
    title: string;
    description: string | null;
    audience: string;
    createdAt: Date;
    updatedAt: Date;
  },
  items: UserListItemEntry[],
  pinned = false,
): UserListDetail {
  return {
    ...serializeSummary(row),
    itemCount: items.length,
    coverThumbs: items
      .map((item) => item.target.coverThumbUrl)
      .filter((url): url is string => url !== null)
      .slice(0, LIST_COVER_THUMBS_MAX),
    pinned,
    items,
  };
}