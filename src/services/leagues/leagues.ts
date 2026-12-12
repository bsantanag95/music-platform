// Ligas (openspec add-tournaments-phase5, ADR 0085): comunitarias y públicas, por temporadas y divisiones. Cada partido es un
// duelo de tipo `league` que se vota mientras su jornada está abierta; al cerrar, el partido congela votos y puntos
// (`closeDueMatches`). Las reglas puras (calendario, puntos, tabla, ascenso) viven en `src/lib/leagues/rules.ts`.

import { randomUUID } from "node:crypto";
import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { duel, league, leagueDivision, leagueEntry, leagueMatch, leagueSeason } from "@/db/schema";
import { ApiError } from "@/lib/api/errors";
import { DUEL_SIDE_COLUMNS, canonicalPair, type DuelEntityType, type DuelSide } from "@/lib/duels";
import type { ListingQuery } from "@/lib/listing";
import {
  LEAGUE_LIMITS,
  matchdayCount,
  matchdayWindow,
  nextSeasonDivisions,
  roundRobin,
  standingZone,
  standings,
  validateLeagueShape,
  type ClosedMatch,
  type LeagueCadence,
  type LeagueSeasonStatus,
} from "@/lib/leagues/rules";
import { assertEntitiesExist, resolveSides, type DuelSideView } from "@/services/duels/duels";
import { closeDueMatches } from "./close";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

const ENTRY_COLUMN = { artist: "artistId", "release-group": "releaseGroupId", recording: "recordingId" } as const;

export interface CreateLeagueInput {
  title: string;
  entityType: DuelEntityType;
  cadence: LeagueCadence;
  promotionSpots: number;
  /** Participantes de cada división, de Primera hacia abajo, en su orden de alta. */
  divisions: string[][];
}

/** Bloquea al dueño en la transacción y comprueba el límite de ligas con temporada en curso. */
async function assertOwnerCanStart(tx: Tx, ownerId: string) {
  await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${`league-owner:${ownerId}`}, 0))`);
  const [row] = await tx
    .select({ active: sql<number>`count(*)::int` })
    .from(leagueSeason)
    .innerJoin(league, eq(league.id, leagueSeason.leagueId))
    .where(and(eq(league.ownerId, ownerId), eq(leagueSeason.status, "active")));
  if ((row?.active ?? 0) >= LEAGUE_LIMITS.activePerOwner) {
    throw new ApiError("LEAGUE_LIMIT_REACHED", 409, "Ya tienes el máximo de ligas en curso");
  }
}

/**
 * Crea la temporada `number` con sus divisiones, participantes y todos sus partidos (un duelo de liga por partido, con la
 * ventana de su jornada). Los ids de los duelos se generan aquí para insertar duelos y partidos en lote.
 */
async function insertSeason(
  tx: Tx,
  target: { id: string; ownerId: string | null; entityType: DuelEntityType; cadence: LeagueCadence },
  number: number,
  divisions: string[][],
  start: Date,
): Promise<string> {
  const days = Math.max(...divisions.map((d) => matchdayCount(d.length)));
  const [season] = await tx
    .insert(leagueSeason)
    .values({ leagueId: target.id, number, startsAt: start, endsAt: matchdayWindow(start, target.cadence, days).closesAt })
    .returning({ id: leagueSeason.id });
  const seasonId = season!.id;
  const divisionRows = await tx
    .insert(leagueDivision)
    .values(divisions.map((_, index) => ({ seasonId, level: index + 1 })))
    .returning({ id: leagueDivision.id, level: leagueDivision.level });
  const divisionByLevel = new Map(divisionRows.map((row) => [row.level, row.id]));

  const entryColumn = ENTRY_COLUMN[target.entityType];
  const sideColumns = DUEL_SIDE_COLUMNS[target.entityType];
  const entries: (typeof leagueEntry.$inferInsert)[] = [];
  const duels: (typeof duel.$inferInsert)[] = [];
  const matches: (typeof leagueMatch.$inferInsert)[] = [];
  divisions.forEach((ids, index) => {
    const divisionId = divisionByLevel.get(index + 1)!;
    ids.forEach((id, position) => entries.push({ divisionId, seasonId, position, [entryColumn]: id }));
    roundRobin(ids.length).forEach((pairs, day) => {
      const window = matchdayWindow(start, target.cadence, day + 1);
      for (const [x, y] of pairs) {
        const [a, b] = canonicalPair(ids[x]!, ids[y]!);
        const duelId = randomUUID();
        duels.push({
          id: duelId,
          entityType: target.entityType,
          kind: "league",
          opensAt: window.opensAt,
          closesAt: window.closesAt,
          createdBy: target.ownerId,
          [sideColumns.a]: a,
          [sideColumns.b]: b,
        });
        matches.push({ duelId, divisionId, matchday: day + 1 });
      }
    });
  });
  await tx.insert(leagueEntry).values(entries);
  // Lotes para no pasar el tope de parámetros de una sentencia (una liga de 4 × 20 son 760 partidos).
  for (let i = 0; i < duels.length; i += 500) await tx.insert(duel).values(duels.slice(i, i + 500));
  for (let i = 0; i < matches.length; i += 500) await tx.insert(leagueMatch).values(matches.slice(i, i + 500));
  return seasonId;
}

/** Crea una liga con su temporada 1, que empieza ya. El llamador verificó sesión y suspensión social. */
export async function createLeague(userId: string, input: CreateLeagueInput): Promise<{ id: string }> {
  const divisions = input.divisions.map((ids) => ids.map((id) => id.toLowerCase()));
  const problem = validateLeagueShape({ title: input.title, divisions, promotionSpots: input.promotionSpots });
  if (problem) throw new ApiError("VALIDATION_ERROR", 400, `La liga no es válida (${problem})`);
  await assertEntitiesExist(input.entityType, divisions.flat());
  return db.transaction(async (tx) => {
    await assertOwnerCanStart(tx, userId);
    const [row] = await tx
      .insert(league)
      .values({
        ownerId: userId,
        title: input.title.trim(),
        entityType: input.entityType,
        cadence: input.cadence,
        promotionSpots: input.divisions.length > 1 ? input.promotionSpots : 1,
      })
      .returning({ id: league.id });
    const id = row!.id;
    await insertSeason(tx, { id, ownerId: userId, entityType: input.entityType, cadence: input.cadence }, 1, divisions, new Date());
    return { id };
  });
}

interface LeagueBase {
  id: string;
  ownerId: string | null;
  title: string;
  entityType: DuelEntityType;
  cadence: LeagueCadence;
  promotionSpots: number;
  hidden: boolean;
}

async function loadLeague(id: string): Promise<LeagueBase | null> {
  const [row] = await db
    .select({
      id: league.id,
      ownerId: league.ownerId,
      title: league.title,
      entityType: league.entityType,
      cadence: league.cadence,
      promotionSpots: league.promotionSpots,
      moderationStatus: league.moderationStatus,
    })
    .from(league)
    .where(eq(league.id, id))
    .limit(1);
  return row ? { ...row, hidden: row.moderationStatus === "hidden" } : null;
}

interface DivisionData {
  id: string;
  level: number;
  /** Ids de los participantes por posición de alta. */
  entries: string[];
  matches: Array<{
    duelId: string;
    matchday: number;
    aRef: string;
    bRef: string;
    opensAt: Date;
    closesAt: Date;
    closed: boolean;
    votesA: number | null;
    votesB: number | null;
    pointsA: number | null;
    pointsB: number | null;
  }>;
}

/** Divisiones, participantes y partidos de una temporada: tres consultas, sin N+1. */
async function loadSeasonData(seasonId: string): Promise<DivisionData[]> {
  const divisions = await db
    .select({ id: leagueDivision.id, level: leagueDivision.level })
    .from(leagueDivision)
    .where(eq(leagueDivision.seasonId, seasonId))
    .orderBy(asc(leagueDivision.level));
  const ids = divisions.map((d) => d.id);
  if (ids.length === 0) return [];
  const [entries, matches] = await Promise.all([
    db
      .select({ divisionId: leagueEntry.divisionId, position: leagueEntry.position, ref: leagueEntry.ref })
      .from(leagueEntry)
      .where(inArray(leagueEntry.divisionId, ids))
      .orderBy(asc(leagueEntry.position)),
    db
      .select({
        duelId: leagueMatch.duelId,
        divisionId: leagueMatch.divisionId,
        matchday: leagueMatch.matchday,
        aRef: duel.aRef,
        bRef: duel.bRef,
        opensAt: duel.opensAt,
        closesAt: duel.closesAt,
        closedAt: leagueMatch.closedAt,
        votesA: leagueMatch.votesA,
        votesB: leagueMatch.votesB,
        pointsA: leagueMatch.pointsA,
        pointsB: leagueMatch.pointsB,
      })
      .from(leagueMatch)
      .innerJoin(duel, eq(duel.id, leagueMatch.duelId))
      .where(inArray(leagueMatch.divisionId, ids))
      .orderBy(asc(leagueMatch.matchday), asc(duel.id)),
  ]);
  return divisions.map((division) => ({
    id: division.id,
    level: division.level,
    entries: entries.filter((e) => e.divisionId === division.id).map((e) => e.ref ?? ""),
    matches: matches
      .filter((m) => m.divisionId === division.id)
      .map((m) => ({
        duelId: m.duelId,
        matchday: m.matchday,
        aRef: m.aRef ?? "",
        bRef: m.bRef ?? "",
        opensAt: m.opensAt!,
        closesAt: m.closesAt!,
        closed: m.closedAt !== null,
        votesA: m.votesA,
        votesB: m.votesB,
        pointsA: m.pointsA,
        pointsB: m.pointsB,
      })),
  }));
}

/** Tabla de una división a partir de sus partidos cerrados. */
function divisionStandings(division: DivisionData) {
  const position = new Map(division.entries.map((ref, index) => [ref, index]));
  const closed: ClosedMatch[] = division.matches
    .filter((m) => m.closed)
    .map((m) => ({ a: position.get(m.aRef)!, b: position.get(m.bRef)!, votesA: m.votesA!, votesB: m.votesB!, pointsA: m.pointsA!, pointsB: m.pointsB! }));
  return standings(division.entries.length, closed);
}

/** Orden final de cada división (ids, de Primera hacia abajo), para el ascenso y el descenso. */
function finalOrder(data: DivisionData[]): string[][] {
  return data.map((division) => divisionStandings(division).map((row) => division.entries[row.position]!));
}

/** Empieza la temporada siguiente con ascenso y descenso. Solo el dueño y con la anterior terminada. */
export async function startNextSeason(userId: string, leagueId: string): Promise<{ number: number }> {
  const target = await loadLeague(leagueId);
  if (!target || target.hidden) throw new ApiError("LEAGUE_NOT_FOUND", 404, "La liga no existe");
  if (target.ownerId !== userId) throw new ApiError("PERMISSION_DENIED", 403, "Solo quien creó la liga empieza temporadas");
  const [current] = await db
    .select({ id: leagueSeason.id, number: leagueSeason.number })
    .from(leagueSeason)
    .where(eq(leagueSeason.leagueId, leagueId))
    .orderBy(desc(leagueSeason.number))
    .limit(1);
  if (!current) throw new ApiError("LEAGUE_NOT_FOUND", 404, "La liga no existe");
  await closeDueMatches(current.id);
  const [state] = await db.select({ status: leagueSeason.status }).from(leagueSeason).where(eq(leagueSeason.id, current.id));
  if (state?.status !== "finished") throw new ApiError("SEASON_IN_PROGRESS", 409, "La temporada todavía no terminó");
  const divisions = nextSeasonDivisions(finalOrder(await loadSeasonData(current.id)), target.promotionSpots);
  const number = current.number + 1;
  await db.transaction(async (tx) => {
    await assertOwnerCanStart(tx, userId);
    await insertSeason(tx, target, number, divisions, new Date());
  });
  return { number };
}

export interface LeagueMatchView {
  duelId: string;
  a: DuelSideView;
  b: DuelSideView;
  closed: boolean;
  /** Puntos del partido cerrado; `null` abierto. */
  points: { a: number; b: number } | null;
  /** Reparto del partido cerrado en %; `null` abierto (en curso solo lo ve quien votó, en la página del duelo). */
  percent: { a: number; b: number } | null;
  totalVotes: number;
  viewerSide: DuelSide | null;
}

export interface LeagueStandingView {
  rank: number;
  entry: DuelSideView;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  points: number;
  diff: number;
  zone: "promotion" | "relegation" | null;
}

export interface LeagueDivisionView {
  level: number;
  table: LeagueStandingView[];
  /** Jornadas de la división con sus partidos, en orden. */
  matchdays: Array<{ number: number; opensAt: string; closesAt: string; matches: LeagueMatchView[] }>;
}

export interface LeaguePage {
  id: string;
  title: string;
  entityType: DuelEntityType;
  cadence: LeagueCadence;
  promotionSpots: number;
  ownerId: string | null;
  season: { number: number; status: LeagueSeasonStatus; startsAt: string; endsAt: string };
  seasons: number[];
  /** Jornada abierta ahora (la misma numeración en todas las divisiones); `null` si la temporada terminó. */
  currentMatchday: { number: number; opensAt: string; closesAt: string } | null;
  divisions: LeagueDivisionView[];
}

/** La página de una liga, con la temporada pedida (la última si no se pide). `null` si no existe, está oculta o falta la temporada. */
export async function getLeaguePage(id: string, viewerId: string | null, seasonNumber?: number): Promise<LeaguePage | null> {
  const target = await loadLeague(id);
  if (!target || target.hidden) return null;
  const seasons = await db
    .select({ id: leagueSeason.id, number: leagueSeason.number, startsAt: leagueSeason.startsAt, endsAt: leagueSeason.endsAt })
    .from(leagueSeason)
    .where(eq(leagueSeason.leagueId, id))
    .orderBy(desc(leagueSeason.number));
  const chosen = seasonNumber === undefined ? seasons[0] : seasons.find((s) => s.number === seasonNumber);
  if (!chosen) return null;
  await closeDueMatches(chosen.id);
  const [status] = await db.select({ status: leagueSeason.status }).from(leagueSeason).where(eq(leagueSeason.id, chosen.id));
  const data = await loadSeasonData(chosen.id);

  const allMatches = data.flatMap((d) => d.matches);
  const now = Date.now();
  const openDay = allMatches.find((m) => m.opensAt.getTime() <= now && now < m.closesAt.getTime());
  const [sides, liveVotes] = await Promise.all([
    resolveSides(target.entityType, data.flatMap((d) => d.entries)),
    liveMatchVotes(allMatches.filter((m) => !m.closed).map((m) => m.duelId), viewerId),
  ]);

  const divisions: LeagueDivisionView[] = data.map((division) => {
    const table = divisionStandings(division);
    const byDay = new Map<number, LeagueMatchView[]>();
    const windows = new Map<number, { opensAt: Date; closesAt: Date }>();
    for (const match of division.matches) {
      const a = sides.get(match.aRef);
      const b = sides.get(match.bRef);
      if (!a || !b) continue;
      const live = liveVotes.get(match.duelId);
      const total = match.closed ? match.votesA! + match.votesB! : (live?.total ?? 0);
      const percentA = match.closed && total > 0 ? Math.round((match.votesA! / total) * 100) : 50;
      const view: LeagueMatchView = {
        duelId: match.duelId,
        a,
        b,
        closed: match.closed,
        points: match.closed ? { a: match.pointsA!, b: match.pointsB! } : null,
        percent: match.closed ? { a: percentA, b: 100 - percentA } : null,
        totalVotes: total,
        viewerSide: live?.viewerSide ?? null,
      };
      byDay.set(match.matchday, [...(byDay.get(match.matchday) ?? []), view]);
      windows.set(match.matchday, { opensAt: match.opensAt, closesAt: match.closesAt });
    }
    return {
      level: division.level,
      table: table.flatMap((row) => {
        const entry = sides.get(division.entries[row.position]!);
        if (!entry) return [];
        return [
          {
            rank: row.rank,
            entry,
            played: row.played,
            won: row.won,
            drawn: row.drawn,
            lost: row.lost,
            points: row.points,
            diff: Math.round(row.diff),
            zone: standingZone(row.rank, division.entries.length, division.level, data.length, target.promotionSpots),
          },
        ];
      }),
      matchdays: [...byDay.entries()]
        .sort(([x], [y]) => x - y)
        .map(([number, matches]) => ({
          number,
          opensAt: windows.get(number)!.opensAt.toISOString(),
          closesAt: windows.get(number)!.closesAt.toISOString(),
          matches,
        })),
    };
  });

  const finished = status?.status === "finished";
  const current =
    !finished && openDay
      ? (() => {
          const day = divisions.flatMap((d) => d.matchdays).find((m) => m.number === openDay.matchday);
          return day ? { number: day.number, opensAt: day.opensAt, closesAt: day.closesAt } : null;
        })()
      : null;
  return {
    id: target.id,
    title: target.title,
    entityType: target.entityType,
    cadence: target.cadence,
    promotionSpots: target.promotionSpots,
    ownerId: target.ownerId,
    season: {
      number: chosen.number,
      status: status?.status ?? "active",
      startsAt: chosen.startsAt.toISOString(),
      endsAt: chosen.endsAt.toISOString(),
    },
    seasons: seasons.map((s) => s.number),
    currentMatchday: current,
    divisions,
  };
}

/** Votos en curso (total y el voto de quien mira) de varios duelos, en una consulta. */
async function liveMatchVotes(duelIds: string[], viewerId: string | null): Promise<Map<string, { total: number; viewerSide: DuelSide | null }>> {
  const result = new Map<string, { total: number; viewerSide: DuelSide | null }>();
  if (duelIds.length === 0) return result;
  const rows = await db
    .select({
      id: duel.id,
      total: sql<number>`(SELECT count(*)::int FROM duel_vote v WHERE v.duel_id = "duel"."id")`,
      viewerSide: viewerId
        ? sql<DuelSide | null>`(SELECT v.side FROM duel_vote v WHERE v.duel_id = "duel"."id" AND v.user_id = ${viewerId})`
        : sql<DuelSide | null>`NULL::text`,
    })
    .from(duel)
    .where(inArray(duel.id, duelIds));
  for (const row of rows) result.set(row.id, { total: row.total, viewerSide: row.viewerSide });
  return result;
}

/** La liga de un duelo de liga, para la miga y el resultado de su página. `null` si el duelo es directo. */
export interface DuelLeagueContext {
  leagueId: string;
  /** `null` si la liga está oculta: la miga queda sin título ni enlace. */
  title: string | null;
  season: number;
  level: number;
  matchday: number;
  points: { a: number; b: number } | null;
}

export async function getDuelLeagueContext(duelId: string): Promise<DuelLeagueContext | null> {
  const [row] = await db
    .select({
      leagueId: league.id,
      title: league.title,
      moderationStatus: league.moderationStatus,
      season: leagueSeason.number,
      level: leagueDivision.level,
      matchday: leagueMatch.matchday,
      pointsA: leagueMatch.pointsA,
      pointsB: leagueMatch.pointsB,
    })
    .from(leagueMatch)
    .innerJoin(leagueDivision, eq(leagueDivision.id, leagueMatch.divisionId))
    .innerJoin(leagueSeason, eq(leagueSeason.id, leagueDivision.seasonId))
    .innerJoin(league, eq(league.id, leagueSeason.leagueId))
    .where(eq(leagueMatch.duelId, duelId))
    .limit(1);
  if (!row) return null;
  return {
    leagueId: row.leagueId,
    title: row.moderationStatus === "hidden" ? null : row.title,
    season: row.season,
    level: row.level,
    matchday: row.matchday,
    points: row.pointsA !== null && row.pointsB !== null ? { a: row.pointsA, b: row.pointsB } : null,
  };
}

/** Una liga en los listados de Torneos. */
export interface LeagueListItem {
  id: string;
  title: string;
  entityType: DuelEntityType;
  season: number;
  divisions: number;
  participants: number;
  recentVotes: number;
}

const activeLeague = (entityType?: DuelEntityType) =>
  and(eq(league.moderationStatus, "visible"), entityType ? eq(league.entityType, entityType) : undefined);

/** Cantidad de ligas visibles con temporada en curso, para paginar su vista. */
export async function countActiveLeagues(entityType?: DuelEntityType): Promise<number> {
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(league)
    .innerJoin(leagueSeason, and(eq(leagueSeason.leagueId, league.id), eq(leagueSeason.status, "active")))
    .where(activeLeague(entityType));
  return row?.n ?? 0;
}

/** Ligas visibles con temporada en curso, las de más votos en la última semana primero. */
export async function listActiveLeagues(limit: number, { offset = 0, entityType }: ListingQuery = {}): Promise<LeagueListItem[]> {
  const recent = sql<number>`(
    SELECT count(*)::int FROM duel_vote v
    JOIN league_match m ON m.duel_id = v.duel_id
    JOIN league_division dv ON dv.id = m.division_id
    WHERE dv.season_id = ${leagueSeason.id} AND v.created_at > now() - interval '7 days'
  )`;
  const rows = await db
    .select({
      id: league.id,
      title: league.title,
      entityType: league.entityType,
      season: leagueSeason.number,
      divisions: sql<number>`(SELECT count(*)::int FROM league_division dv WHERE dv.season_id = ${leagueSeason.id})`,
      participants: sql<number>`(SELECT count(*)::int FROM league_entry e WHERE e.season_id = ${leagueSeason.id})`,
      recentVotes: recent,
    })
    .from(league)
    .innerJoin(leagueSeason, and(eq(leagueSeason.leagueId, league.id), eq(leagueSeason.status, "active")))
    .where(activeLeague(entityType))
    .orderBy(desc(recent), desc(league.createdAt), desc(league.id))
    .limit(limit)
    .offset(offset);
  return rows;
}

/** Título de una liga visible (metadatos e imagen). */
export async function getLeagueTitle(id: string): Promise<string | null> {
  const target = await loadLeague(id);
  return target && !target.hidden ? target.title : null;
}
