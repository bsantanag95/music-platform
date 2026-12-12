// Torneos en vivo (openspec add-tournaments-phase6, ADR 0086): eliminación directa pública que vota todo el mundo a la vez, ronda a ronda.
// Cada cruce es un duelo de tipo `live`; las rondas se cierran al leer (`close.ts`). Las reglas puras viven en `src/lib/live/rules.ts`.

import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { appUser, duel, duelVote, liveEntry, liveMatch, liveTournament } from "@/db/schema";
import { ApiError } from "@/lib/api/errors";
import { roundCount } from "@/lib/brackets/seed";
import { duelResults, type DuelEntityType, type DuelSide } from "@/lib/duels";
import type { ListingQuery } from "@/lib/listing";
import {
  LIVE_LIMITS,
  LIVE_SUSPICION,
  canCreateLive,
  isSuspicious,
  liveEnd,
  resolveStart,
  roundLengthMs,
  roundWindow,
  validateLiveShape,
  type LiveDecidedBy,
  type LiveRoundLength,
  type LiveStatus,
} from "@/lib/live/rules";
import { userHasPermission } from "@/services/auth/authorization";
import { assertEntitiesExist, duelWindowState, resolveSides, type DuelSideView, type DuelWindowState } from "@/services/duels/duels";
import { closeDueRounds, firstRoundPairs, insertRound } from "./close";

const ENTRY_COLUMN = { artist: "artistId", "release-group": "releaseGroupId", recording: "recordingId" } as const;

export interface CreateLiveInput {
  title: string;
  entityType: DuelEntityType;
  roundLength: LiveRoundLength;
  /** Inicio pedido (ISO); `null` para empezar ya. */
  startsAt: string | null;
  /** Participantes en orden de siembra. */
  entries: string[];
}

/** Si una cuenta puede crear torneos en vivo (decisión T8) y, si no, por qué. */
export interface LiveEligibility {
  editorial: boolean;
  reason: "age" | "limit" | null;
}

async function activeCount(reader: Pick<typeof db, "select">, userId: string): Promise<number> {
  const [row] = await reader
    .select({ count: sql<number>`count(*)::int` })
    .from(liveTournament)
    // Uno cuya final ya pasó no cuenta, aunque nadie lo haya leído para cerrarlo.
    .where(and(eq(liveTournament.ownerId, userId), eq(liveTournament.status, "active"), sql`${liveTournament.endsAt} > now()`));
  return row?.count ?? 0;
}

export async function getLiveEligibility(userId: string): Promise<LiveEligibility> {
  const [[account], editorial] = await Promise.all([
    db.select({ createdAt: appUser.createdAt }).from(appUser).where(eq(appUser.id, userId)).limit(1),
    userHasPermission(userId, "editorial.author"),
  ]);
  if (!account || !canCreateLive({ editorial, accountCreatedAt: account.createdAt }, new Date())) return { editorial, reason: "age" };
  if (!editorial && (await activeCount(db, userId)) >= LIVE_LIMITS.activePerOwner) return { editorial, reason: "limit" };
  return { editorial, reason: null };
}

/** Crea un torneo en vivo con los cruces de su primera ronda. El llamador verificó sesión y suspensión social. */
export async function createLive(userId: string, input: CreateLiveInput): Promise<{ id: string }> {
  const entries = input.entries.map((id) => id.toLowerCase());
  const problem = validateLiveShape({ title: input.title, entries });
  if (problem) throw new ApiError("VALIDATION_ERROR", 400, `El torneo no es válido (${problem})`);
  const startsAt = resolveStart(input.startsAt ? new Date(input.startsAt) : null, new Date());
  if (!startsAt) throw new ApiError("VALIDATION_ERROR", 400, "El inicio no es válido (start)");
  const eligibility = await getLiveEligibility(userId);
  if (eligibility.reason === "age") {
    throw new ApiError("LIVE_NOT_ELIGIBLE", 403, `Hacen falta ${LIVE_LIMITS.minAccountAgeDays} días de antigüedad`);
  }
  await assertEntitiesExist(input.entityType, entries);
  return db.transaction(async (tx) => {
    if (!eligibility.editorial) {
      // Dos altas a la vez de la misma cuenta se cuentan en orden.
      await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${`live-owner:${userId}`}, 0))`);
      if ((await activeCount(tx, userId)) >= LIVE_LIMITS.activePerOwner) {
        throw new ApiError("LIVE_LIMIT_REACHED", 409, "Ya tienes un torneo en vivo sin terminar");
      }
    }
    const [row] = await tx
      .insert(liveTournament)
      .values({
        ownerId: userId,
        title: input.title.trim(),
        entityType: input.entityType,
        size: entries.length,
        roundLength: input.roundLength,
        startsAt,
        endsAt: liveEnd(startsAt, input.roundLength, entries.length),
      })
      .returning({ id: liveTournament.id });
    const id = row!.id;
    const column = ENTRY_COLUMN[input.entityType];
    await tx.insert(liveEntry).values(entries.map((ref, position) => ({ tournamentId: id, position, [column]: ref })));
    await insertRound(tx, { id, ownerId: userId, entityType: input.entityType, roundLength: input.roundLength, startsAt }, 1, firstRoundPairs(entries));
    return { id };
  });
}

/** Un lado de un cruce, en el orden del cuadro (arriba, abajo). */
export interface LiveMatchSide {
  /** Lado del duelo por el que se vota. */
  side: DuelSide;
  seed: number;
  entry: DuelSideView;
  /** Porcentaje, si quien mira lo puede ver (votó o el cruce cerró). */
  percent: number | null;
  /** Señal de voto inflado; siempre `false` sin permiso para moderar. */
  suspicious: boolean;
}

export interface LiveMatchView {
  duelId: string;
  round: number;
  slot: number;
  state: DuelWindowState;
  sides: [LiveMatchSide, LiveMatchSide];
  totalVotes: number;
  viewerSide: DuelSide | null;
  winnerSide: DuelSide | null;
  decidedBy: LiveDecidedBy | null;
}

export interface LivePage {
  id: string;
  title: string;
  entityType: DuelEntityType;
  size: number;
  roundLength: LiveRoundLength;
  status: LiveStatus;
  startsAt: string;
  endsAt: string;
  /** Ronda abierta, o la primera si todavía no empieza; `null` terminado. */
  current: { round: number; state: "upcoming" | "open"; opensAt: string; closesAt: string } | null;
  /** Participantes en orden de siembra. */
  entries: DuelSideView[];
  /** Cruces conocidos, por ronda y posición. */
  matches: LiveMatchView[];
  champion: DuelSideView | null;
}

/** Lados con señal de voto inflado, por `duelo:lado`: se compara la antigüedad de cada cuenta al votar. */
async function suspiciousSides(duelIds: string[]): Promise<Set<string>> {
  const rows = await db
    .select({
      duelId: duelVote.duelId,
      side: duelVote.side,
      votes: sql<number>`count(*)::int`,
      fresh: sql<number>`(count(*) FILTER (WHERE ${duelVote.createdAt} - ${appUser.createdAt} < make_interval(days => ${LIVE_SUSPICION.newAccountDays})))::int`,
    })
    .from(duelVote)
    .innerJoin(appUser, eq(appUser.id, duelVote.userId))
    .where(inArray(duelVote.duelId, duelIds))
    .groupBy(duelVote.duelId, duelVote.side);
  return new Set(rows.filter((row) => isSuspicious(row.votes, row.fresh)).map((row) => `${row.duelId}:${row.side}`));
}

/** La página de un torneo en vivo. `null` si no existe o está oculto. `moderator` suma la señal de voto inflado. */
export async function getLivePage(id: string, viewerId: string | null, options: { moderator?: boolean } = {}): Promise<LivePage | null> {
  const visible = and(eq(liveTournament.id, id), eq(liveTournament.moderationStatus, "visible"));
  const [exists] = await db.select({ status: liveTournament.status }).from(liveTournament).where(visible).limit(1);
  if (!exists) return null;
  if (exists.status === "active") await closeDueRounds(id);
  const [[target], entryRows, matchRows] = await Promise.all([
    db.select().from(liveTournament).where(visible).limit(1),
    db.select({ ref: liveEntry.ref }).from(liveEntry).where(eq(liveEntry.tournamentId, id)).orderBy(asc(liveEntry.position)),
    db
      .select({
        duelId: liveMatch.duelId,
        round: liveMatch.round,
        slot: liveMatch.slot,
        aRef: duel.aRef,
        bRef: duel.bRef,
        opensAt: duel.opensAt,
        closesAt: duel.closesAt,
        closedAt: liveMatch.closedAt,
        winnerSide: liveMatch.winnerSide,
        decidedBy: liveMatch.decidedBy,
        votesA: sql<number>`COALESCE(${liveMatch.votesA}, (SELECT count(*)::int FROM duel_vote v WHERE v.duel_id = "duel"."id" AND v.side = 'a'))`,
        votesB: sql<number>`COALESCE(${liveMatch.votesB}, (SELECT count(*)::int FROM duel_vote v WHERE v.duel_id = "duel"."id" AND v.side = 'b'))`,
        viewerSide: viewerId
          ? sql<DuelSide | null>`(SELECT v.side FROM duel_vote v WHERE v.duel_id = "duel"."id" AND v.user_id = ${viewerId})`
          : sql<DuelSide | null>`NULL::text`,
      })
      .from(liveMatch)
      .innerJoin(duel, eq(duel.id, liveMatch.duelId))
      .where(eq(liveMatch.tournamentId, id))
      .orderBy(asc(liveMatch.round), asc(liveMatch.slot)),
  ]);
  if (!target) return null;

  const refs = entryRows.map((row) => row.ref!);
  const seedOf = new Map(refs.map((ref, index) => [ref, index + 1]));
  const [sides, suspicious] = await Promise.all([
    resolveSides(target.entityType, refs),
    options.moderator && matchRows.length > 0 ? suspiciousSides(matchRows.map((row) => row.duelId)) : Promise.resolve(new Set<string>()),
  ]);

  // Quién va arriba: en la ronda 1 la siembra del cuadro; después, el ganador del cruce par de la ronda anterior.
  const firstPairs = firstRoundPairs(refs);
  const winnerAt = new Map<string, string>();
  for (const row of matchRows) {
    if (row.winnerSide) winnerAt.set(`${row.round}:${row.slot}`, row.winnerSide === "a" ? row.aRef! : row.bRef!);
  }
  const topOf = (round: number, slot: number) => (round === 1 ? firstPairs[slot]![0] : winnerAt.get(`${round - 1}:${slot * 2}`));

  const matches = matchRows.flatMap((row): LiveMatchView[] => {
    const a = sides.get(row.aRef!);
    const b = sides.get(row.bRef!);
    if (!a || !b) return [];
    const closed = row.closedAt !== null;
    const results = duelResults(row.votesA, row.votesB, row.viewerSide, closed);
    const sideView = (side: DuelSide, entry: DuelSideView): LiveMatchSide => ({
      side,
      seed: seedOf.get(entry.id)!,
      entry,
      percent: results ? results[side].percent : null,
      suspicious: suspicious.has(`${row.duelId}:${side}`),
    });
    return [
      {
        duelId: row.duelId,
        round: row.round,
        slot: row.slot,
        state: closed ? "closed" : duelWindowState(row.opensAt!, row.closesAt!),
        sides: topOf(row.round, row.slot) === b.id ? [sideView("b", b), sideView("a", a)] : [sideView("a", a), sideView("b", b)],
        totalVotes: row.votesA + row.votesB,
        viewerSide: row.viewerSide,
        winnerSide: row.winnerSide,
        decidedBy: row.decidedBy,
      },
    ];
  });

  const openRow = matchRows.find((row) => row.closedAt === null);
  const state = openRow ? duelWindowState(openRow.opensAt!, openRow.closesAt!) : "closed";
  const champion = winnerAt.get(`${roundCount(target.size)}:0`);
  return {
    id: target.id,
    title: target.title,
    entityType: target.entityType,
    size: target.size,
    roundLength: target.roundLength,
    status: target.status,
    startsAt: target.startsAt.toISOString(),
    endsAt: target.endsAt.toISOString(),
    current:
      openRow && state !== "closed"
        ? { round: openRow.round, state, opensAt: openRow.opensAt!.toISOString(), closesAt: openRow.closesAt!.toISOString() }
        : null,
    entries: refs.flatMap((ref) => sides.get(ref) ?? []),
    matches,
    champion: champion ? (sides.get(champion) ?? null) : null,
  };
}

/** El torneo en vivo de un duelo, para la miga y el resultado de su página. */
export interface DuelLiveContext {
  tournamentId: string;
  /** `null` si el torneo está oculto: la miga queda sin título ni enlace. */
  title: string | null;
  /** Participantes que llegan a la ronda del duelo (2 = final). */
  participants: number;
  winnerSide: DuelSide | null;
  decidedBy: LiveDecidedBy | null;
}

export async function getDuelLiveContext(duelId: string): Promise<DuelLiveContext | null> {
  const [row] = await db
    .select({
      tournamentId: liveTournament.id,
      title: liveTournament.title,
      moderationStatus: liveTournament.moderationStatus,
      size: liveTournament.size,
      round: liveMatch.round,
      winnerSide: liveMatch.winnerSide,
      decidedBy: liveMatch.decidedBy,
    })
    .from(liveMatch)
    .innerJoin(liveTournament, eq(liveTournament.id, liveMatch.tournamentId))
    .where(eq(liveMatch.duelId, duelId))
    .limit(1);
  if (!row) return null;
  return {
    tournamentId: row.tournamentId,
    title: row.moderationStatus === "hidden" ? null : row.title,
    participants: row.size / 2 ** (row.round - 1),
    winnerSide: row.winnerSide,
    decidedBy: row.decidedBy,
  };
}

/** Un torneo en vivo en los listados de Torneos. */
export interface LiveListItem {
  id: string;
  title: string;
  entityType: DuelEntityType;
  size: number;
  state: "open" | "upcoming" | "finished";
  /** Participantes que quedan en la ronda en curso; `null` si todavía no empieza o ya terminó. */
  participants: number | null;
  startsAt: string;
  /** Cierre de la ronda en curso (de la primera si no empezó; de la última si terminó). */
  closesAt: string;
  votes: number;
}

const visibleLive = (entityType?: DuelEntityType) =>
  and(eq(liveTournament.moderationStatus, "visible"), entityType ? eq(liveTournament.entityType, entityType) : undefined);

/** Cantidad de torneos en vivo visibles, terminados incluidos, para paginar su vista. */
export async function countLiveTournaments(entityType?: DuelEntityType): Promise<number> {
  return db.$count(liveTournament, visibleLive(entityType));
}

/**
 * Torneos en vivo visibles: los ya empezados primero, el que termina antes arriba; después los programados. Con `includeFinished`
 * (la vista `/live`) siguen los terminados, el más reciente primero.
 */
export async function listLiveTournaments(
  limit: number,
  { offset = 0, entityType, includeFinished = false }: ListingQuery & { includeFinished?: boolean } = {},
): Promise<LiveListItem[]> {
  const finished = sql`(${liveTournament.status} <> 'active' OR ${liveTournament.endsAt} <= now())`;
  // 0 = se vota ahora, 1 = por empezar, 2 = terminado.
  const rank = sql<number>`(CASE WHEN ${finished} THEN 2 WHEN ${liveTournament.startsAt} <= now() THEN 0 ELSE 1 END)`;
  const rows = await db
    .select({
      id: liveTournament.id,
      title: liveTournament.title,
      entityType: liveTournament.entityType,
      size: liveTournament.size,
      roundLength: liveTournament.roundLength,
      startsAt: liveTournament.startsAt,
      endsAt: liveTournament.endsAt,
      rank,
      votes: sql<number>`(SELECT count(*)::int FROM duel_vote v JOIN live_match m ON m.duel_id = v.duel_id WHERE m.tournament_id = "live_tournament"."id")`,
    })
    .from(liveTournament)
    .where(and(visibleLive(entityType), includeFinished ? undefined : sql`NOT ${finished}`))
    .orderBy(
      rank,
      sql`CASE ${rank} WHEN 0 THEN ${liveTournament.endsAt} WHEN 1 THEN ${liveTournament.startsAt} END`,
      sql`${liveTournament.endsAt} DESC`,
      asc(liveTournament.id),
    )
    .limit(limit)
    .offset(offset);
  const now = Date.now();
  return rows.map((row) => {
    const state = (["open", "upcoming", "finished"] as const)[row.rank]!;
    // La ronda sale del calendario: el estante no cierra rondas.
    const round = Math.min(Math.max(Math.floor((now - row.startsAt.getTime()) / roundLengthMs(row.roundLength)) + 1, 1), roundCount(row.size));
    return {
      id: row.id,
      title: row.title,
      entityType: row.entityType,
      size: row.size,
      state,
      participants: state === "open" ? row.size / 2 ** (round - 1) : null,
      startsAt: row.startsAt.toISOString(),
      closesAt: (state === "finished" ? row.endsAt : roundWindow(row.startsAt, row.roundLength, state === "open" ? round : 1).closesAt).toISOString(),
      votes: row.votes,
    };
  });
}
