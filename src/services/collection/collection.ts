import { cache } from "react";
import { and, asc, count, desc, eq, inArray, isNull, lte, max, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { artist, collectionEntry, credit, releaseGroup } from "@/db/schema";
import { ApiError } from "@/lib/api/errors";
import { audiencesForProfile } from "@/services/social/visibility";
import type { Audience } from "@/services/social/types";
import type {
  CollectionCounts,
  CollectionEntry,
  CollectionEntryChanges,
  CollectionFilters,
  CollectionGrouping,
  CollectionPage,
  CollectionPreview,
  CollectionSort,
  NewCollectionEntry,
} from "./types";
import {
  COLLECTION_GROUPINGS,
  COLLECTION_PREVIEW_ARTISTS,
  COLLECTION_PREVIEW_PER_ARTIST,
  COLLECTION_SORTS,
} from "./types";
import { currentCoverColor, scheduleCoverColors } from "@/services/catalog/cover-color";
import { albumTextCondition } from "./search-condition";
import { compatibleAttributes, incompatibleAttributes, normalizeAttributes } from "./vocabulary";
import type { CollectionFormat, EditionAttribute } from "./vocabulary";
import { resolveNewContentAudience } from "@/services/social/default-audience";

export type { CollectionEntry } from "./types";

const MAX_PAGE_SIZE = 50;
const MAX_BULK_IDS = 50;

interface EntryRow {
  id: string;
  format: string;
  attributes: string[];
  note: string | null;
  audience: string;
  createdAt: Date;
  updatedAt: Date;
  releaseGroupId: string;
  albumTitle: string | null;
  albumCover: string | null;
  albumDate?: string | null;
  albumYear?: number | null;
  coverColor?: string | null;
  coverColorSource?: string | null;
}

/** Año a partir de `first_release_date` (`YYYY-MM-DD`, a veces parcial). */
function releaseYear(date: string | null | undefined): number | null {
  const year = date ? Number.parseInt(date.slice(0, 4), 10) : Number.NaN;
  return Number.isFinite(year) ? year : null;
}


// Nombre del artista principal acreditado del álbum de una entrada. Subquery
// escalar: no multiplica filas aunque haya varios créditos primarios (toma el de
// menor `position`). Se usa para ordenar / agrupar por artista; el buscador `q`
// usa `albumTextCondition`. Para la serialización se sigue usando `primaryArtistsFor` (que además
// resuelve el id del artista para el enlace).
const PRIMARY_ARTIST_NAME = sql<string | null>`(
  SELECT a.name FROM credit a_c
  JOIN artist a ON a.id = a_c.artist_id
  WHERE a_c.release_group_id = ${collectionEntry.releaseGroupId}
    AND a_c.role = 'primary'
    AND a_c.recording_id IS NULL
  ORDER BY a_c.position
  LIMIT 1
)`;

// Rango fijo de formato para ordenar / agrupar: vinyl < cd < cassette < other.
const FORMAT_RANK = sql`case ${collectionEntry.format}
  when 'vinyl' then 0 when 'cd' then 1 when 'cassette' then 2 else 3 end`;

function assertPagination(page: number, pageSize: number) {
  if (
    !Number.isInteger(page) ||
    page < 1 ||
    !Number.isInteger(pageSize) ||
    pageSize < 1 ||
    pageSize > MAX_PAGE_SIZE
  ) {
    throw new ApiError("VALIDATION_ERROR", 400, "La paginación no es válida");
  }
}

function normalizeSortGroup(filters: CollectionFilters): {
  sort: CollectionSort;
  group: CollectionGrouping;
} {
  const sort = filters.sort ?? "recent";
  const group = filters.group ?? "none";
  if (!COLLECTION_SORTS.includes(sort)) {
    throw new ApiError("VALIDATION_ERROR", 400, "El orden no es válido");
  }
  if (!COLLECTION_GROUPINGS.includes(group)) {
    throw new ApiError("VALIDATION_ERROR", 400, "La agrupación no es válida");
  }
  return { sort, group };
}

/** Condiciones que acotan tanto el listado como el conteo (userId + `q` + atributo). */
function scopeConditions(userId: string, filters: CollectionFilters): SQL[] {
  const conditions: SQL[] = [eq(collectionEntry.userId, userId)];
  const q = filters.q?.trim();
  if (q) {
    conditions.push(albumTextCondition(q, collectionEntry.releaseGroupId));
  }
  if (filters.attribute) {
    conditions.push(sql`${collectionEntry.attributes} @> ARRAY[${filters.attribute}]::text[]`);
  }
  return conditions;
}

/** El filtro de formato solo entra en el listado, nunca en el conteo por formato. */
function formatCondition(filters: CollectionFilters): SQL[] {
  return filters.format ? [eq(collectionEntry.format, filters.format)] : [];
}

// Mes-año de alta, truncado para que las entradas del mismo mes queden
// contiguas al agrupar. Se ordena descendente (mes más reciente primero),
// igual que el orden `recent` del que es prefijo.
const CREATED_MONTH = sql`date_trunc('month', ${collectionEntry.createdAt})`;

function orderClauses(sort: CollectionSort, group: CollectionGrouping): SQL[] {
  const artistOrder = sql`lower(${PRIMARY_ARTIST_NAME})`;
  const sortOrder: SQL[] = (() => {
    switch (sort) {
      case "alpha":
        return [asc(sql`lower(${releaseGroup.title})`), desc(collectionEntry.id)];
      case "artist":
        // Los discos de un artista van por año y título; sin año, al final.
        return [
          asc(artistOrder),
          sql`${releaseGroup.firstReleaseYear} asc nulls last`,
          sql`${releaseGroup.firstReleaseDate} asc nulls last`,
          asc(sql`lower(${releaseGroup.title})`),
          desc(collectionEntry.id),
        ];
      case "format":
        return [asc(FORMAT_RANK), desc(collectionEntry.createdAt), desc(collectionEntry.id)];
      default:
        return [desc(collectionEntry.createdAt), desc(collectionEntry.id)];
    }
  })();

  // Prefijo de agrupación; se omite si el `sort` ya empieza por esa misma clave
  // (el orden `recent` por fecha completa ya deja los meses contiguos).
  const prefix: SQL[] =
    group === "format" && sort !== "format"
      ? [asc(FORMAT_RANK)]
      : group === "artist" && sort !== "artist"
        ? [asc(artistOrder)]
        : group === "date" && sort !== "recent"
          ? [desc(CREATED_MONTH)]
          : [];

  return [...prefix, ...sortOrder];
}

/** Artista principal de cada álbum, en una sola consulta por lote. */
async function primaryArtistsFor(
  releaseGroupIds: string[],
): Promise<Map<string, { id: string; name: string }>> {
  const result = new Map<string, { id: string; name: string }>();
  if (releaseGroupIds.length === 0) return result;

  const rows = await db
    .select({
      releaseGroupId: credit.releaseGroupId,
      position: credit.position,
      artistId: artist.id,
      artistName: artist.name,
    })
    .from(credit)
    .innerJoin(artist, eq(artist.id, credit.artistId))
    .where(
      and(
        inArray(credit.releaseGroupId, releaseGroupIds),
        eq(credit.role, "primary"),
        isNull(credit.recordingId),
      ),
    )
    .orderBy(asc(credit.position));

  for (const row of rows) {
    if (!row.releaseGroupId || result.has(row.releaseGroupId)) continue;
    result.set(row.releaseGroupId, { id: row.artistId, name: row.artistName });
  }
  return result;
}

async function serializePage(rows: EntryRow[]): Promise<CollectionEntry[]> {
  const artists = await primaryArtistsFor([...new Set(rows.map((row) => row.releaseGroupId))]);
  return rows.map((row) => serializeEntry(row, artists.get(row.releaseGroupId) ?? null));
}

function coverColumns(row: EntryRow) {
  return {
    releaseGroupId: row.releaseGroupId,
    coverThumbUrl: row.albumCover,
    coverColor: row.coverColor ?? null,
    coverColorSource: row.coverColorSource ?? null,
  };
}

/** Página lista para responder; los colores de carátula que falten se calculan después. */
async function serializeListing(rows: EntryRow[]): Promise<CollectionEntry[]> {
  scheduleCoverColors(rows.map(coverColumns));
  return serializePage(rows);
}

function serializeEntry(
  row: EntryRow,
  primaryArtist: { id: string; name: string } | null,
): CollectionEntry {
  return {
    id: row.id,
    format: row.format as CollectionFormat,
    attributes: normalizeAttributes(row.attributes),
    note: row.note,
    audience: row.audience as Audience,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    album: {
      id: row.releaseGroupId,
      title: row.albumTitle ?? "",
      coverThumbUrl: row.albumCover,
      artistId: primaryArtist?.id ?? null,
      artistName: primaryArtist?.name ?? null,
      year: releaseYear(row.albumDate) ?? row.albumYear ?? null,
      coverColor: currentCoverColor(coverColumns(row)),
    },
  };
}

const entrySelection = {
  id: collectionEntry.id,
  format: collectionEntry.format,
  attributes: collectionEntry.attributes,
  note: collectionEntry.note,
  audience: collectionEntry.audience,
  createdAt: collectionEntry.createdAt,
  updatedAt: collectionEntry.updatedAt,
  releaseGroupId: collectionEntry.releaseGroupId,
  albumTitle: releaseGroup.title,
  albumCover: releaseGroup.coverThumbUrl,
  albumDate: releaseGroup.firstReleaseDate,
  albumYear: releaseGroup.firstReleaseYear,
  coverColor: releaseGroup.coverColor,
  coverColorSource: releaseGroup.coverColorSource,
} as const;

const EMPTY_COUNTS: CollectionCounts = { vinyl: 0, cd: 0, cassette: 0, other: 0 };

/** Conteo de entradas por formato sobre `conditions` (userId + `q` + atributo, nunca formato). */
async function collectionCounts(conditions: SQL[]): Promise<CollectionCounts> {
  const rows = await db
    .select({
      format: collectionEntry.format,
      count: sql<number>`count(*)`.mapWith(Number),
    })
    .from(collectionEntry)
    .innerJoin(releaseGroup, eq(collectionEntry.releaseGroupId, releaseGroup.id))
    .where(and(...conditions))
    .groupBy(collectionEntry.format);

  const counts: CollectionCounts = { ...EMPTY_COUNTS };
  for (const row of rows) {
    if (row.format === "vinyl" || row.format === "cd" || row.format === "cassette") {
      counts[row.format] = row.count;
    } else {
      counts.other += row.count;
    }
  }
  return counts;
}

/** Valida que el álbum exista antes de crear una entrada. Compartida con la wishlist. */
export async function assertAlbumExists(releaseGroupId: string) {
  const [row] = await db
    .select({ id: releaseGroup.id })
    .from(releaseGroup)
    .where(eq(releaseGroup.id, releaseGroupId))
    .limit(1);
  if (!row) throw new ApiError("ALBUM_NOT_FOUND", 404, "El álbum indicado no existe");
}

/**
 * Agrega una entrada nueva a la colección física del usuario. No es un toggle:
 * cada llamada crea una entrada, aunque ya exista otra para el mismo álbum y
 * formato.
 */
/**
 * Rechaza atributos que no aplican al formato (los de vinilo con otro soporte).
 * Lo comparten la colección y la wishlist; con formato `null` no rechaza nada.
 */
export function assertAttributesFitFormat(
  format: CollectionFormat | null,
  attributes: readonly string[],
): void {
  if (incompatibleAttributes(format, attributes).length > 0) {
    throw new ApiError("VALIDATION_ERROR", 400, "Los atributos no corresponden al formato");
  }
}

export async function addEntry(userId: string, input: NewCollectionEntry): Promise<CollectionEntry> {
  assertAttributesFitFormat(input.format, input.attributes ?? []);
  await assertAlbumExists(input.releaseGroupId);

  const [created] = await db
    .insert(collectionEntry)
    .values({
      userId,
      releaseGroupId: input.releaseGroupId,
      format: input.format,
      attributes: normalizeAttributes(input.attributes ?? []),
      note: input.note ?? null,
      audience: await resolveNewContentAudience(userId, "collection", input.audience),
    })
    .returning({ id: collectionEntry.id });

  if (!created) throw new ApiError("INTERNAL_ERROR", 500, "No se pudo crear la entrada de colección");
  return getOwnedEntry(created.id, userId);
}

/**
 * Edita una entrada propia (formato, atributos, nota, audiencia). Cuando cambian
 * formato o atributos se lee la fila: los atributos enviados se validan contra
 * el formato resultante y, si solo cambia el formato, se quitan los que dejan de
 * aplicar (lo mismo que hace el formulario).
 */
export async function updateEntry(
  entryId: string,
  userId: string,
  changes: CollectionEntryChanges,
): Promise<CollectionEntry> {
  const patch: Record<string, unknown> = {};
  if (changes.format !== undefined || changes.attributes !== undefined) {
    const [current] = await db
      .select({ format: collectionEntry.format, attributes: collectionEntry.attributes })
      .from(collectionEntry)
      .where(and(eq(collectionEntry.id, entryId), eq(collectionEntry.userId, userId)))
      .limit(1);
    if (!current) {
      throw new ApiError("COLLECTION_ENTRY_NOT_FOUND", 404, "La entrada de colección no existe");
    }
    const format = changes.format ?? (current.format as CollectionFormat);
    if (changes.format !== undefined) patch.format = changes.format;
    if (changes.attributes !== undefined) {
      assertAttributesFitFormat(format, changes.attributes);
      patch.attributes = normalizeAttributes(changes.attributes);
    } else {
      patch.attributes = compatibleAttributes(format, current.attributes);
    }
  }
  if (changes.note !== undefined) patch.note = changes.note;
  if (changes.audience !== undefined) patch.audience = changes.audience;

  const [updated] = await db
    .update(collectionEntry)
    .set(patch)
    .where(and(eq(collectionEntry.id, entryId), eq(collectionEntry.userId, userId)))
    .returning({ id: collectionEntry.id });

  if (!updated) {
    throw new ApiError("COLLECTION_ENTRY_NOT_FOUND", 404, "La entrada de colección no existe");
  }
  return getOwnedEntry(updated.id, userId);
}

/**
 * Cambia la audiencia de varias entradas propias a la vez. Idempotente; los ids
 * ajenos o inexistentes del conjunto se ignoran. Si ningún id corresponde a una
 * entrada del usuario, lanza `COLLECTION_ENTRY_NOT_FOUND`. Devuelve los ids
 * efectivamente actualizados.
 */
export async function updateEntriesAudienceBulk(
  userId: string,
  entryIds: string[],
  audience: Audience,
): Promise<string[]> {
  if (entryIds.length === 0 || entryIds.length > MAX_BULK_IDS) {
    throw new ApiError("VALIDATION_ERROR", 400, "La selección de entradas no es válida");
  }

  const updated = await db
    .update(collectionEntry)
    .set({ audience })
    .where(and(inArray(collectionEntry.id, entryIds), eq(collectionEntry.userId, userId)))
    .returning({ id: collectionEntry.id });

  if (updated.length === 0) {
    throw new ApiError("COLLECTION_ENTRY_NOT_FOUND", 404, "Ninguna entrada de la selección es tuya");
  }
  return updated.map((row) => row.id);
}

/** Elimina una entrada propia. Devuelve 404 si no existe o no es del usuario. */
export async function removeEntry(entryId: string, userId: string): Promise<void> {
  const [deleted] = await db
    .delete(collectionEntry)
    .where(and(eq(collectionEntry.id, entryId), eq(collectionEntry.userId, userId)))
    .returning({ id: collectionEntry.id });

  if (!deleted) {
    throw new ApiError("COLLECTION_ENTRY_NOT_FOUND", 404, "La entrada de colección no existe");
  }
}

async function getOwnedEntry(entryId: string, userId: string): Promise<CollectionEntry> {
  const [row] = await db
    .select(entrySelection)
    .from(collectionEntry)
    .innerJoin(releaseGroup, eq(collectionEntry.releaseGroupId, releaseGroup.id))
    .where(and(eq(collectionEntry.id, entryId), eq(collectionEntry.userId, userId)))
    .limit(1);

  if (!row) {
    throw new ApiError("COLLECTION_ENTRY_NOT_FOUND", 404, "La entrada de colección no existe");
  }
  const [entry] = await serializePage([row]);
  return entry!;
}

/** Colección propia del usuario, paginada, con filtros, orden, agrupación y conteo por formato. */
export async function listOwnCollection(
  userId: string,
  page = 1,
  pageSize = 20,
  filters: CollectionFilters = {},
): Promise<CollectionPage> {
  assertPagination(page, pageSize);
  const { sort, group } = normalizeSortGroup(filters);

  const scope = scopeConditions(userId, filters);

  const rows = await db
    .select(entrySelection)
    .from(collectionEntry)
    .innerJoin(releaseGroup, eq(collectionEntry.releaseGroupId, releaseGroup.id))
    .where(and(...scope, ...formatCondition(filters)))
    .orderBy(...orderClauses(sort, group))
    .limit(pageSize + 1)
    .offset((page - 1) * pageSize);

  const counts = await collectionCounts(scope);
  const total = await countOwnCollection(userId);

  return {
    entries: await serializeListing(rows.slice(0, pageSize)),
    page,
    pageSize,
    hasNext: rows.length > pageSize,
    counts,
    total,
  };
}

/** Copias del usuario sin filtros: la cifra "Todo" de la página. */
export async function countOwnCollection(userId: string): Promise<number> {
  const [row] = await db
    .select({ value: count() })
    .from(collectionEntry)
    .where(eq(collectionEntry.userId, userId));
  return Number(row?.value ?? 0);
}

/** Colección de un usuario visible para un lector, filtrada por audiencia. */
export async function listProfileCollection(
  username: string,
  viewerId: string | null,
  page = 1,
  pageSize = 20,
  filters: CollectionFilters = {},
): Promise<CollectionPage> {
  assertPagination(page, pageSize);
  const { sort, group } = normalizeSortGroup(filters);

  const { getProfileByUsername } = await import("@/services/social/profiles");
  const profile = await getProfileByUsername(username, viewerId);
  const audiences = audiencesForProfile(profile);

  if (audiences.length === 0) {
    return { entries: [], page, pageSize, hasNext: false, counts: { ...EMPTY_COUNTS } };
  }

  const scope: SQL[] = [
    ...scopeConditions(profile.id, filters),
    inArray(collectionEntry.audience, audiences),
  ];

  const rows = await db
    .select(entrySelection)
    .from(collectionEntry)
    .innerJoin(releaseGroup, eq(collectionEntry.releaseGroupId, releaseGroup.id))
    .where(and(...scope, ...formatCondition(filters)))
    .orderBy(...orderClauses(sort, group))
    .limit(pageSize + 1)
    .offset((page - 1) * pageSize);

  const counts = await collectionCounts(scope);

  return {
    entries: await serializeListing(rows.slice(0, pageSize)),
    page,
    pageSize,
    hasNext: rows.length > pageSize,
    counts,
  };
}

// Previsualización de la colección de un perfil para el estante del Nivel 2:
// los `COLLECTION_PREVIEW_ARTISTS` artistas de los que más copias tiene (empata
// por actividad más reciente, luego por nombre, para que el corte sea estable) y,
// de cada uno, sus `COLLECTION_PREVIEW_PER_ARTIST` copias más recientes. Los
// totales (por artista y del perfil) son reales, no el largo de lo traído. Mismo
// filtro de audiencia que `listProfileCollection`; el agrupado se hace acá y no en
// el cliente porque un tope por artista no se puede aplicar sobre una página plana.
// `cache()` deduplica dentro del mismo request: la barra de anclas del perfil y su estante piden lo mismo.
export const getCollectionPreview = cache(async function getCollectionPreview(
  username: string,
  viewerId: string | null,
): Promise<CollectionPreview> {
  const { getProfileByUsername } = await import("@/services/social/profiles");
  const profile = await getProfileByUsername(username, viewerId);
  const audiences = audiencesForProfile(profile);
  if (audiences.length === 0) return { artists: [], totalEntries: 0, totalArtists: 0 };

  const scope: SQL[] = [
    ...scopeConditions(profile.id, {}),
    inArray(collectionEntry.audience, audiences),
  ];

  // Tabla derivada con el artista principal de cada copia: agrupar por la
  // subconsulta escalar directamente dependería de que Postgres empareje la
  // expresión del SELECT con la del GROUP BY.
  const scoped = db
    .select({
      name: PRIMARY_ARTIST_NAME.as("artist_name"),
      createdAt: collectionEntry.createdAt,
    })
    .from(collectionEntry)
    .innerJoin(releaseGroup, eq(collectionEntry.releaseGroupId, releaseGroup.id))
    .where(and(...scope))
    .as("scoped");

  const [ranking, [totals]] = await Promise.all([
    db
      .select({ name: scoped.name, total: count(), latest: max(scoped.createdAt) })
      .from(scoped)
      .groupBy(scoped.name)
      .orderBy(desc(count()), desc(max(scoped.createdAt)), asc(sql`lower(${scoped.name})`))
      .limit(COLLECTION_PREVIEW_ARTISTS),
    db
      .select({
        entries: count(),
        artists: sql<number>`count(distinct coalesce(${scoped.name}, ''))`.mapWith(Number),
      })
      .from(scoped),
  ]);

  // Las copias más recientes de los artistas del ranking, en UNA consulta (no una por artista): `row_number()` por
  // artista principal y se quedan las `COLLECTION_PREVIEW_PER_ARTIST` primeras de cada uno. Una copia sin artista
  // principal cuenta como el artista `null`, igual que en el ranking.
  const names = ranking.flatMap((artistRow) => (artistRow.name === null ? [] : [artistRow.name]));
  const withoutArtist = ranking.some((artistRow) => artistRow.name === null);
  const rows: (EntryRow & { artistName: string | null })[] = [];
  if (ranking.length > 0) {
    const inRanking = or(
      ...(names.length > 0 ? [inArray(PRIMARY_ARTIST_NAME, names)] : []),
      ...(withoutArtist ? [sql`${PRIMARY_ARTIST_NAME} is null`] : []),
    );
    const ranked = db
      .select({
        ...entrySelection,
        artistName: PRIMARY_ARTIST_NAME.as("artist_name"),
        rank: sql<number>`row_number() over (
          partition by ${PRIMARY_ARTIST_NAME}
          order by ${collectionEntry.createdAt} desc, ${collectionEntry.id} desc
        )`.as("preview_rank"),
      })
      .from(collectionEntry)
      .innerJoin(releaseGroup, eq(collectionEntry.releaseGroupId, releaseGroup.id))
      .where(and(...scope, inRanking))
      .as("ranked");
    rows.push(
      ...(await db
        .select({
          id: ranked.id,
          format: ranked.format,
          attributes: ranked.attributes,
          note: ranked.note,
          audience: ranked.audience,
          createdAt: ranked.createdAt,
          updatedAt: ranked.updatedAt,
          releaseGroupId: ranked.releaseGroupId,
          albumTitle: ranked.albumTitle,
          albumCover: ranked.albumCover,
          albumDate: ranked.albumDate,
          artistName: ranked.artistName,
        })
        .from(ranked)
        .where(lte(ranked.rank, COLLECTION_PREVIEW_PER_ARTIST))
        .orderBy(desc(ranked.createdAt), desc(ranked.id))),
    );
  }

  // Un solo lote para resolver los artistas de todas las copias traídas.
  const serialized = await serializePage(rows);
  const artists = ranking.map((artistRow) => ({
    name: artistRow.name,
    total: Number(artistRow.total),
    entries: serialized.filter((_, index) => rows[index]!.artistName === artistRow.name),
  }));

  return {
    artists,
    totalEntries: Number(totals?.entries ?? 0),
    totalArtists: totals?.artists ?? 0,
  };
});

/** Entradas propias del usuario para un álbum concreto (acción en la página de álbum). */
export async function listOwnEntriesForReleaseGroup(
  userId: string,
  releaseGroupId: string,
): Promise<CollectionEntry[]> {
  const rows = await db
    .select(entrySelection)
    .from(collectionEntry)
    .innerJoin(releaseGroup, eq(collectionEntry.releaseGroupId, releaseGroup.id))
    .where(
      and(eq(collectionEntry.userId, userId), eq(collectionEntry.releaseGroupId, releaseGroupId)),
    )
    .orderBy(desc(collectionEntry.createdAt), desc(collectionEntry.id));

  return serializePage(rows);
}

export type { EditionAttribute };
