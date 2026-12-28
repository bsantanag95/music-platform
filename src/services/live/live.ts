// Torneos en vivo (openspec add-tournaments-phase6, ADR 0086): eliminación directa pública que vota todo el mundo a la vez, ronda a ronda, o un
// «Canción por canción» con todos sus cruces abiertos a la vez (add-versus-live, ADR 0101).
// Cada cruce es un duelo de tipo `live`; las rondas se cierran al leer (`close.ts`). Las reglas puras viven en `src/lib/live/rules.ts`.

import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { appUser, duel, duelVote, liveEntry, liveMatch, liveSide, liveTournament } from "@/db/schema";
import { ApiError } from "@/lib/api/errors";
import { roundCount } from "@/lib/brackets/seed";
import { versusCommunity, versusEntryType, versusSideType, type VersusCommunity, type VersusMode, type VersusSide, type VersusVotes } from "@/lib/brackets/versus";
import { duelResults, type DuelEntityType, type DuelSide } from "@/lib/duels";
import {
  LIVE_LIMITS,
  LIVE_SUSPICION,
  canCreateLive,
  isSuspicious,
  liveCalendar,
  liveEnd,
  resolveStart,
  validateLiveShape,
  type LiveCalendar,
  type LiveDecidedBy,
  type LiveFormat,
  type LiveRoundLength,
  type LiveStatus,
} from "@/lib/live/rules";
import { userHasPermission } from "@/services/auth/authorization";
import { assertEntitiesExist, duelWindowState, resolveSides, type DuelSideView, type DuelWindowState } from "@/services/duels/duels";
import { listenLinksOf, type ListenLinkView } from "@/services/listen-links/read";
import { liveVersusSidesOf, requireVersusEntries, type VersusSides } from "@/services/tournaments/versus";
import { closeDueRounds, firstRoundPairs, insertRound, versusPairs } from "./close";

const ENTRY_COLUMN = { artist: "artistId", "release-group": "releaseGroupId", recording: "recordingId" } as const;

export interface CreateLiveInput {
  title: string;
  entityType: DuelEntityType;
  roundLength: LiveRoundLength;
  /** Inicio pedido (ISO); `null` para empezar ya. */
  startsAt: string | null;
  /** Participantes en orden de siembra; en un duelo, de a pares (A, B, A, B…). */
  entries: string[];
  /** Un «Canción por canción» en vivo: qué se enfrenta y sus dos lados (add-versus-live). */
  versus?: { mode: VersusMode; sides: Record<VersusSide, string> };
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
  const format: LiveFormat = input.versus ? "versus" : "knockout";
  const problem = validateLiveShape({ title: input.title, entries }, format);
  if (problem) throw new ApiError("VALIDATION_ERROR", 400, `El torneo no es válido (${problem})`);
  const startsAt = resolveStart(input.startsAt ? new Date(input.startsAt) : null, new Date());
  if (!startsAt) throw new ApiError("VALIDATION_ERROR", 400, "El inicio no es válido (start)");
  const eligibility = await getLiveEligibility(userId);
  if (eligibility.reason === "age") {
    throw new ApiError("LIVE_NOT_ELIGIBLE", 403, `Hacen falta ${LIVE_LIMITS.minAccountAgeDays} días de antigüedad`);
  }
  const sides = input.versus ? { a: input.versus.sides.a.toLowerCase(), b: input.versus.sides.b.toLowerCase() } : null;
  if (input.versus && sides) {
    if (sides.a === sides.b) throw new ApiError("VALIDATION_ERROR", 400, "Un duelo necesita dos lados distintos");
    if (input.entityType !== versusEntryType(input.versus.mode)) throw new ApiError("VALIDATION_ERROR", 400, "Los participantes no son del tipo de este duelo");
    await requireVersusEntries(input.versus.mode, sides, entries);
  } else {
    await assertEntitiesExist(input.entityType, entries);
  }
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
        format,
        size: entries.length,
        roundLength: input.roundLength,
        startsAt,
        endsAt: liveEnd(startsAt, input.roundLength, format, entries.length),
      })
      .returning({ id: liveTournament.id });
    const id = row!.id;
    const column = ENTRY_COLUMN[input.entityType];
    await tx.insert(liveEntry).values(entries.map((ref, position) => ({ tournamentId: id, position, [column]: ref })));
    if (input.versus && sides) {
      const sideKey = versusSideType(input.versus.mode) === "artist" ? "artistId" : "releaseGroupId";
      await tx.insert(liveSide).values([
        { tournamentId: id, side: "a", [sideKey]: sides.a },
        { tournamentId: id, side: "b", [sideKey]: sides.b },
      ]);
    }
    const pairs = format === "versus" ? versusPairs(entries) : firstRoundPairs(entries);
    await insertRound(tx, { id, ownerId: userId, entityType: input.entityType, roundLength: input.roundLength, startsAt }, 1, pairs);
    return { id };
  });
}

/** Un lado de un cruce, en el orden del cuadro (arriba, abajo); en un duelo, el lado A y el B. */
export interface LiveMatchSide {
  /** Lado del duelo por el que se vota. */
  side: DuelSide;
  seed: number;
  entry: DuelSideView;
  /** Porcentaje, si quien mira lo puede ver (votó o el cruce cerró). */
  percent: number | null;
  /** Señal de voto inflado; siempre `false` sin permiso para moderar. */
  suspicious: boolean;
  /** Enlace «Escuchar» de quien creó el torneo (ADR 0091). */
  listen: ListenLinkView | null;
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
  ownerId: string | null;
  title: string;
  entityType: DuelEntityType;
  format: LiveFormat;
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
  /** Solo en un duelo canción por canción. `result` no existe hasta el cierre: el marcador no se adelanta ni a quien mira la respuesta (ADR 0101). */
  versus: { sides: VersusSides; result: (VersusCommunity & { crossings: VersusVotes[] }) | null } | null;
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
  const versusSides = target.format === "versus" ? ((await liveVersusSidesOf([id])).get(id) ?? null) : null;
  // Un duelo sin sus dos lados no se puede mostrar; los guarda el alta, en la misma transacción.
  if (target.format === "versus" && !versusSides) return null;

  const refs = entryRows.map((row) => row.ref!);
  const seedOf = new Map(refs.map((ref, index) => [ref, index + 1]));
  const [sides, links, suspicious] = await Promise.all([
    resolveSides(target.entityType, refs),
    listenLinksOf(id),
    options.moderator && matchRows.length > 0 ? suspiciousSides(matchRows.map((row) => row.duelId)) : Promise.resolve(new Set<string>()),
  ]);

  // Quién va arriba: en la ronda 1 la siembra del cuadro; después, el ganador del cruce par de la ronda anterior.
  const firstPairs = target.format === "versus" ? versusPairs(refs) : firstRoundPairs(refs);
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
      listen: links.get(entry.id) ?? null,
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
  const champion = target.format === "versus" ? undefined : winnerAt.get(`${roundCount(target.size)}:0`);
  const crossings = matchRows.map((row): VersusVotes => (row.aRef === refs[row.slot * 2] ? { a: row.votesA, b: row.votesB } : { a: row.votesB, b: row.votesA }));
  return {
    id: target.id,
    ownerId: target.ownerId,
    title: target.title,
    entityType: target.entityType,
    format: target.format,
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
    versus: versusSides && { sides: versusSides, result: target.status === "finished" ? { ...versusCommunity(crossings), crossings } : null },
  };
}

/** El torneo en vivo de un duelo, para la miga y el resultado de su página. */
export interface DuelLiveContext {
  tournamentId: string;
  /** `null` si el torneo está oculto: la miga queda sin título ni enlace. */
  title: string | null;
  /** Participantes que llegan a la ronda del duelo (2 = final); `null` en un «Canción por canción», que dice qué cruce es en `versus`. */
  participants: number | null;
  versus: { entityType: DuelEntityType; crossing: number; crossings: number } | null;
  winnerSide: DuelSide | null;
  decidedBy: LiveDecidedBy | null;
}

export async function getDuelLiveContext(duelId: string): Promise<DuelLiveContext | null> {
  const [row] = await db
    .select({
      tournamentId: liveTournament.id,
      title: liveTournament.title,
      moderationStatus: liveTournament.moderationStatus,
      entityType: liveTournament.entityType,
      format: liveTournament.format,
      size: liveTournament.size,
      round: liveMatch.round,
      slot: liveMatch.slot,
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
    participants: row.format === "versus" ? null : row.size / 2 ** (row.round - 1),
    versus: row.format === "versus" ? { entityType: row.entityType, crossing: row.slot + 1, crossings: row.size / 2 } : null,
    winnerSide: row.winnerSide,
    decidedBy: row.decidedBy,
  };
}

/** Un torneo en vivo en los listados de Torneos. */
export interface LiveListItem extends LiveCalendar {
  id: string;
  title: string;
  entityType: DuelEntityType;
  format: LiveFormat;
  size: number;
  votes: number;
}

/** Torneos en vivo visibles sin terminar: los ya empezados primero, el que termina antes arriba; después los programados. */
export async function listLiveTournaments(limit: number): Promise<LiveListItem[]> {
  // 0 = se vota ahora, 1 = por empezar.
  const rank = sql<number>`(CASE WHEN ${liveTournament.startsAt} <= now() THEN 0 ELSE 1 END)`;
  const rows = await db
    .select({
      id: liveTournament.id,
      title: liveTournament.title,
      entityType: liveTournament.entityType,
      format: liveTournament.format,
      size: liveTournament.size,
      roundLength: liveTournament.roundLength,
      startsAt: liveTournament.startsAt,
      endsAt: liveTournament.endsAt,
      status: liveTournament.status,
      votes: sql<number>`(SELECT count(*)::int FROM duel_vote v JOIN live_match m ON m.duel_id = v.duel_id WHERE m.tournament_id = "live_tournament"."id")`,
    })
    .from(liveTournament)
    .where(and(eq(liveTournament.moderationStatus, "visible"), eq(liveTournament.status, "active"), sql`${liveTournament.endsAt} > now()`))
    .orderBy(
      rank,
      sql`CASE ${rank} WHEN 0 THEN ${liveTournament.endsAt} WHEN 1 THEN ${liveTournament.startsAt} END`,
      asc(liveTournament.id),
    )
    .limit(limit);
  const now = new Date();
  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    entityType: row.entityType,
    format: row.format,
    size: row.size,
    ...liveCalendar(row, now),
    votes: row.votes,
  }));
}
