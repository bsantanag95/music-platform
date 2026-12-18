// Mis juegos (openspec: split-play-hub-phase2, spec my-games): todo lo que una persona armó o creó, con su estado. Una consulta `UNION ALL`
// ordena y recorta las cuatro fuentes; después cada tipo lee el detalle de sus ids por lote (design D4). Solo lo creado, nunca lo votado.

import { and, desc, eq, inArray, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { duel, league, leagueSeason, liveMatch, liveTournament, userList, userListItem } from "@/db/schema";
import type { Instrument } from "@/lib/musicians";
import { BRACKET_FORMATS, bracketLayoutOf, bracketSizeOf, roundCount } from "@/lib/brackets/seed";
import type { DuelEntityType } from "@/lib/duels";
import { LISTING_PAGE_SIZE } from "@/lib/listing";
import { liveCalendar, type LiveCalendar } from "@/lib/live/rules";
import { LAMINA_CAPACITY, type LaminaFormat } from "@/services/laminas/laminas";
import { resolveSides, type DuelSideView } from "@/services/duels/duels";
import { bracketProgress } from "@/services/tournaments/tournaments";
import type { Audience } from "@/services/social/types";

export const GAME_TABS = ["brackets", "rankings", "leagues", "live", "duels"] as const;
export type GameTab = (typeof GAME_TABS)[number];

interface GameBase {
  id: string;
  entityType: DuelEntityType;
}

interface LaminaGame extends GameBase {
  title: string;
  audience: Audience;
  /** Oculta por moderación: su dueño solo llega al editor. */
  hidden: boolean;
}

export type MyGame =
  | (LaminaGame & {
      kind: "bracket";
      /** Solo en un cuadro de músicos. */
      instrument: Instrument | null;
      size: number;
      /** Cruces sin ganador; 0 con el cuadro completo. */
      remaining: number;
      champion: DuelSideView | null;
    })
  | (LaminaGame & { kind: "tier"; placed: number; tray: number })
  | (LaminaGame & { kind: "top"; format: LaminaFormat; filled: number; capacity: number })
  | (GameBase & {
      kind: "league";
      title: string;
      hidden: boolean;
      season: number;
      finished: boolean;
      /** Jornada abierta y total; `null` sin jornada abierta. */
      matchday: { number: number; total: number } | null;
    })
  | (GameBase & { kind: "live"; title: string; hidden: boolean; calendar: LiveCalendar; champion: DuelSideView | null })
  | (GameBase & { kind: "duel"; a: DuelSideView; b: DuelSideView; votes: number });

export type MyGameCounts = Record<GameTab, number>;

/** Lo último que quedó a medias y la persona puede terminar sola (design D6). */
export type PendingGame =
  | {
      kind: "bracket";
      id: string;
      title: string;
      remaining: number;
      /** Dónde quedó: la ronda (participantes que quedan, o la fase de grupos) y el cruce. */
      next: { participants: number | "groups"; a: string; b: string } | null;
    }
  | { kind: "tier"; id: string; title: string; entityType: DuelEntityType; tray: number };

const LAMINA_GAMES = ["bracket", "tier", "top"] as const;

/**
 * Fuentes de cada pestaña: tipo, id y fecha de la última modificación propia. Votar o cerrar una ronda no toca ninguna: una liga se mueve al
 * empezar una temporada, y un torneo en vivo y un duelo conservan la de su alta.
 */
function sourcesFor(ownerId: string, tab: GameTab | undefined): SQL {
  const lists = (kinds: SQL) =>
    sql`SELECT l.kind AS kind, l.id AS id, l.updated_at AS at FROM user_list l WHERE l.owner_id = ${ownerId} AND l.kind IN (${kinds})`;
  const sources: Record<GameTab, SQL> = {
    brackets: lists(sql`'bracket'`),
    rankings: lists(sql`'tier', 'top'`),
    leagues: sql`SELECT 'league' AS kind, g.id AS id, (SELECT max(se.created_at) FROM league_season se WHERE se.league_id = g.id) AS at FROM league g WHERE g.owner_id = ${ownerId}`,
    live: sql`SELECT 'live' AS kind, t.id AS id, t.created_at AS at FROM live_tournament t WHERE t.owner_id = ${ownerId}`,
    duels: sql`SELECT 'duel' AS kind, d.id AS id, d.created_at AS at FROM duel d WHERE d.created_by = ${ownerId} AND d.kind = 'direct'`,
  };
  return tab ? sources[tab] : sql.join(GAME_TABS.map((key) => sources[key]), sql` UNION ALL `);
}

/** Cuántos hay en cada pestaña. */
export async function countMyGames(ownerId: string): Promise<MyGameCounts> {
  const rows = await db.execute<{ kind: MyGame["kind"]; n: number }>(
    sql`SELECT kind, count(*)::int AS n FROM (${sourcesFor(ownerId, undefined)}) s GROUP BY kind`,
  );
  const of = new Map([...rows].map((row) => [row.kind, Number(row.n)]));
  const n = (kind: MyGame["kind"]) => of.get(kind) ?? 0;
  return { brackets: n("bracket"), rankings: n("tier") + n("top"), leagues: n("league"), live: n("live"), duels: n("duel") };
}

export async function listMyGames(
  ownerId: string,
  { tab, limit = LISTING_PAGE_SIZE, offset = 0 }: { tab?: GameTab; limit?: number; offset?: number } = {},
): Promise<MyGame[]> {
  const rows = [
    ...(await db.execute<{ kind: MyGame["kind"]; id: string }>(
      sql`SELECT kind, id FROM (${sourcesFor(ownerId, tab)}) s ORDER BY at DESC, id DESC LIMIT ${limit} OFFSET ${offset}`,
    )),
  ];
  const idsOf = (...kinds: string[]) => rows.filter((row) => kinds.includes(row.kind)).map((row) => row.id);
  const details = await Promise.all([laminaGames(idsOf(...LAMINA_GAMES)), leagueGames(idsOf("league")), liveGames(idsOf("live")), duelGames(idsOf("duel"))]);
  const byId = new Map(details.flat().map((game) => [game.id, game]));
  return rows.flatMap((row) => byId.get(row.id) ?? []);
}

/** Lados del catálogo de tipos mezclados: una consulta por tipo. */
async function sidesOf(refs: Array<{ entityType: DuelEntityType; ref: string | null | undefined }>): Promise<Map<string, DuelSideView>> {
  const byType = new Map<DuelEntityType, Set<string>>();
  for (const { entityType, ref } of refs) if (ref) byType.set(entityType, (byType.get(entityType) ?? new Set()).add(ref));
  const maps = await Promise.all([...byType].map(([type, ids]) => resolveSides(type, [...ids])));
  return new Map(maps.flatMap((map) => [...map]));
}

async function laminaGames(ids: string[]): Promise<MyGame[]> {
  if (ids.length === 0) return [];
  const rows = await db
    .select({
      id: userList.id,
      kind: userList.kind,
      title: userList.title,
      entityType: userList.entityType,
      audience: userList.audience,
      instrument: sql<Instrument | null>`(SELECT t.instrument FROM tournament t WHERE t.id = "user_list"."tournament_id")`,
      format: userList.laminaFormat,
      moderationStatus: userList.moderationStatus,
      items: sql<number>`(SELECT count(*)::int FROM user_list_item i WHERE i.list_id = "user_list"."id")`,
      placed: sql<number>`(SELECT count(*)::int FROM user_list_item i WHERE i.list_id = "user_list"."id" AND i.tier IS NOT NULL)`,
    })
    .from(userList)
    .where(inArray(userList.id, ids));
  const progress = await bracketProgress(rows.filter((row) => row.kind === "bracket").map((row) => row.id));
  const sides = await sidesOf(rows.map((row) => ({ entityType: row.entityType as DuelEntityType, ref: progress.get(row.id)?.champion })));
  return rows.map((row): MyGame => {
    const base = {
      id: row.id,
      title: row.title,
      entityType: row.entityType as DuelEntityType,
      audience: row.audience as Audience,
      hidden: row.moderationStatus === "hidden",
    };
    if (row.kind === "tier") return { kind: "tier", ...base, placed: row.placed, tray: row.items - row.placed };
    if (row.kind === "top") {
      const format = row.format as LaminaFormat;
      return { kind: "top", ...base, format, filled: row.items, capacity: LAMINA_CAPACITY[format] };
    }
    const own = progress.get(row.id);
    return {
      kind: "bracket",
      ...base,
      instrument: row.instrument,
      // Participantes, no lugares: un cuadro con pases directos tiene menos (add-bracket-byes).
      size: row.items,
      remaining: own?.remaining ?? 0,
      champion: sides.get(own?.champion ?? "") ?? null,
    };
  });
}

async function leagueGames(ids: string[]): Promise<MyGame[]> {
  if (ids.length === 0) return [];
  // La temporada más nueva de cada liga. La jornada sale del calendario: el listado no cierra partidos.
  const matchday = (pick: SQL) => sql<number | null>`(
    SELECT ${pick} FROM league_match m JOIN league_division dv ON dv.id = m.division_id JOIN duel d ON d.id = m.duel_id
    WHERE dv.season_id = "league_season"."id")`;
  const rows = await db
    .selectDistinctOn([league.id], {
      id: league.id,
      title: league.title,
      entityType: league.entityType,
      moderationStatus: league.moderationStatus,
      season: leagueSeason.number,
      finished: sql<boolean>`(${leagueSeason.status} = 'finished' OR ${leagueSeason.endsAt} <= now())`,
      open: matchday(sql`(min(m.matchday) FILTER (WHERE d.opens_at <= now() AND now() < d.closes_at))::int`),
      total: matchday(sql`max(m.matchday)::int`),
    })
    .from(league)
    .innerJoin(leagueSeason, eq(leagueSeason.leagueId, league.id))
    .where(inArray(league.id, ids))
    .orderBy(league.id, desc(leagueSeason.number));
  return rows.map((row) => ({
    kind: "league",
    id: row.id,
    title: row.title,
    entityType: row.entityType,
    hidden: row.moderationStatus === "hidden",
    season: row.season,
    finished: row.finished,
    matchday: !row.finished && row.open !== null && row.total !== null ? { number: row.open, total: row.total } : null,
  }));
}

async function liveGames(ids: string[]): Promise<MyGame[]> {
  if (ids.length === 0) return [];
  const [rows, won] = await Promise.all([
    db.select().from(liveTournament).where(inArray(liveTournament.id, ids)),
    db
      .select({
        tournamentId: liveMatch.tournamentId,
        round: liveMatch.round,
        ref: sql<string>`CASE ${liveMatch.winnerSide} WHEN 'a' THEN ${duel.aRef} ELSE ${duel.bRef} END`,
      })
      .from(liveMatch)
      .innerJoin(duel, eq(duel.id, liveMatch.duelId))
      // Solo la final: la ronda más alta del cuadro, que no siempre se jugó.
      .where(and(inArray(liveMatch.tournamentId, ids), eq(liveMatch.slot, 0), sql`${liveMatch.winnerSide} IS NOT NULL`)),
  ]);
  const championOf = new Map<string, string>();
  for (const row of rows) {
    const final = won.find((match) => match.tournamentId === row.id && match.round === roundCount(row.size));
    if (final) championOf.set(row.id, final.ref);
  }
  const sides = await sidesOf(rows.map((row) => ({ entityType: row.entityType, ref: championOf.get(row.id) })));
  const now = new Date();
  return rows.map((row) => ({
    kind: "live",
    id: row.id,
    title: row.title,
    entityType: row.entityType,
    hidden: row.moderationStatus === "hidden",
    calendar: liveCalendar(row, now),
    champion: sides.get(championOf.get(row.id) ?? "") ?? null,
  }));
}

async function duelGames(ids: string[]): Promise<MyGame[]> {
  if (ids.length === 0) return [];
  const rows = await db
    .select({
      id: duel.id,
      entityType: duel.entityType,
      aRef: duel.aRef,
      bRef: duel.bRef,
      votes: sql<number>`(SELECT count(*)::int FROM duel_vote v WHERE v.duel_id = "duel"."id")`,
    })
    .from(duel)
    .where(inArray(duel.id, ids));
  const sides = await sidesOf(rows.flatMap((row) => [row.aRef, row.bRef].map((ref) => ({ entityType: row.entityType, ref }))));
  return rows.flatMap((row) => {
    const a = sides.get(row.aRef ?? "");
    const b = sides.get(row.bRef ?? "");
    return a && b ? [{ kind: "duel" as const, id: row.id, entityType: row.entityType, a, b, votes: row.votes }] : [];
  });
}

/** Ronda de la final de cada formato, para buscar cuadros sin campeón sin leer todas sus elecciones. */
const FINAL_ROUND = sql.join(
  BRACKET_FORMATS.map((format) => {
    const size = bracketSizeOf(format);
    return sql`WHEN ${sql.raw(`'${format}'`)} THEN ${sql.raw(String(roundCount(bracketLayoutOf(format) === "groups" ? size / 2 : size)))}`;
  }),
  sql` `,
);

/** El cuadro sin campeón o la tier list con ítems en la bandeja que se tocó último. `null` si no hay ninguno. Un Top no cuenta. */
export async function getPendingGame(ownerId: string): Promise<PendingGame | null> {
  const [row] = await db
    .select({ id: userList.id, kind: userList.kind, title: userList.title, entityType: userList.entityType })
    .from(userList)
    .where(
      and(
        eq(userList.ownerId, ownerId),
        sql`((${userList.kind} = 'bracket' AND NOT EXISTS (
              SELECT 1 FROM bracket_pick p WHERE p.list_id = "user_list"."id" AND p.round = CASE ${userList.laminaFormat} ${FINAL_ROUND} END))
          OR (${userList.kind} = 'tier' AND EXISTS (SELECT 1 FROM user_list_item i WHERE i.list_id = "user_list"."id" AND i.tier IS NULL)))`,
      ),
    )
    .orderBy(desc(userList.updatedAt), desc(userList.id))
    .limit(1);
  if (!row) return null;
  const entityType = row.entityType as DuelEntityType;
  if (row.kind === "tier") {
    const tray = await db.$count(userListItem, and(eq(userListItem.listId, row.id), sql`${userListItem.tier} IS NULL`));
    return { kind: "tier", id: row.id, title: row.title, entityType, tray };
  }
  const own = (await bracketProgress([row.id])).get(row.id);
  if (!own || own.remaining === 0) return null;
  const sides = await sidesOf([own.next?.a, own.next?.b].map((ref) => ({ entityType, ref })));
  const a = sides.get(own.next?.a ?? "");
  const b = sides.get(own.next?.b ?? "");
  return {
    kind: "bracket",
    id: row.id,
    title: row.title,
    remaining: own.remaining,
    next: own.next && a && b ? { participants: own.next.participants, a: a.name, b: b.name } : null,
  };
}
