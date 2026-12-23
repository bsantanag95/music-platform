import { withArtistCovers } from "@/services/catalog/artist-portrait-covers";
import { and, desc, eq, ilike, inArray, isNotNull, isNull, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import {
  artist,
  appUser,
  listenEntry,
  listenEntryHighlight,
  recording,
  releaseGroup,
  userFollow,
} from "@/db/schema";
import { ApiError } from "@/lib/api/errors";
import type { SocialTargetType } from "@/lib/api/schemas/common";
import { PRIMARY_ARTIST_ID_SQL, PRIMARY_ARTIST_SQL, RECORDING_COVER_SQL } from "@/services/feed/feed";
import { getProfileByUsername } from "@/services/social/profiles";
import { removeWantToListenEntryForTarget } from "@/services/want-to-listen/want-to-listen";
import {
  DIARY_BODY_MAX,
  type DiaryAudience,
  type ListenContext,
  type ListenReaction,
} from "./types";
import { audiencesForProfile } from "./visibility";
import { resolveNewContentAudience } from "@/services/social/default-audience";

// Tope de entradas de diario destacadas por usuario (spec `listen-diary`,
// "Destacar una entrada del diario"). Paridad con `RATING_HIGHLIGHT_MAX` — 6,
// sin relación funcional entre ellos.
const LISTEN_ENTRY_HIGHLIGHT_MAX = 6;

type TargetColumn = "artistId" | "releaseGroupId" | "recordingId";

const targetColumns: Record<SocialTargetType, TargetColumn> = {
  artist: "artistId",
  "release-group": "releaseGroupId",
  recording: "recordingId",
};

export type DiaryTarget = { type: SocialTargetType; id: string; column: TargetColumn };

export interface DiaryTargetInfo {
  type: SocialTargetType;
  id: string;
  title: string;
  subtitle: string | null;
  // Id del artista acreditado como principal, para enlazar `subtitle` a su
  // página (openspec: redesign-diary-row, extendiendo add-feed-artist-link al
  // diario propio) — null para objetivos de tipo artista (el título ya
  // enlaza ahí) o cuando no hay artista acreditado.
  artistId: string | null;
  coverThumbUrl: string | null;
}

export interface DiaryEntry {
  id: string;
  listenContext: ListenContext;
  body: string | null;
  reaction: ListenReaction | null;
  audience: DiaryAudience;
  createdAt: string;
  target: DiaryTargetInfo;
  /** Destacada (spec `listen-diary`, "Destacar una entrada del diario") — visible
   * más allá de su audiencia normal. `false` cuando la fila no trae el join
   * (p. ej. el feed, que no participa de este concepto). */
  isHighlighted: boolean;
  /** Si el objetivo está en Want to Listen del dueño de la entrada (openspec:
   * redesign-diary-page, D4). Solo lo traen las lecturas del diario propio. */
  inWantToListen?: boolean;
}

export interface UpdateListenEntryChanges {
  listenContext?: ListenContext;
  body?: string | null;
  reaction?: ListenReaction | null;
  audience?: DiaryAudience;
}

// Filtros combinables de `listMyDiary` — cada campo es independiente y opcional.
// `reaction: "none"` es un valor explícito ("solo sin reacción"), distinto de omitir
// el filtro por completo (`undefined`, "cualquier reacción o ninguna"). `month` sin
// `year` no tiene un objetivo único ("¿de qué año?") — `listMyDiary` lo rechaza
// (openspec: add-diary-date-navigation).
export interface DiaryFilters {
  q?: string;
  context?: ListenContext;
  reaction?: ListenReaction | "none";
  /** Tipo de objetivo (openspec: redesign-diary-page, D6). */
  type?: SocialTargetType;
  audience?: DiaryAudience;
  year?: number;
  month?: number;
  /** Zona horaria IANA en la que se cuentan `year`/`month` (openspec:
   * redesign-diary-page, D1). Sin ella, UTC. No acota por sí sola. */
  timeZone?: string;
}

export interface DiaryMonthBucket {
  year: number;
  month: number; // 1-12
}

function targetWhereFor(column: TargetColumn, id: string): SQL {
  return eq(
    { artistId: listenEntry.artistId, releaseGroupId: listenEntry.releaseGroupId, recordingId: listenEntry.recordingId }[
      column
    ],
    id,
  );
}

function targetValues(target: DiaryTarget) {
  return {
    artistId: target.type === "artist" ? target.id : null,
    releaseGroupId: target.type === "release-group" ? target.id : null,
    recordingId: target.type === "recording" ? target.id : null,
  };
}

// Valida que el objetivo exista antes de insertar: es un prerrequisito de
// integridad referencial aunque la FK ya lo garantice, para dar un 404 con
// código propio (DIARY_TARGET_INVALID) en lugar de un error genérico de FK.
export async function resolveDiaryTarget(type: SocialTargetType, id: string): Promise<DiaryTarget> {
  const table = type === "artist" ? artist : type === "release-group" ? releaseGroup : recording;
  const [found] = await db.select({ id: table.id }).from(table).where(eq(table.id, id)).limit(1);
  if (!found) throw new ApiError("DIARY_TARGET_INVALID", 404, "El objetivo de la escucha no existe");
  return { type, id, column: targetColumns[type] };
}

export async function createListenEntry(target: DiaryTarget, userId: string): Promise<DiaryEntry> {
  // Inferencia del contexto: primera escucha del usuario sobre el objetivo →
  // first_listen; en adelante → relisten. El usuario puede corregirlo luego.
  const [existing] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(listenEntry)
    .where(and(eq(listenEntry.userId, userId), targetWhereFor(target.column, target.id)));
  const context: ListenContext = (existing?.count ?? 0) === 0 ? "first_listen" : "relisten";

  // Un registro rápido no expresa intención de compartir: sin preferencia del
  // usuario nace `private` (openspec: deepen-listening-diary, D1). Sube a
  // `followers` cuando gana una impresión o una reacción, salvo elección
  // explícita — eso lo decide el formulario de ampliar. Si el usuario eligió una
  // audiencia por defecto para el contenido nuevo, esa elección explícita manda
  // (spec default-audience). La columna conserva su default para no acoplar el
  // criterio de producto al esquema.
  const [created] = await db
    .insert(listenEntry)
    .values({
      ...targetValues(target),
      userId,
      listenContext: context,
      audience: await resolveNewContentAudience(userId, "diary"),
    })
    .returning();
  if (!created) throw new ApiError("INTERNAL_ERROR", 500, "No se pudo registrar la escucha");

  // La intención de Want to Listen ya se cumplió: registrar la escucha retira
  // la entrada correspondiente, si existe (openspec: add-want-to-listen).
  await removeWantToListenEntryForTarget(target, userId);

  return getOwnedEntry(created.id, userId);
}

function normalizeBody(value: string | null): string | null {
  if (value === null) return null;
  const trimmed = value.trim();
  if (trimmed.length > DIARY_BODY_MAX) {
    throw new ApiError(
      "VALIDATION_ERROR",
      400,
      `La impresión no puede superar ${DIARY_BODY_MAX} caracteres`,
    );
  }
  return trimmed.length === 0 ? null : trimmed;
}

export async function updateListenEntry(
  id: string,
  userId: string,
  changes: UpdateListenEntryChanges,
): Promise<DiaryEntry> {
  const keys = Object.keys(changes) as Array<keyof UpdateListenEntryChanges>;
  if (keys.length === 0) {
    throw new ApiError("VALIDATION_ERROR", 400, "Debe indicarse al menos un campo a modificar");
  }

  const [existing] = await db
    .select({ id: listenEntry.id, userId: listenEntry.userId })
    .from(listenEntry)
    .where(eq(listenEntry.id, id))
    .limit(1);
  if (!existing) throw new ApiError("LISTEN_ENTRY_NOT_FOUND", 404, "La escucha no existe");
  if (existing.userId !== userId) {
    throw new ApiError("LISTEN_ENTRY_NOT_FOUND", 404, "La escucha no existe");
  }

  const set: Record<string, unknown> = {};
  if ("body" in changes) set.body = normalizeBody(changes.body ?? null);
  if ("reaction" in changes) set.reaction = changes.reaction ?? null;
  if ("listenContext" in changes) set.listenContext = changes.listenContext;
  if ("audience" in changes) set.audience = changes.audience;

  await db.update(listenEntry).set(set).where(eq(listenEntry.id, id));
  return getOwnedEntry(id, userId);
}

export async function deleteListenEntry(id: string, userId: string): Promise<void> {
  const deleted = await db
    .delete(listenEntry)
    .where(and(eq(listenEntry.id, id), eq(listenEntry.userId, userId)))
    .returning({ id: listenEntry.id });
  if (!deleted.length) throw new ApiError("LISTEN_ENTRY_NOT_FOUND", 404, "La escucha no existe");
}

export async function listMyDiary(
  userId: string,
  page = 1,
  pageSize = 20,
  filters?: DiaryFilters,
) {
  if (page < 1 || pageSize < 1 || pageSize > 50) {
    throw new ApiError("VALIDATION_ERROR", 400, "La paginación no es válida");
  }
  if (filters?.month && !filters?.year) {
    throw new ApiError("VALIDATION_ERROR", 400, "El filtro de mes requiere un año");
  }

  const conditions: SQL[] = [eq(listenEntry.userId, userId)];
  if (filters?.context) conditions.push(eq(listenEntry.listenContext, filters.context));
  if (filters?.reaction === "none") {
    conditions.push(isNull(listenEntry.reaction));
  } else if (filters?.reaction) {
    conditions.push(eq(listenEntry.reaction, filters.reaction));
  }
  if (filters?.audience) conditions.push(eq(listenEntry.audience, filters.audience));
  if (filters?.type) {
    // La columna del objetivo no nula dice el tipo (el CHECK garantiza una sola).
    conditions.push(isNotNull(listenEntry[targetColumns[filters.type]]));
  }
  if (filters?.year) {
    // Rango [inicio, fin) en la zona horaria del usuario (UTC sin ella): todo
    // el año, o solo el mes elegido dentro de él (con acarreo de año en
    // diciembre). Los límites los calcula Postgres con `make_timestamptz`, así
    // el filtro sigue comparando `created_at` contra un valor y usa el índice
    // `(user_id, created_at)` (openspec: redesign-diary-page, D1).
    const timeZone = filters.timeZone ?? "UTC";
    const startMonth = filters.month ?? 1;
    const [endYear, endMonth] = filters.month
      ? filters.month === 12
        ? [filters.year + 1, 1]
        : [filters.year, filters.month + 1]
      : [filters.year + 1, 1];
    conditions.push(
      sql`${listenEntry.createdAt} >= make_timestamptz(${filters.year}::int, ${startMonth}::int, 1, 0, 0, 0, ${timeZone}::text)`,
    );
    conditions.push(
      sql`${listenEntry.createdAt} < make_timestamptz(${endYear}::int, ${endMonth}::int, 1, 0, 0, 0, ${timeZone}::text)`,
    );
  }
  const q = filters?.q?.trim();
  if (q) {
    const pattern = `%${q}%`;
    // Además del título propio del objetivo, busca sobre el artista acreditado
    // de álbumes y canciones (subquery escalar, no join — no multiplica filas)
    // para que "Sabrina Carpenter" encuentre sus canciones y álbumes, no solo
    // las entradas cuyo objetivo es la artista misma.
    const searchCondition = or(
      ilike(artist.name, pattern),
      ilike(releaseGroup.title, pattern),
      ilike(recording.title, pattern),
      sql`${PRIMARY_ARTIST_SQL(listenEntry.releaseGroupId, listenEntry.recordingId)} ILIKE ${pattern}`,
    );
    if (searchCondition) conditions.push(searchCondition);
  }

  const rows = await selectEntries({ withWantToListen: true })
    .where(and(...conditions))
    .orderBy(desc(listenEntry.createdAt), desc(listenEntry.id))
    .limit(pageSize + 1)
    .offset((page - 1) * pageSize);

  return {
    entries: (await withArtistCovers(rows.slice(0, pageSize))).map(serializeEntry),
    page,
    pageSize,
    hasNext: rows.length > pageSize,
  };
}

/**
 * Pares año/mes calendario donde el usuario tiene al menos una escucha, del
 * más reciente al más antiguo — para poblar los filtros de Año/Mes del
 * diario con únicamente combinaciones que existen (openspec:
 * add-diary-date-navigation). Sin conteo: la Cronología tiene prohibido
 * mostrar cuántas escuchas hay por mes, y exponerlo acá invitaría a usarlo
 * tarde o temprano. Mismo patrón de "bucket vía SQL + groupBy" que
 * `listDecades` (`src/services/discovery/discovery.ts`), con
 * `extract(year/month from created_at)` en vez de un floor de década.
 */
export async function listMyDiaryMonths(userId: string, timeZone = "UTC"): Promise<DiaryMonthBucket[]> {
  // Año y mes en la zona horaria del usuario, la misma con la que filtra
  // `listMyDiary` y agrupa el cliente (openspec: redesign-diary-page, D1) —
  // sin `AT TIME ZONE`, `extract` usaría la zona de la sesión de Postgres.
  const localCreatedAt = sql`(${listenEntry.createdAt} AT TIME ZONE ${timeZone}::text)`;
  const yearExpr = sql`extract(year from ${localCreatedAt})`;
  const monthExpr = sql`extract(month from ${localCreatedAt})`;
  const rows = await db
    .select({
      year: sql<number>`${yearExpr}::int`,
      month: sql<number>`${monthExpr}::int`,
    })
    .from(listenEntry)
    .where(eq(listenEntry.userId, userId))
    // Por posición y no repitiendo la expresión: la zona viaja como parámetro y
    // Postgres no reconoce `$1` del SELECT y `$2` del GROUP BY como la misma
    // expresión (42803).
    .groupBy(sql`1`, sql`2`)
    .orderBy(sql`1 desc`, sql`2 desc`);
  return rows.map((row) => ({ year: Number(row.year), month: Number(row.month) }));
}

/**
 * Escuchas propias registradas de una canción concreta, para "tu historial"
 * en la página de detalle de canción (openspec: rebalance-catalog-detail-pages).
 * Orden cronológico inverso, sin paginación (una canción tiene pocas entradas).
 */
export async function listMyListensForRecording(
  userId: string,
  recordingId: string,
): Promise<DiaryEntry[]> {
  const rows = await selectEntries()
    .where(and(eq(listenEntry.userId, userId), eq(listenEntry.recordingId, recordingId)))
    .orderBy(desc(listenEntry.createdAt), desc(listenEntry.id));
  return (await withArtistCovers(rows)).map(serializeEntry);
}

/** Entrada del diario con autor (para el feed). */
export interface FeedEntry extends DiaryEntry {
  author: { id: string; username: string; displayName: string | null };
}

/**
 * Diario de un usuario visible para un lector, con paginación.
 * Devuelve lista vacía sin permiso (no revela si hay entradas).
 */
export async function listUserDiary(
  username: string,
  viewerId: string | null,
  page = 1,
  pageSize = 20,
) {
  if (page < 1 || pageSize < 1 || pageSize > 50) {
    throw new ApiError("VALIDATION_ERROR", 400, "La paginación no es válida");
  }

  const profile = await getProfileByUsername(username, viewerId);
  const audiences = audiencesForProfile(profile);

  // Sin acceso al perfil (privado sin autorización, o bloqueo): nada, ni
  // siquiera las entradas destacadas — la excepción de "destacada" aplica
  // sobre la matriz de audiencia, no sobre el requisito de acceso al perfil
  // (spec `diary-visibility`, "Perfil privado sin relación aprobada").
  if (audiences.length === 0) {
    return { entries: [], page, pageSize, hasNext: false, totalCount: 0 };
  }

  // Una entrada destacada es visible más allá de su audiencia normal (spec
  // `diary-visibility`, "Las entradas destacadas anulan la matriz de
  // visibilidad") — de ahí el OR contra `isHighlighted` además del filtro de
  // audiencia habitual.
  const visibleTo = and(
    eq(listenEntry.userId, profile.id),
    or(inArray(listenEntry.audience, audiences), eq(listenEntryHighlight.userId, profile.id)),
  );

  const [rows, [countRow]] = await Promise.all([
    selectEntries()
      .where(visibleTo)
      .orderBy(desc(listenEntry.createdAt), desc(listenEntry.id))
      .limit(pageSize + 1)
      .offset((page - 1) * pageSize),
    // Total visible para el encabezado del estante del perfil — mismo join
    // con los destacados que `selectEntries`, porque el filtro de arriba
    // referencia `listenEntryHighlight`.
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(listenEntry)
      .leftJoin(
        listenEntryHighlight,
        and(
          eq(listenEntryHighlight.listenEntryId, listenEntry.id),
          eq(listenEntryHighlight.userId, listenEntry.userId),
        ),
      )
      .where(visibleTo),
  ]);

  return {
    entries: (await withArtistCovers(rows.slice(0, pageSize))).map(serializeEntry),
    page,
    pageSize,
    hasNext: rows.length > pageSize,
    totalCount: countRow?.count ?? 0,
  };
}

/**
 * Destaca una entrada propia del diario, sin tocar su audiencia. Idempotente;
 * rechaza una séptima con `VALIDATION_ERROR` (spec `listen-diary`, "Destacar
 * una entrada del diario").
 */
export async function highlightListenEntry(userId: string, entryId: string): Promise<DiaryEntry> {
  const [existing] = await db
    .select({ id: listenEntry.id, userId: listenEntry.userId })
    .from(listenEntry)
    .where(eq(listenEntry.id, entryId))
    .limit(1);
  if (!existing || existing.userId !== userId) {
    throw new ApiError("LISTEN_ENTRY_NOT_FOUND", 404, "La escucha no existe");
  }

  const [alreadyHighlighted] = await db
    .select({ listenEntryId: listenEntryHighlight.listenEntryId })
    .from(listenEntryHighlight)
    .where(and(eq(listenEntryHighlight.userId, userId), eq(listenEntryHighlight.listenEntryId, entryId)))
    .limit(1);

  if (!alreadyHighlighted) {
    const [countRow] = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(listenEntryHighlight)
      .where(eq(listenEntryHighlight.userId, userId));
    if ((countRow?.n ?? 0) >= LISTEN_ENTRY_HIGHLIGHT_MAX) {
      throw new ApiError(
        "VALIDATION_ERROR",
        400,
        `Máximo ${LISTEN_ENTRY_HIGHLIGHT_MAX} entradas destacadas`,
      );
    }
    await db.insert(listenEntryHighlight).values({ userId, listenEntryId: entryId });
  }

  return getOwnedEntry(entryId, userId);
}

/** Quita el destacado de una entrada propia del diario. Idempotente. */
export async function unhighlightListenEntry(userId: string, entryId: string): Promise<DiaryEntry> {
  await db
    .delete(listenEntryHighlight)
    .where(and(eq(listenEntryHighlight.userId, userId), eq(listenEntryHighlight.listenEntryId, entryId)));
  return getOwnedEntry(entryId, userId);
}

/**
 * Feed de escuchas de usuarios seguidos por el lector.
 * Solo incluye entradas visibles según audiencia y sin bloqueo.
 */
export async function listFeed(viewerId: string, page = 1, pageSize = 20) {
  if (page < 1 || pageSize < 1 || pageSize > 50) {
    throw new ApiError("VALIDATION_ERROR", 400, "La paginación no es válida");
  }

  const followed = await db
    .select({ followedId: userFollow.followedId })
    .from(userFollow)
    .where(and(eq(userFollow.followerId, viewerId), eq(userFollow.status, "accepted")));

  if (followed.length === 0) {
    return { entries: [], page, pageSize, hasNext: false };
  }

  const followedIds = followed.map((r) => r.followedId);

  const rows = await db
    .select({
      id: listenEntry.id,
      listenContext: listenEntry.listenContext,
      body: listenEntry.body,
      reaction: listenEntry.reaction,
      audience: listenEntry.audience,
      createdAt: listenEntry.createdAt,
      artistId: listenEntry.artistId,
      releaseGroupId: listenEntry.releaseGroupId,
      recordingId: listenEntry.recordingId,
      artistName: artist.name,
      releaseTitle: releaseGroup.title,
      releaseCover: releaseGroup.coverThumbUrl,
      recordingTitle: recording.title,
      authorId: listenEntry.userId,
      authorUsername: appUser.username,
      authorDisplayName: appUser.displayName,
    })
    .from(listenEntry)
    .leftJoin(artist, eq(listenEntry.artistId, artist.id))
    .leftJoin(releaseGroup, eq(listenEntry.releaseGroupId, releaseGroup.id))
    .leftJoin(recording, eq(listenEntry.recordingId, recording.id))
    .leftJoin(appUser, eq(listenEntry.userId, appUser.id))
    .where(
      and(
        inArray(listenEntry.userId, followedIds),
        inArray(listenEntry.audience, ["followers", "public"]),
        sql`NOT EXISTS (
          SELECT 1 FROM user_block b
          WHERE (b.blocker_id = ${viewerId} AND b.blocked_id = ${listenEntry.userId})
             OR (b.blocker_id = ${listenEntry.userId} AND b.blocked_id = ${viewerId})
        )`,
      ),
    )
    .orderBy(desc(listenEntry.createdAt), desc(listenEntry.id))
    .limit(pageSize + 1)
    .offset((page - 1) * pageSize);

  return {
    entries: rows.slice(0, pageSize).map(serializeFeedEntry),
    page,
    pageSize,
    hasNext: rows.length > pageSize,
  };
}

async function getOwnedEntry(id: string, userId: string): Promise<DiaryEntry> {
  const rows = await selectEntries({ withWantToListen: true })
    .where(and(eq(listenEntry.id, id), eq(listenEntry.userId, userId)))
    .limit(1);
  const row = rows[0];
  if (!row) throw new ApiError("LISTEN_ENTRY_NOT_FOUND", 404, "La escucha no existe");
  return serializeEntry((await withArtistCovers([row]))[0]!);
}

// Si el objetivo de la escucha está en Want to Listen de su propio autor
// (openspec: redesign-diary-page, D4), para rotular la opción del menú de la
// fila. Solo para el diario propio: en el diario de un perfil revelaría a
// quien visita los pendientes del dueño. Las canciones no entran en Want to
// Listen, así que para ellas nunca hay fila que coincida. Correlación con el
// nombre de tabla literal: un `${listenEntry.userId}` interpolado puede salir
// sin calificar ("user_id") y resolverse contra `w`, que tiene las mismas
// columnas, dando siempre verdadero.
const IN_WANT_TO_LISTEN_SQL = sql<boolean>`EXISTS (
  SELECT 1 FROM want_to_listen_entry w
  WHERE w.user_id = "listen_entry"."user_id"
    AND (
      w.artist_id = "listen_entry"."artist_id"
      OR w.release_group_id = "listen_entry"."release_group_id"
    )
)`;

function selectEntries({ withWantToListen = false }: { withWantToListen?: boolean } = {}) {
  return db
    .select({
      ...(withWantToListen ? { inWantToListen: IN_WANT_TO_LISTEN_SQL } : {}),
      id: listenEntry.id,
      listenContext: listenEntry.listenContext,
      body: listenEntry.body,
      reaction: listenEntry.reaction,
      audience: listenEntry.audience,
      createdAt: listenEntry.createdAt,
      artistId: listenEntry.artistId,
      releaseGroupId: listenEntry.releaseGroupId,
      recordingId: listenEntry.recordingId,
      artistName: artist.name,
      // Imagen por tipo de objetivo (openspec: redesign-diary-page, D2): foto
      // del artista y, para una canción, la carátula de un álbum que la contiene.
      // Una foto retirada a pedido no se lee: sin ella, la carátula de respaldo (`withArtistCovers`).
      artistPhoto: sql<string | null>`case when ${artist.photoBlockedAt} is null then ${artist.photoUrl} end`,
      creditedArtist: PRIMARY_ARTIST_SQL(listenEntry.releaseGroupId, listenEntry.recordingId),
      creditedArtistId: PRIMARY_ARTIST_ID_SQL(listenEntry.releaseGroupId, listenEntry.recordingId),
      releaseTitle: releaseGroup.title,
      releaseCover: releaseGroup.coverThumbUrl,
      recordingTitle: recording.title,
      recordingCover: RECORDING_COVER_SQL(listenEntry.recordingId),
      isHighlighted: sql<boolean>`${listenEntryHighlight.userId} IS NOT NULL`,
    })
    .from(listenEntry)
    .leftJoin(artist, eq(listenEntry.artistId, artist.id))
    .leftJoin(releaseGroup, eq(listenEntry.releaseGroupId, releaseGroup.id))
    .leftJoin(recording, eq(listenEntry.recordingId, recording.id))
    .leftJoin(
      listenEntryHighlight,
      and(
        eq(listenEntryHighlight.listenEntryId, listenEntry.id),
        eq(listenEntryHighlight.userId, listenEntry.userId),
      ),
    );
}

function serializeEntry(row: {
  id: string;
  listenContext: string;
  body: string | null;
  reaction: string | null;
  audience: string;
  createdAt: Date;
  artistId: string | null;
  releaseGroupId: string | null;
  recordingId: string | null;
  artistName: string | null;
  artistPhoto?: string | null;
  /** Carátula de respaldo de un artista sin foto (`withArtistCovers`). */
  artistCover?: string | null;
  creditedArtist?: string | null;
  creditedArtistId?: string | null;
  releaseTitle: string | null;
  releaseCover: string | null;
  recordingTitle: string | null;
  recordingCover?: string | null;
  isHighlighted?: boolean;
  inWantToListen?: boolean;
}): DiaryEntry {
  let target: DiaryTargetInfo;
  if (row.artistId) {
    const useCover = !row.artistPhoto && Boolean(row.artistCover);
    target = {
      type: "artist",
      id: row.artistId,
      title: row.artistName ?? "",
      subtitle: null,
      artistId: null,
      coverThumbUrl: row.artistPhoto ?? row.artistCover ?? null,
      ...(useCover ? { imageKind: "cover" as const } : {}),
    };
  } else if (row.releaseGroupId) {
    target = { type: "release-group", id: row.releaseGroupId, title: row.releaseTitle ?? "", subtitle: row.creditedArtist ?? null, artistId: row.creditedArtistId ?? null, coverThumbUrl: row.releaseCover };
  } else {
    target = { type: "recording", id: row.recordingId ?? "", title: row.recordingTitle ?? "", subtitle: row.creditedArtist ?? null, artistId: row.creditedArtistId ?? null, coverThumbUrl: row.recordingCover ?? null };
  }
  return {
    id: row.id,
    listenContext: row.listenContext as ListenContext,
    body: row.body,
    reaction: row.reaction as ListenReaction | null,
    audience: row.audience as DiaryAudience,
    createdAt: row.createdAt.toISOString(),
    target,
    isHighlighted: row.isHighlighted ?? false,
    ...(row.inWantToListen !== undefined ? { inWantToListen: row.inWantToListen } : {}),
  };
}

function serializeFeedEntry(row: {
  id: string;
  listenContext: string;
  body: string | null;
  reaction: string | null;
  audience: string;
  createdAt: Date;
  artistId: string | null;
  releaseGroupId: string | null;
  recordingId: string | null;
  artistName: string | null;
  releaseTitle: string | null;
  releaseCover: string | null;
  recordingTitle: string | null;
  authorId: string;
  authorUsername: string | null;
  authorDisplayName: string | null;
}): FeedEntry {
  const entry = serializeEntry(row);
  return {
    ...entry,
    author: { id: row.authorId, username: row.authorUsername ?? "", displayName: row.authorDisplayName },
  };
}

// La independencia con la valoración vigente es una regla de negocio
// crítica: ninguna mutación del diario debe tocar la tabla de valoración.
// Este módulo no la importa ni escribe en ella; los tests de 6.2 lo
// verifican estructuralmente.