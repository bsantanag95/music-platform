// Enfrentamientos directos (openspec: add-tournaments-phase1, ADR 0082). Un duelo por par sin orden: el servicio
// ordena los ids (forma canónica `a_ref < b_ref`) y la base impide el duplicado. Un voto por cuenta y duelo; el
// reparto solo lo recibe quien ya votó. Los partidos de liga (0116, ADR 0085) también son duelos: `kind = 'league'`, se votan solo
// con su jornada abierta y muestran el reparto al cerrar; no cuentan como el enfrentamiento directo del par ni entran en los listados.
// Lo mismo los cruces de un torneo en vivo (0117, ADR 0086), `kind = 'live'`, con la ventana de su ronda.

import { and, desc, eq, inArray, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { artist, duel, duelSkip, duelVote, recording, releaseGroup } from "@/db/schema";
import { ApiError } from "@/lib/api/errors";
import { albumHref, artistHref, songHref } from "@/lib/catalog-links";
import { pgConstraintName } from "@/db/errors";
import { DUEL_LIMITS, DUEL_SIDE_COLUMNS, canonicalPair, duelResults, duelSideColor, nameInitials, type DuelEntityType, type DuelKind, type DuelSide } from "@/lib/duels";
import { consumeAuthAttempt } from "@/services/auth/rate-limit";
import { resolveArtistPortraitCovers } from "@/services/catalog/artist-portrait-covers";
import { resolvePrimaryArtists, slugArtistName } from "@/services/catalog/primary-artists";
import { closeDueMatchesForDuel } from "@/services/leagues/close";
import { closeDueRoundsForDuel } from "@/services/live/close";
import { listenLinksOfDuels, type ListenLinkView } from "@/services/listen-links/read";

/** Un lado del duelo como lo muestran la página y la imagen. */
export interface DuelSideView {
  id: string;
  name: string;
  /** Artista principal del disco o la canción; `null` en un duelo de artistas. */
  artistName: string | null;
  href: string;
  /** Foto de Commons con crédito completo (artista) o carátula de 250 px (disco, canción); `null` sin imagen. */
  imageUrl: string | null;
  /** Crédito de la foto de un artista, con su archivo y su licencia en Commons; `null` sin foto o en discos y canciones. */
  imageCredit: { author: string; license: string; sourceUrl: string | null; licenseUrl: string | null } | null;
  /**
   * Qué es `imageUrl`: una foto (llena el lado, con crédito) o una carátula (a su tamaño de miniatura, nunca ampliada). Un disco o una
   * canción siempre es `cover`; un artista sin foto con carátula propia también (add-artist-portrait-fallback); sin imagen, el de su tipo.
   */
  imageKind: "photo" | "cover";
  initials: string;
  color: string;
}

/** Ventana de voto de un partido de liga o un cruce en vivo: antes de abrir, abierto o cerrado. */
export type DuelWindowState = "upcoming" | "open" | "closed";

export interface DuelView {
  id: string;
  entityType: DuelEntityType;
  kind: DuelKind;
  /** Solo en los partidos de liga y los cruces en vivo; `null` en un duelo directo, que se vota siempre. */
  window: { opensAt: string; closesAt: string; state: DuelWindowState } | null;
  a: DuelSideView;
  b: DuelSideView;
  /** El enlace «Escuchar» que puso quien creó la liga o el torneo en vivo (ADR 0091); en un duelo directo, siempre `null`. */
  listen: { a: ListenLinkView | null; b: ListenLinkView | null };
  totalVotes: number;
  /** El voto de quien mira; `null` sin sesión o sin voto. */
  viewerSide: DuelSide | null;
  /** Reparto, solo para quien ya votó (D4); en un partido de liga cerrado, para todos y con los votos congelados. */
  results: { a: { votes: number; percent: number }; b: { votes: number; percent: number } } | null;
  createdAt: string;
}

/** Comprueba que todas las entidades existen. `INVALID_TARGET` (404) si falta alguna. */
export async function assertEntitiesExist(entityType: DuelEntityType, ids: readonly string[]) {
  const table = entityType === "artist" ? artist : entityType === "release-group" ? releaseGroup : recording;
  const rows = await db.select({ id: table.id }).from(table).where(inArray(table.id, [...ids]));
  if (rows.length !== new Set(ids).size) throw new ApiError("INVALID_TARGET", 404, "El objetivo no existe");
}

async function findDuelId(entityType: DuelEntityType, a: string, b: string): Promise<string | null> {
  const [row] = await db
    .select({ id: duel.id })
    .from(duel)
    .where(and(eq(duel.kind, "direct"), eq(duel.entityType, entityType), eq(duel.aRef, a), eq(duel.bRef, b)))
    .limit(1);
  return row?.id ?? null;
}

/**
 * Crea el duelo entre `first` y `second` o devuelve el existente (`created: false`). El llamador ya verificó sesión y
 * suspensión social. Dos creaciones simultáneas del mismo par devuelven el mismo id: la segunda choca con el índice
 * único (`ON CONFLICT DO NOTHING`) y relee.
 */
export async function createDuel(
  userId: string,
  input: { entityType: DuelEntityType; first: string; second: string },
): Promise<{ id: string; created: boolean }> {
  if (input.first === input.second) throw new ApiError("VALIDATION_ERROR", 400, "Un duelo necesita dos objetos distintos");
  const [a, b] = canonicalPair(input.first, input.second);
  const existing = await findDuelId(input.entityType, a, b);
  if (existing) return { id: existing, created: false };

  if (!(await consumeAuthAttempt([`duel-create:user:${userId}`], DUEL_LIMITS.create))) {
    throw new ApiError("RATE_LIMITED", 429, "Creaste muchos duelos hoy. Probá mañana");
  }
  await assertEntitiesExist(input.entityType, [a, b]);
  const keys = DUEL_SIDE_COLUMNS[input.entityType];
  const values: typeof duel.$inferInsert = { entityType: input.entityType, createdBy: userId, [keys.a]: a, [keys.b]: b };
  const [inserted] = await db.insert(duel).values(values).onConflictDoNothing().returning({ id: duel.id });
  if (inserted) return { id: inserted.id, created: true };
  const raced = await findDuelId(input.entityType, a, b);
  if (!raced) throw new ApiError("INTERNAL_ERROR", 500, "No se pudo crear el duelo");
  return { id: raced, created: false };
}

/**
 * Los lados de varios duelos del mismo tipo, en lote (una consulta por tabla, nunca una por duelo). También los participantes de
 * un torneo: nombre, artista principal, enlace e imagen salen de aquí.
 */
export async function resolveSides(entityType: DuelEntityType, ids: string[]): Promise<Map<string, DuelSideView>> {
  const unique = [...new Set(ids)];
  const sides = new Map<string, DuelSideView>();
  if (unique.length === 0) return sides;
  const base = (id: string, name: string) => ({ id, name, initials: nameInitials(name), color: duelSideColor(id) });

  if (entityType === "artist") {
    const rows = await db
      .select({ id: artist.id, name: artist.name, photoUrl: artist.photoUrl, photoAuthor: artist.photoAuthor, photoLicense: artist.photoLicense, photoLicenseUrl: artist.photoLicenseUrl, photoSourceUrl: artist.photoSourceUrl, photoBlockedAt: artist.photoBlockedAt })
      .from(artist)
      .where(inArray(artist.id, unique));
    // La foto solo con crédito completo y sin retirar (ADR 0021); sin ella, la carátula que representa al artista (la misma regla
    // que su retrato, add-artist-portrait-fallback) y, sin carátulas, las iniciales.
    const hasPhoto = (row: (typeof rows)[number]) => Boolean(row.photoUrl && row.photoAuthor && row.photoLicense && !row.photoBlockedAt);
    const covers = await resolveArtistPortraitCovers(rows.filter((row) => !hasPhoto(row)).map((row) => row.id));
    for (const row of rows) {
      const photo = hasPhoto(row);
      const cover = photo ? undefined : covers.get(row.id);
      sides.set(row.id, {
        ...base(row.id, row.name),
        artistName: null,
        href: artistHref(row.name, row.id),
        imageUrl: photo ? row.photoUrl : (cover?.thumbUrl ?? null),
        imageCredit: photo ? { author: row.photoAuthor!, license: row.photoLicense!, sourceUrl: row.photoSourceUrl, licenseUrl: row.photoLicenseUrl } : null,
        imageKind: cover ? "cover" : "photo",
      });
    }
    return sides;
  }

  if (entityType === "release-group") {
    const [rows, primary] = await Promise.all([
      db
        .select({ id: releaseGroup.id, title: releaseGroup.title, coverThumbUrl: releaseGroup.coverThumbUrl, coverBlockedAt: releaseGroup.coverBlockedAt })
        .from(releaseGroup)
        .where(inArray(releaseGroup.id, unique)),
      resolvePrimaryArtists({ releaseGroupIds: unique }),
    ]);
    for (const row of rows) {
      const ref = primary.releaseGroups.get(row.id);
      sides.set(row.id, {
        ...base(row.id, row.title),
        artistName: ref?.name ?? null,
        href: albumHref(slugArtistName(ref), row.title, row.id),
        imageUrl: row.coverBlockedAt ? null : row.coverThumbUrl,
        imageCredit: null,
        imageKind: "cover",
      });
    }
    return sides;
  }

  const [rows, primary] = await Promise.all([
    db
      .select({
        id: recording.id,
        title: recording.title,
        // Carátula del primer disco con carátula que contiene la grabación (la misma regla que el feed), sin las retiradas.
        // La columna va calificada a mano: dentro de un `sql` drizzle escribe `"id"` a secas, ambiguo con las tablas de la subconsulta.
        coverThumbUrl: sql<string | null>`(
          SELECT rg.cover_thumb_url FROM track t
          JOIN release r ON r.id = t.release_id
          JOIN release_group rg ON rg.id = r.release_group_id
          WHERE t.recording_id = "recording"."id" AND rg.cover_thumb_url IS NOT NULL AND rg.cover_blocked_at IS NULL
          ORDER BY rg.created_at, rg.id
          LIMIT 1
        )`,
      })
      .from(recording)
      .where(inArray(recording.id, unique)),
    resolvePrimaryArtists({ recordingIds: unique }),
  ]);
  for (const row of rows) {
    const ref = primary.recordings.get(row.id);
    sides.set(row.id, {
      ...base(row.id, row.title),
      artistName: ref?.name ?? null,
      href: songHref(slugArtistName(ref), row.title, row.id),
      imageUrl: row.coverThumbUrl,
      imageCredit: null,
      imageKind: "cover",
    });
  }
  return sides;
}

/** Un duelo para su página, su API y su imagen. `null` si no existe. */
export function duelWindowState(opensAt: Date, closesAt: Date, now = Date.now()): DuelWindowState {
  if (now < opensAt.getTime()) return "upcoming";
  return now < closesAt.getTime() ? "open" : "closed";
}

export async function getDuel(id: string, viewerId: string | null = null): Promise<DuelView | null> {
  const [head] = await db.select({ kind: duel.kind, closesAt: duel.closesAt }).from(duel).where(eq(duel.id, id)).limit(1);
  if (!head) return null;
  // Partido vencido: se cierra antes de leer, para mostrar el resultado congelado (cierre perezoso, ADR 0085 y 0086).
  if (head.closesAt && head.closesAt.getTime() <= Date.now()) {
    if (head.kind === "league") await closeDueMatchesForDuel(id);
    else if (head.kind === "live") await closeDueRoundsForDuel(id);
  }
  return (await readDuels([id], viewerId))[0] ?? null;
}

/**
 * Varios duelos completos en el orden pedido, en lote (la tanda de Torneos, redesign-tournaments-home-phase1): una consulta más una por
 * tipo para los lados. Pensado para duelos directos: no cierra partidos vencidos, como sí hace `getDuel`.
 */
export async function getDuels(ids: string[], viewerId: string | null = null): Promise<DuelView[]> {
  return readDuels(ids, viewerId);
}

async function readDuels(ids: string[], viewerId: string | null): Promise<DuelView[]> {
  if (ids.length === 0) return [];
  const rows = await db
    .select({
      id: duel.id,
      entityType: duel.entityType,
      kind: duel.kind,
      opensAt: duel.opensAt,
      closesAt: duel.closesAt,
      aRef: duel.aRef,
      bRef: duel.bRef,
      createdAt: duel.createdAt,
      // Un partido cerrado cuenta sus votos congelados, no los de ahora (una cuenta borrada después no cambia el resultado).
      votesA: sql<number>`COALESCE(
        (SELECT m.votes_a FROM league_match m WHERE m.duel_id = "duel"."id" AND m.closed_at IS NOT NULL),
        (SELECT m.votes_a FROM live_match m WHERE m.duel_id = "duel"."id" AND m.closed_at IS NOT NULL),
        (SELECT count(*)::int FROM duel_vote v WHERE v.duel_id = "duel"."id" AND v.side = 'a'))`,
      votesB: sql<number>`COALESCE(
        (SELECT m.votes_b FROM league_match m WHERE m.duel_id = "duel"."id" AND m.closed_at IS NOT NULL),
        (SELECT m.votes_b FROM live_match m WHERE m.duel_id = "duel"."id" AND m.closed_at IS NOT NULL),
        (SELECT count(*)::int FROM duel_vote v WHERE v.duel_id = "duel"."id" AND v.side = 'b'))`,
      viewerSide: viewerId
        ? sql<DuelSide | null>`(SELECT v.side FROM duel_vote v WHERE v.duel_id = "duel"."id" AND v.user_id = ${viewerId})`
        : sql<DuelSide | null>`NULL::text`,
    })
    .from(duel)
    .where(inArray(duel.id, ids));
  const [sides, links] = await Promise.all([
    resolveSidesByType(rows),
    listenLinksOfDuels(rows.filter((row) => row.kind !== "direct").map((row) => row.id)),
  ]);
  const views = new Map(rows.flatMap((row) => {
    const a = sides.get(row.aRef ?? "");
    const b = sides.get(row.bRef ?? "");
    if (!a || !b) return [];
    const listen = { a: links.get(`${row.id}:${a.id}`) ?? null, b: links.get(`${row.id}:${b.id}`) ?? null };
    return [[row.id, toDuelView(row, a, b, listen)] as const];
  }));
  return ids.flatMap((id) => views.get(id) ?? []);
}

/** Los lados de duelos de tipos distintos: una consulta por tipo. Los ids son uuid, así que no chocan entre tipos. */
async function resolveSidesByType(rows: { entityType: DuelEntityType; aRef: string | null; bRef: string | null }[]): Promise<Map<string, DuelSideView>> {
  const byType = new Map<DuelEntityType, string[]>();
  for (const row of rows) {
    byType.set(row.entityType, [...(byType.get(row.entityType) ?? []), ...[row.aRef, row.bRef].filter((id): id is string => Boolean(id))]);
  }
  const resolved = await Promise.all([...byType].map(([type, ids]) => resolveSides(type, ids)));
  return new Map(resolved.flatMap((sides) => [...sides]));
}

interface DuelRowView {
  id: string;
  entityType: DuelEntityType;
  kind: DuelKind;
  opensAt: Date | null;
  closesAt: Date | null;
  createdAt: Date;
  votesA: number;
  votesB: number;
  viewerSide: DuelSide | null;
}

function toDuelView(row: DuelRowView, a: DuelSideView, b: DuelSideView, listen: DuelView["listen"]): DuelView {
  const window =
    row.kind !== "direct" && row.opensAt && row.closesAt
      ? { opensAt: row.opensAt.toISOString(), closesAt: row.closesAt.toISOString(), state: duelWindowState(row.opensAt, row.closesAt) }
      : null;
  return {
    id: row.id,
    entityType: row.entityType,
    kind: row.kind,
    window,
    a,
    b,
    listen,
    totalVotes: row.votesA + row.votesB,
    viewerSide: row.viewerSide,
    results: duelResults(row.votesA, row.votesB, row.viewerSide, window?.state === "closed"),
    createdAt: row.createdAt.toISOString(),
  };
}

/** Título «A vs B» de un duelo, para metadatos y comentarios. `null` si no existe. */
export async function getDuelTitle(id: string): Promise<{ id: string; title: string; a: string; b: string } | null> {
  const view = await getDuel(id);
  return view ? { id: view.id, title: `${view.a.name} vs ${view.b.name}`, a: view.a.name, b: view.b.name } : null;
}

/** El duelo existe y, si tiene ventana (liga o en vivo), está abierta (`DUEL_CLOSED`, 409, si no). */
async function assertDuelVotable(id: string) {
  const [row] = await db.select({ kind: duel.kind, opensAt: duel.opensAt, closesAt: duel.closesAt }).from(duel).where(eq(duel.id, id)).limit(1);
  if (!row) throw new ApiError("DUEL_NOT_FOUND", 404, "El duelo no existe");
  if (row.kind !== "direct" && (!row.opensAt || !row.closesAt || duelWindowState(row.opensAt, row.closesAt) !== "open")) {
    throw new ApiError("DUEL_CLOSED", 409, "La votación de este partido no está abierta");
  }
}

/** El trigger `trg_duel_vote_window` respalda la ventana en la base: si salta (cierre justo entre la comprobación y el voto), es `DUEL_CLOSED`. */
function asClosed(error: unknown): never {
  if (pgConstraintName(error) === "chk_duel_vote_window") throw new ApiError("DUEL_CLOSED", 409, "La votación de este partido no está abierta");
  throw error;
}

async function consumeVote(userId: string) {
  if (!(await consumeAuthAttempt([`duel-vote:user:${userId}`], DUEL_LIMITS.vote))) {
    throw new ApiError("RATE_LIMITED", 429, "Votaste mucho en poco tiempo. Probá en un rato");
  }
}

/** Vota (o cambia el voto) por un lado. El llamador ya verificó sesión y suspensión social. Nunca toca valoraciones. */
export async function castDuelVote(duelId: string, userId: string, side: DuelSide): Promise<DuelView> {
  await assertDuelVotable(duelId);
  await consumeVote(userId);
  await db
    .insert(duelVote)
    .values({ duelId, userId, side })
    .onConflictDoUpdate({ target: [duelVote.duelId, duelVote.userId], set: { side } })
    .catch(asClosed);
  // Votarlo deja sin efecto haberlo descartado: si retira el voto, vuelve a ofrecerse.
  await db.delete(duelSkip).where(and(eq(duelSkip.duelId, duelId), eq(duelSkip.userId, userId)));
  const view = await getDuel(duelId, userId);
  if (!view) throw new ApiError("DUEL_NOT_FOUND", 404, "El duelo no existe");
  return view;
}

/** Retira el voto propio (sin voto, no hace nada). En un partido de liga, solo con la jornada abierta. */
export async function withdrawDuelVote(duelId: string, userId: string): Promise<DuelView> {
  await assertDuelVotable(duelId);
  await consumeVote(userId);
  await db.delete(duelVote).where(and(eq(duelVote.duelId, duelId), eq(duelVote.userId, userId)));
  const view = await getDuel(duelId, userId);
  if (!view) throw new ApiError("DUEL_NOT_FOUND", 404, "El duelo no existe");
  return view;
}

/**
 * «No conozco a ninguno»: no vuelve a ofrecer este duelo para votar a esta cuenta (spec duels). Idempotente. Solo duelos directos: un
 * partido de liga o un cruce en vivo se ve en su jornada o su ronda.
 */
export async function skipDuel(duelId: string, userId: string): Promise<void> {
  const [row] = await db.select({ kind: duel.kind }).from(duel).where(eq(duel.id, duelId)).limit(1);
  if (!row) throw new ApiError("DUEL_NOT_FOUND", 404, "El duelo no existe");
  if (row.kind !== "direct") throw new ApiError("VALIDATION_ERROR", 400, "Solo se puede descartar un enfrentamiento directo");
  await consumeVote(userId);
  await db.insert(duelSkip).values({ duelId, userId }).onConflictDoNothing();
}

/** Un lado posible de un duelo (la creación muestra el lado fijado). `null` si la entidad no existe. */
export async function getDuelCandidate(entityType: DuelEntityType, id: string): Promise<DuelSideView | null> {
  return (await resolveSides(entityType, [id])).get(id) ?? null;
}

/** Un duelo de una entidad, como lo lista la sección "Torneos" del catálogo: el rival y los votos, el reparto solo si votó. */
export interface EntityDuel {
  id: string;
  rival: DuelSideView;
  totalVotes: number;
  viewerVoted: boolean;
  /** Porcentaje de la entidad, solo para quien votó (spec entity-tournaments-section). */
  percent: number | null;
}

/** Los duelos de una entidad, los más votados primero (spec entity-tournaments-section). Dos consultas, sin N+1. */
export async function listEntityDuels(entityType: DuelEntityType, entityId: string, viewerId: string | null, limit = 5): Promise<EntityDuel[]> {
  const votes = sql<number>`(SELECT count(*)::int FROM duel_vote v WHERE v.duel_id = "duel"."id")`;
  const rows = await db
    .select({
      id: duel.id,
      aRef: duel.aRef,
      bRef: duel.bRef,
      total: votes,
      votesA: sql<number>`(SELECT count(*)::int FROM duel_vote v WHERE v.duel_id = "duel"."id" AND v.side = 'a')`,
      viewerSide: viewerId
        ? sql<DuelSide | null>`(SELECT v.side FROM duel_vote v WHERE v.duel_id = "duel"."id" AND v.user_id = ${viewerId})`
        : sql<DuelSide | null>`NULL::text`,
    })
    .from(duel)
    .where(and(eq(duel.kind, "direct"), eq(duel.entityType, entityType), or(eq(duel.aRef, entityId), eq(duel.bRef, entityId))))
    .orderBy(desc(votes), desc(duel.createdAt), desc(duel.id))
    .limit(limit);
  const rivals = await resolveSides(
    entityType,
    rows.flatMap((row) => [row.aRef === entityId ? row.bRef : row.aRef].filter((id): id is string => Boolean(id))),
  );
  return rows.flatMap((row) => {
    const ownSide: DuelSide = row.aRef === entityId ? "a" : "b";
    const rival = rivals.get((ownSide === "a" ? row.bRef : row.aRef) ?? "");
    if (!rival) return [];
    const results = duelResults(row.votesA, row.total - row.votesA, row.viewerSide);
    return [{ id: row.id, rival, totalVotes: row.total, viewerVoted: row.viewerSide !== null, percent: results ? results[ownSide].percent : null }];
  });
}

/** Un duelo en un estante (Torneos, Inicio): los dos lados, el total y el voto de quien mira. */
export interface DuelListItem {
  id: string;
  entityType: DuelEntityType;
  a: DuelSideView;
  b: DuelSideView;
  totalVotes: number;
  viewerSide: DuelSide | null;
}

/** Ventana de "popular": los votos de los últimos días pesan antes que el total de siempre (spec play-hub). */
export const POPULAR_DUEL_WINDOW_DAYS = 7;

/**
 * Duelos populares (openspec: add-tournaments-phase3): primero por votos de los últimos 7 días, después por votos de siempre y por
 * los más nuevos. Con `unvotedBy`, sin los que esa cuenta ya votó o descartó. Una consulta más una por tipo de entidad para los lados.
 */
export async function listPopularDuels(limit: number, options: PopularDuelsQuery = {}): Promise<DuelListItem[]> {
  const rows = await readPopularDuels(limit, options);
  const sides = await resolveSidesByType(rows);
  return rows.flatMap((row) => {
    const a = sides.get(row.aRef ?? "");
    const b = sides.get(row.bRef ?? "");
    return a && b ? [{ id: row.id, entityType: row.entityType, a, b, totalVotes: row.total, viewerSide: row.viewerSide }] : [];
  });
}

/** Los mismos duelos que `listPopularDuels`, solo sus ids: para quien después los lee completos con `getDuels`. */
export async function listPopularDuelIds(limit: number, options: PopularDuelsQuery = {}): Promise<string[]> {
  return (await readPopularDuels(limit, options)).map((row) => row.id);
}

type PopularDuelsQuery = { viewerId?: string | null; unvotedBy?: string };

async function readPopularDuels(limit: number, options: PopularDuelsQuery) {
  const viewerId = options.viewerId ?? options.unvotedBy ?? null;
  const recent = sql<number>`(SELECT count(*)::int FROM duel_vote v WHERE v.duel_id = "duel"."id"
    AND v.created_at > now() - make_interval(days => ${POPULAR_DUEL_WINDOW_DAYS}))`;
  const total = sql<number>`(SELECT count(*)::int FROM duel_vote v WHERE v.duel_id = "duel"."id")`;
  return db
    .select({
      id: duel.id,
      entityType: duel.entityType,
      aRef: duel.aRef,
      bRef: duel.bRef,
      total,
      viewerSide: viewerId
        ? sql<DuelSide | null>`(SELECT v.side FROM duel_vote v WHERE v.duel_id = "duel"."id" AND v.user_id = ${viewerId})`
        : sql<DuelSide | null>`NULL::text`,
    })
    .from(duel)
    .where(
      and(
        // Solo duelos directos: los partidos de liga viven en su liga (ADR 0085).
        eq(duel.kind, "direct"),
        options.unvotedBy
          ? sql`NOT EXISTS (SELECT 1 FROM duel_vote v WHERE v.duel_id = "duel"."id" AND v.user_id = ${options.unvotedBy})
              AND NOT EXISTS (SELECT 1 FROM duel_skip s WHERE s.duel_id = "duel"."id" AND s.user_id = ${options.unvotedBy})`
          : undefined,
      ),
    )
    .orderBy(desc(recent), desc(total), desc(duel.createdAt), desc(duel.id))
    .limit(limit);
}
