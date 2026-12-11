// Enfrentamientos directos (openspec: add-tournaments-phase1, ADR 0082). Un duelo por par sin orden: el servicio
// ordena los ids (forma canónica `a_ref < b_ref`) y la base impide el duplicado. Un voto por cuenta y duelo; el
// reparto solo lo recibe quien ya votó.

import { and, desc, eq, inArray, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { artist, duel, duelVote, recording, releaseGroup } from "@/db/schema";
import { ApiError } from "@/lib/api/errors";
import { albumHref, artistHref, songHref } from "@/lib/catalog-links";
import { DUEL_LIMITS, canonicalPair, duelResults, duelSideColor, nameInitials, type DuelEntityType, type DuelSide } from "@/lib/duels";
import { consumeAuthAttempt } from "@/services/auth/rate-limit";
import { resolvePrimaryArtists, slugArtistName } from "@/services/catalog/primary-artists";

/** Un lado del duelo como lo muestran la página y la imagen. */
export interface DuelSideView {
  id: string;
  name: string;
  /** Artista principal del disco o la canción; `null` en un duelo de artistas. */
  artistName: string | null;
  href: string;
  /** Foto de Commons con crédito completo (artista) o carátula de 250 px (disco, canción); `null` sin imagen. */
  imageUrl: string | null;
  /** Crédito de la foto de un artista («autor, licencia»); `null` sin foto o en discos y canciones. */
  imageCredit: { author: string; license: string } | null;
  initials: string;
  color: string;
}

export interface DuelView {
  id: string;
  entityType: DuelEntityType;
  a: DuelSideView;
  b: DuelSideView;
  totalVotes: number;
  /** El voto de quien mira; `null` sin sesión o sin voto. */
  viewerSide: DuelSide | null;
  /** Reparto, solo para quien ya votó (D4). */
  results: { a: { votes: number; percent: number }; b: { votes: number; percent: number } } | null;
  createdAt: string;
}

/** Columnas de cada lado según el tipo del duelo. */
const SIDE_KEYS = {
  artist: { a: "aArtistId", b: "bArtistId" },
  "release-group": { a: "aReleaseGroupId", b: "bReleaseGroupId" },
  recording: { a: "aRecordingId", b: "bRecordingId" },
} as const satisfies Record<DuelEntityType, { a: keyof typeof duel.$inferInsert; b: keyof typeof duel.$inferInsert }>;

/** Comprueba que las dos entidades existen. `INVALID_TARGET` (404) si falta alguna. */
async function assertEntitiesExist(entityType: DuelEntityType, ids: [string, string]) {
  const table = entityType === "artist" ? artist : entityType === "release-group" ? releaseGroup : recording;
  const rows = await db.select({ id: table.id }).from(table).where(inArray(table.id, ids));
  if (rows.length !== 2) throw new ApiError("INVALID_TARGET", 404, "El objetivo no existe");
}

async function findDuelId(entityType: DuelEntityType, a: string, b: string): Promise<string | null> {
  const [row] = await db
    .select({ id: duel.id })
    .from(duel)
    .where(and(eq(duel.entityType, entityType), eq(duel.aRef, a), eq(duel.bRef, b)))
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
  const keys = SIDE_KEYS[input.entityType];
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
      .select({ id: artist.id, name: artist.name, photoUrl: artist.photoUrl, photoAuthor: artist.photoAuthor, photoLicense: artist.photoLicense, photoBlockedAt: artist.photoBlockedAt })
      .from(artist)
      .where(inArray(artist.id, unique));
    for (const row of rows) {
      // La foto solo con crédito completo y sin retirar (ADR 0021); si no, iniciales.
      const hasPhoto = Boolean(row.photoUrl && row.photoAuthor && row.photoLicense && !row.photoBlockedAt);
      sides.set(row.id, {
        ...base(row.id, row.name),
        artistName: null,
        href: artistHref(row.name, row.id),
        imageUrl: hasPhoto ? row.photoUrl : null,
        imageCredit: hasPhoto ? { author: row.photoAuthor!, license: row.photoLicense! } : null,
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
    });
  }
  return sides;
}

/** Un duelo para su página, su API y su imagen. `null` si no existe. */
export async function getDuel(id: string, viewerId: string | null = null): Promise<DuelView | null> {
  const [row] = await db
    .select({
      id: duel.id,
      entityType: duel.entityType,
      aRef: duel.aRef,
      bRef: duel.bRef,
      createdAt: duel.createdAt,
      votesA: sql<number>`(SELECT count(*)::int FROM duel_vote v WHERE v.duel_id = "duel"."id" AND v.side = 'a')`,
      votesB: sql<number>`(SELECT count(*)::int FROM duel_vote v WHERE v.duel_id = "duel"."id" AND v.side = 'b')`,
      viewerSide: viewerId
        ? sql<DuelSide | null>`(SELECT v.side FROM duel_vote v WHERE v.duel_id = "duel"."id" AND v.user_id = ${viewerId})`
        : sql<DuelSide | null>`NULL::text`,
    })
    .from(duel)
    .where(eq(duel.id, id))
    .limit(1);
  if (!row || !row.aRef || !row.bRef) return null;
  const sides = await resolveSides(row.entityType, [row.aRef, row.bRef]);
  const a = sides.get(row.aRef);
  const b = sides.get(row.bRef);
  if (!a || !b) return null;
  return {
    id: row.id,
    entityType: row.entityType,
    a,
    b,
    totalVotes: row.votesA + row.votesB,
    viewerSide: row.viewerSide,
    results: duelResults(row.votesA, row.votesB, row.viewerSide),
    createdAt: row.createdAt.toISOString(),
  };
}

/** Título «A vs B» de un duelo, para metadatos y comentarios. `null` si no existe. */
export async function getDuelTitle(id: string): Promise<{ id: string; title: string; a: string; b: string } | null> {
  const view = await getDuel(id);
  return view ? { id: view.id, title: `${view.a.name} vs ${view.b.name}`, a: view.a.name, b: view.b.name } : null;
}

async function assertDuelExists(id: string) {
  const [row] = await db.select({ id: duel.id }).from(duel).where(eq(duel.id, id)).limit(1);
  if (!row) throw new ApiError("DUEL_NOT_FOUND", 404, "El duelo no existe");
}

async function consumeVote(userId: string) {
  if (!(await consumeAuthAttempt([`duel-vote:user:${userId}`], DUEL_LIMITS.vote))) {
    throw new ApiError("RATE_LIMITED", 429, "Votaste mucho en poco tiempo. Probá en un rato");
  }
}

/** Vota (o cambia el voto) por un lado. El llamador ya verificó sesión y suspensión social. Nunca toca valoraciones. */
export async function castDuelVote(duelId: string, userId: string, side: DuelSide): Promise<DuelView> {
  await assertDuelExists(duelId);
  await consumeVote(userId);
  await db
    .insert(duelVote)
    .values({ duelId, userId, side })
    .onConflictDoUpdate({ target: [duelVote.duelId, duelVote.userId], set: { side } });
  const view = await getDuel(duelId, userId);
  if (!view) throw new ApiError("DUEL_NOT_FOUND", 404, "El duelo no existe");
  return view;
}

/** Retira el voto propio (sin voto, no hace nada). */
export async function withdrawDuelVote(duelId: string, userId: string): Promise<DuelView> {
  await assertDuelExists(duelId);
  await consumeVote(userId);
  await db.delete(duelVote).where(and(eq(duelVote.duelId, duelId), eq(duelVote.userId, userId)));
  const view = await getDuel(duelId, userId);
  if (!view) throw new ApiError("DUEL_NOT_FOUND", 404, "El duelo no existe");
  return view;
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
    .where(and(eq(duel.entityType, entityType), or(eq(duel.aRef, entityId), eq(duel.bRef, entityId))))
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

/** Un duelo en un estante (Jugar, Inicio): los dos lados, el total y el voto de quien mira. */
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
 * los más nuevos. Con `unvotedBy`, sin los que esa cuenta ya votó. Una consulta más una por tipo de entidad para los lados.
 */
export async function listPopularDuels(limit: number, options: { viewerId?: string | null; unvotedBy?: string } = {}): Promise<DuelListItem[]> {
  const viewerId = options.viewerId ?? options.unvotedBy ?? null;
  const recent = sql<number>`(SELECT count(*)::int FROM duel_vote v WHERE v.duel_id = "duel"."id"
    AND v.created_at > now() - make_interval(days => ${POPULAR_DUEL_WINDOW_DAYS}))`;
  const total = sql<number>`(SELECT count(*)::int FROM duel_vote v WHERE v.duel_id = "duel"."id")`;
  const rows = await db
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
      options.unvotedBy
        ? sql`NOT EXISTS (SELECT 1 FROM duel_vote v WHERE v.duel_id = "duel"."id" AND v.user_id = ${options.unvotedBy})`
        : undefined,
    )
    .orderBy(desc(recent), desc(total), desc(duel.createdAt), desc(duel.id))
    .limit(limit);
  const byType = new Map<DuelEntityType, string[]>();
  for (const row of rows) {
    const ids = byType.get(row.entityType) ?? [];
    ids.push(...[row.aRef, row.bRef].filter((id): id is string => Boolean(id)));
    byType.set(row.entityType, ids);
  }
  const sides = new Map<DuelEntityType, Map<string, DuelSideView>>();
  await Promise.all([...byType.entries()].map(async ([type, ids]) => sides.set(type, await resolveSides(type, ids))));
  return rows.flatMap((row) => {
    const a = sides.get(row.entityType)?.get(row.aRef ?? "");
    const b = sides.get(row.entityType)?.get(row.bRef ?? "");
    return a && b ? [{ id: row.id, entityType: row.entityType, a, b, totalVotes: row.total, viewerSide: row.viewerSide }] : [];
  });
}
