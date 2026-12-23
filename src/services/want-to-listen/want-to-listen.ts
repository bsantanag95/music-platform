import { withArtistCovers } from "@/services/catalog/artist-portrait-covers";
import { and, asc, desc, eq, isNotNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { artist, releaseGroup, wantToListenEntry } from "@/db/schema";
import { ApiError } from "@/lib/api/errors";
import type { WantToListenCounts, WantToListenFilters, WantToListenSort } from "@/lib/api/schemas/want-to-listen";
import { scheduleCoverMirrors } from "@/services/catalog/cover-mirror";
import { WANT_TO_LISTEN_TARGET_TYPES } from "./types";
import type { WantToListenTargetType, WantToListenTarget } from "./types";

export type { WantToListenTarget } from "./types";

type TargetColumn = "artistId" | "releaseGroupId";

export interface WantToListenEntryDTO {
  id: string;
  targetType: WantToListenTargetType;
  createdAt: string;
  target: {
    id: string;
    title: string;
    coverThumbUrl: string | null;
    /** Artista principal acreditado del álbum; `null` para entradas de artista. */
    artistName: string | null;
    artistId: string | null;
    /** Año de primera publicación del álbum; `null` para artistas o si no se conoce. */
    year: number | null;
    /** Categoría del álbum (`studio`, `single_ep`, `compilation`, `live_other`); `null` para artistas. */
    category: string | null;
  };
}

// Artista principal acreditado del álbum, para mostrarlo bajo el título en
// Quiero Escuchar. Mismo patrón que `PRIMARY_ARTIST_NAME` de
// `services/collection/collection.ts`; no aplica a entradas de tipo "artist"
// (el target ya lo es), así que solo se correlaciona por `releaseGroupId`.
const PRIMARY_ARTIST_NAME = sql<string | null>`(
  SELECT a.name FROM credit c
  JOIN artist a ON a.id = c.artist_id
  WHERE c.release_group_id = ${wantToListenEntry.releaseGroupId}
    AND c.role = 'primary'
  ORDER BY c.position
  LIMIT 1
)`;

const PRIMARY_ARTIST_ID = sql<string | null>`(
  SELECT c.artist_id FROM credit c
  WHERE c.release_group_id = ${wantToListenEntry.releaseGroupId}
    AND c.role = 'primary'
  ORDER BY c.position
  LIMIT 1
)`;

function targetValues(type: WantToListenTargetType, id: string) {
  return {
    artistId: type === "artist" ? id : null,
    releaseGroupId: type === "release-group" ? id : null,
  };
}

function targetConditions(type: WantToListenTargetType, id: string) {
  return Object.entries(targetValues(type, id))
    .filter(([, v]) => v !== null)
    .map(([k, v]) => eq(wantToListenEntry[k as TargetColumn], v as string));
}

function targetTypeFromColumns(
  artistId: string | null,
  releaseGroupId: string | null,
): WantToListenTargetType {
  if (artistId) return "artist";
  // La invariante CHECK num_nonnulls = 1 garantiza que releaseGroupId es la
  // única alternativa restante; si no, es una entrada corrupta.
  if (releaseGroupId) return "release-group";
  throw new ApiError("INTERNAL_ERROR", 500, "Entrada de Want to Listen sin objetivo válido");
}

/** Resuelve y valida que el objetivo (artista o álbum) exista. */
export async function resolveWantToListenTarget(
  type: WantToListenTargetType,
  id: string,
): Promise<WantToListenTarget> {
  if (!WANT_TO_LISTEN_TARGET_TYPES.includes(type)) {
    throw new ApiError("VALIDATION_ERROR", 400, "El tipo de objetivo no es válido");
  }
  let found = false;
  if (type === "artist") {
    const [row] = await db.select({ id: artist.id }).from(artist).where(eq(artist.id, id)).limit(1);
    found = !!row;
  } else {
    const [row] = await db
      .select({ id: releaseGroup.id })
      .from(releaseGroup)
      .where(eq(releaseGroup.id, id))
      .limit(1);
    found = !!row;
  }
  if (!found) {
    throw new ApiError("WANT_TO_LISTEN_TARGET_INVALID", 404, "El objetivo no existe");
  }
  return { type, id };
}

/**
 * Toggle idempotente de Want to Listen.
 * Si la entrada ya existe la elimina (retorna null). Si no existe la crea.
 */
export async function toggleWantToListen(
  target: WantToListenTarget,
  userId: string,
): Promise<WantToListenEntryDTO | null> {
  await resolveWantToListenTarget(target.type, target.id);

  const [existing] = await db
    .select()
    .from(wantToListenEntry)
    .where(and(eq(wantToListenEntry.userId, userId), ...targetConditions(target.type, target.id)))
    .limit(1);

  if (existing) {
    await db.delete(wantToListenEntry).where(eq(wantToListenEntry.id, existing.id));
    return null;
  }

  const [created] = await db
    .insert(wantToListenEntry)
    .values({ ...targetValues(target.type, target.id), userId })
    .returning();

  if (!created) throw new ApiError("INTERNAL_ERROR", 500, "No se pudo crear la entrada");
  return getOwnedEntry(created.id, userId);
}

/** ¿El usuario tiene este objetivo en su lista Want to Listen? */
export async function isWantToListen(target: WantToListenTarget, userId: string): Promise<boolean> {
  const [row] = await db
    .select({ id: wantToListenEntry.id })
    .from(wantToListenEntry)
    .where(and(eq(wantToListenEntry.userId, userId), ...targetConditions(target.type, target.id)))
    .limit(1);
  return Boolean(row);
}

/** Quita una entrada propia de forma idempotente. */
export async function removeWantToListenEntry(
  target: WantToListenTarget,
  userId: string,
): Promise<void> {
  await db
    .delete(wantToListenEntry)
    .where(and(eq(wantToListenEntry.userId, userId), ...targetConditions(target.type, target.id)));
}

/**
 * Igual que `removeWantToListenEntry`, para el hook de auto-remoción desde el
 * diario: registrar una escucha de un objetivo retira su entrada de Want to
 * Listen, si existe. Acepta cualquier `SocialTargetType`; para `recording` no
 * hay nada que limpiar (Want to Listen no admite canciones).
 */
export async function removeWantToListenEntryForTarget(
  target: { type: string; id: string },
  userId: string,
): Promise<void> {
  if (target.type !== "artist" && target.type !== "release-group") return;
  await removeWantToListenEntry({ type: target.type, id: target.id }, userId);
}

// Orden del listado propio (openspec: redesign-want-to-listen-toolbar). El desempate por `id` deja estable
// el "Cargar más" por offset. `alpha` ordena por el título visible: el nombre del artista o el del álbum.
function orderFor(sort: WantToListenSort) {
  switch (sort) {
    case "oldest":
      return [asc(wantToListenEntry.createdAt), asc(wantToListenEntry.id)];
    case "alpha":
      return [sql`lower(coalesce(${artist.name}, ${releaseGroup.title})) ASC`, asc(wantToListenEntry.id)];
    case "recent":
      return [desc(wantToListenEntry.createdAt), desc(wantToListenEntry.id)];
  }
}

const TYPE_COLUMN = {
  artist: wantToListenEntry.artistId,
  "release-group": wantToListenEntry.releaseGroupId,
} as const;

/** Cantidad de entradas propias por tipo, sin el filtro de tipo: cada segmento conserva su cifra. */
async function countByType(userId: string): Promise<WantToListenCounts> {
  const [row] = await db
    .select({
      artist: sql<number>`count(${wantToListenEntry.artistId})::int`,
      releaseGroup: sql<number>`count(${wantToListenEntry.releaseGroupId})::int`,
    })
    .from(wantToListenEntry)
    .where(eq(wantToListenEntry.userId, userId));
  return { artist: row?.artist ?? 0, "release-group": row?.releaseGroup ?? 0 };
}

/**
 * Listado propio de Want to Listen, paginado. Por defecto en orden cronológico descendente; admite
 * filtro de tipo y orden, y devuelve la cantidad por tipo de toda la lista (`counts`).
 */
export async function listMyWantToListen(
  userId: string,
  page = 1,
  pageSize = 20,
  filters: WantToListenFilters = {},
): Promise<{
  items: WantToListenEntryDTO[];
  page: number;
  pageSize: number;
  hasNext: boolean;
  counts: WantToListenCounts;
}> {
  if (page < 1 || pageSize < 1 || pageSize > 50) {
    throw new ApiError("VALIDATION_ERROR", 400, "La paginación no es válida");
  }

  const conditions = [eq(wantToListenEntry.userId, userId)];
  if (filters.type) conditions.push(isNotNull(TYPE_COLUMN[filters.type]));

  const [rows, counts] = await Promise.all([
    entriesFrom()
      .where(and(...conditions))
      .orderBy(...orderFor(filters.sort ?? "recent"))
      .limit(pageSize + 1)
      .offset((page - 1) * pageSize),
    countByType(userId),
  ]);

  const items = (await withArtistCovers(rows.slice(0, pageSize))).map(serializeEntry);

  // Álbumes cuya carátula sigue siendo un hotlink a Cover Art Archive: se espejan al terminar la
  // respuesta, para que la próxima visita ya use el storage propio.
  scheduleCoverMirrors(
    items.flatMap((item) =>
      item.targetType === "release-group" && item.target.coverThumbUrl?.startsWith("https://coverartarchive.org/")
        ? [item.target.id]
        : [],
    ),
  );

  return { items, page, pageSize, hasNext: rows.length > pageSize, counts };
}

const ENTRY_ROW_SELECT = {
  id: wantToListenEntry.id,
  createdAt: wantToListenEntry.createdAt,
  artistId: wantToListenEntry.artistId,
  releaseGroupId: wantToListenEntry.releaseGroupId,
  artistName: artist.name,
  // Una foto retirada a pedido no se lee: sin ella, la carátula de respaldo (`withArtistCovers`).
  artistPhoto: sql<string | null>`case when ${artist.photoBlockedAt} is null then ${artist.photoUrl} end`,
  creditedArtist: PRIMARY_ARTIST_NAME,
  creditedArtistId: PRIMARY_ARTIST_ID,
  releaseTitle: releaseGroup.title,
  releaseCover: releaseGroup.coverThumbUrl,
  releaseYear: releaseGroup.firstReleaseYear,
  releaseCategory: releaseGroup.category,
} as const;

function entriesFrom() {
  return db
    .select(ENTRY_ROW_SELECT)
    .from(wantToListenEntry)
    .leftJoin(artist, eq(wantToListenEntry.artistId, artist.id))
    .leftJoin(releaseGroup, eq(wantToListenEntry.releaseGroupId, releaseGroup.id));
}

async function getOwnedEntry(id: string, userId: string): Promise<WantToListenEntryDTO> {
  const [row] = await entriesFrom()
    .where(and(eq(wantToListenEntry.id, id), eq(wantToListenEntry.userId, userId)))
    .limit(1);

  if (!row) throw new ApiError("WANT_TO_LISTEN_TARGET_INVALID", 404, "La entrada no existe");
  return serializeEntry((await withArtistCovers([row]))[0]!);
}

function serializeEntry(row: {
  id: string;
  createdAt: Date;
  artistId: string | null;
  releaseGroupId: string | null;
  artistName: string | null;
  artistPhoto?: string | null;
  /** Carátula de respaldo de un artista sin foto (`withArtistCovers`). */
  artistCover?: string | null;
  creditedArtist: string | null;
  creditedArtistId: string | null;
  releaseTitle: string | null;
  releaseCover: string | null;
  releaseYear?: number | null;
  releaseCategory?: string | null;
}): WantToListenEntryDTO {
  const targetType = targetTypeFromColumns(row.artistId, row.releaseGroupId);
  const targetId = row.artistId ?? row.releaseGroupId ?? "";
  const title = row.artistId ? (row.artistName ?? "") : (row.releaseTitle ?? "");
  // La foto del artista va en el mismo campo que la carátula del álbum, como en el Diario
  // (openspec: redesign-want-to-listen-views).
  // Sin foto, la carátula que lo representa (openspec: add-artist-portrait-fallback), marcada para dibujarla cuadrada.
  const coverThumbUrl = row.artistId ? (row.artistPhoto ?? row.artistCover ?? null) : row.releaseCover;
  const isCover = Boolean(row.artistId && !row.artistPhoto && row.artistCover);

  return {
    id: row.id,
    targetType,
    createdAt: row.createdAt.toISOString(),
    target: {
      id: targetId,
      title,
      coverThumbUrl,
      ...(isCover ? { imageKind: "cover" as const } : {}),
      artistName: row.artistId ? null : row.creditedArtist,
      artistId: row.artistId ? null : row.creditedArtistId,
      year: row.artistId ? null : (row.releaseYear ?? null),
      category: row.artistId ? null : (row.releaseCategory ?? null),
    },
  };
}
