// Mis juegos (openspec: split-play-hub-phase2, spec my-games): todo lo que una persona armó o creó, con su estado. Una consulta `UNION ALL`
// ordena y recorta las cuatro fuentes; después cada tipo lee el detalle de sus ids por lote (design D4). Solo lo creado, nunca lo votado.
// El perfil (openspec: redesign-profile-tournaments) usa las mismas fuentes con un filtro de visibilidad y las caras de los participantes.

import { and, desc, eq, inArray, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { duel, league, leagueEntry, leagueSeason, liveEntry, liveTournament, userList, userListItem } from "@/db/schema";
import type { Instrument } from "@/lib/musicians";
import { bracketLayoutOf, type BracketFormat, type BracketLayout } from "@/lib/brackets/seed";
import { versusSideType, type VersusSide } from "@/lib/brackets/versus";
import type { DuelEntityType } from "@/lib/duels";
import { LISTING_PAGE_SIZE } from "@/lib/listing";
import { liveCalendar, type LiveCalendar } from "@/lib/live/rules";
import { LAMINA_CAPACITY, type LaminaFormat } from "@/services/laminas/laminas";
import { resolveSides, type DuelSideView } from "@/services/duels/duels";
import { BRACKET_FINISHED_SQL } from "@/services/laminas/final-round";
import { liveResults } from "@/services/live/results";
import { bracketProgress, type BracketStage } from "@/services/tournaments/tournaments";
import { liveVersusSidesOf, versusSidesOf, type VersusSides, type VersusSideType } from "@/services/tournaments/versus";
import type { Audience } from "@/services/social/types";

export const GAME_TABS = ["brackets", "rankings", "leagues", "live", "duels"] as const;
export type GameTab = (typeof GAME_TABS)[number];

interface GameBase {
  id: string;
  entityType: DuelEntityType;
  /** Hasta 4 participantes por siembra o posición, para la imagen de la tarjeta del perfil. Solo si se piden (`faces`). */
  faces?: DuelSideView[];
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
      /** «El que gana sigue» se nombra aparte: no es un cuadro para quien lo ve. */
      layout: BracketLayout;
      size: number;
      /** Cruces sin ganador; 0 con el cuadro completo. */
      remaining: number;
      /** En «Canción por canción», el disco o el artista que ganó. */
      champion: DuelSideView | null;
      /** Solo en «Canción por canción»: el marcador y si falta decir con quién se queda. */
      versus: { sideType: VersusSideType; score: Record<VersusSide, number>; winnerSide: VersusSide | null; tied: boolean } | null;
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
  | (GameBase & {
      kind: "live";
      title: string;
      hidden: boolean;
      calendar: LiveCalendar;
      /** En «Canción por canción», el disco o el artista que ganó. */
      champion: DuelSideView | null;
      /** Solo en un «Canción por canción» en vivo; `score` no existe hasta el cierre y `winnerSide` es nulo si terminó empatado. */
      versus: { sideType: VersusSideType; crossings: number; score: Record<VersusSide, number> | null; winnerSide: VersusSide | null } | null;
    })
  | (GameBase & { kind: "duel"; a: DuelSideView; b: DuelSideView; votes: number });

export type MyGameCounts = Record<GameTab, number>;

/** Lo último que quedó a medias y la persona puede terminar sola (design D6). */
export type PendingGame =
  | {
      kind: "bracket";
      id: string;
      title: string;
      remaining: number;
      /** Dónde quedó: la ronda (participantes que quedan, la fase de grupos o el duelo) y el cruce. */
      next: { stage: BracketStage; a: string; b: string } | null;
    }
  | { kind: "tier"; id: string; title: string; entityType: DuelEntityType; tray: number };

const LAMINA_GAMES = ["bracket", "tier", "top"] as const;

/**
 * Fuentes de cada pestaña: tipo, id y fecha de la última modificación propia. Votar o cerrar una ronda no toca ninguna: una liga se mueve al
 * empezar una temporada, y un torneo en vivo y un duelo conservan la de su alta.
 */
/**
 * Qué ve otra persona (spec profile-tournaments): los cuadros de esas audiencias y nada oculto por moderación. `undefined`, la dueña: todo.
 * Torneos en vivo, ligas y duelos son públicos: el filtro de audiencia no los toca.
 */
export interface GameVisibility {
  audiences: readonly Audience[];
}

function sourcesFor(ownerId: string, tab: GameTab | undefined, visibility?: GameVisibility, tabs: readonly GameTab[] = GAME_TABS): SQL {
  const visible = (alias: string) => (visibility ? sql` AND ${sql.raw(alias)}.moderation_status = 'visible'` : sql``);
  const audience = visibility
    ? sql` AND l.audience IN (${visibility.audiences.length > 0 ? sql.join(visibility.audiences.map((value) => sql`${value}`), sql`, `) : sql`NULL`})`
    : sql``;
  const lists = (kinds: SQL) =>
    sql`SELECT l.kind AS kind, l.id AS id, l.updated_at AS at FROM user_list l WHERE l.owner_id = ${ownerId} AND l.kind IN (${kinds})${audience}${visible("l")}`;
  const sources: Record<GameTab, SQL> = {
    brackets: lists(sql`'bracket'`),
    rankings: lists(sql`'tier', 'top'`),
    leagues: sql`SELECT 'league' AS kind, g.id AS id, (SELECT max(se.created_at) FROM league_season se WHERE se.league_id = g.id) AS at FROM league g WHERE g.owner_id = ${ownerId}${visible("g")}`,
    live: sql`SELECT 'live' AS kind, t.id AS id, t.created_at AS at FROM live_tournament t WHERE t.owner_id = ${ownerId}${visible("t")}`,
    duels: sql`SELECT 'duel' AS kind, d.id AS id, d.created_at AS at FROM duel d WHERE d.created_by = ${ownerId} AND d.kind = 'direct'`,
  };
  return tab ? sources[tab] : sql.join(tabs.map((key) => sources[key]), sql` UNION ALL `);
}

/** Cuántos hay en cada pestaña. */
export async function countMyGames(ownerId: string, visibility?: GameVisibility, tabs: readonly GameTab[] = GAME_TABS): Promise<MyGameCounts> {
  const rows = await db.execute<{ kind: MyGame["kind"]; n: number }>(
    sql`SELECT kind, count(*)::int AS n FROM (${sourcesFor(ownerId, undefined, visibility, tabs)}) s GROUP BY kind`,
  );
  const of = new Map([...rows].map((row) => [row.kind, Number(row.n)]));
  const n = (kind: MyGame["kind"]) => of.get(kind) ?? 0;
  return { brackets: n("bracket"), rankings: n("tier") + n("top"), leagues: n("league"), live: n("live"), duels: n("duel") };
}

export async function listMyGames(
  ownerId: string,
  {
    tab,
    limit = LISTING_PAGE_SIZE,
    offset = 0,
    visibility,
    tabs = GAME_TABS,
    faces = false,
  }: { tab?: GameTab; limit?: number; offset?: number; visibility?: GameVisibility; tabs?: readonly GameTab[]; faces?: boolean } = {},
): Promise<MyGame[]> {
  const rows = [
    ...(await db.execute<{ kind: MyGame["kind"]; id: string }>(
      sql`SELECT kind, id FROM (${sourcesFor(ownerId, tab, visibility, tabs)}) s ORDER BY at DESC, id DESC LIMIT ${limit} OFFSET ${offset}`,
    )),
  ];
  const idsOf = (...kinds: string[]) => rows.filter((row) => kinds.includes(row.kind)).map((row) => row.id);
  const details = await Promise.all([laminaGames(idsOf(...LAMINA_GAMES)), leagueGames(idsOf("league")), liveGames(idsOf("live")), duelGames(idsOf("duel"))]);
  const byId = new Map(details.flat().map((game) => [game.id, game]));
  const games = rows.flatMap((row) => byId.get(row.id) ?? []);
  return faces ? withFaces(games) : games;
}

/** Participantes que se muestran en la tarjeta. */
const FACES = 4;

/** Las caras de cada cuadro, torneo en vivo y liga, por lote: una consulta por fuente y una por tipo de entidad. */
async function withFaces(games: MyGame[]): Promise<MyGame[]> {
  const ids = (kind: MyGame["kind"]) => games.filter((game) => game.kind === kind).map((game) => game.id);
  const ranked = (partition: SQL, order: SQL) => sql`row_number() OVER (PARTITION BY ${partition} ORDER BY ${order})`;
  const [brackets, lives, leagues] = await Promise.all([
    ids("bracket").length === 0
      ? []
      : db
          .select({
            id: userListItem.listId,
            ref: sql<string>`COALESCE(${userListItem.artistId}, ${userListItem.releaseGroupId}, ${userListItem.recordingId})`,
            n: ranked(sql`${userListItem.listId}`, sql`${userListItem.position}, ${userListItem.id}`).as("n"),
          })
          .from(userListItem)
          .where(inArray(userListItem.listId, ids("bracket"))),
    ids("live").length === 0
      ? []
      : db
          .select({ id: liveEntry.tournamentId, ref: sql<string>`${liveEntry.ref}`, n: ranked(sql`${liveEntry.tournamentId}`, sql`${liveEntry.position}`).as("n") })
          .from(liveEntry)
          .where(inArray(liveEntry.tournamentId, ids("live"))),
    ids("league").length === 0
      ? []
      : db
          .select({
            id: leagueSeason.leagueId,
            ref: sql<string>`${leagueEntry.ref}`,
            // La temporada más nueva primero; dentro, por posición.
            n: ranked(sql`${leagueSeason.leagueId}`, sql`${leagueSeason.number} DESC, ${leagueEntry.position}, ${leagueEntry.divisionId}`).as("n"),
          })
          .from(leagueEntry)
          .innerJoin(leagueSeason, eq(leagueSeason.id, leagueEntry.seasonId))
          .where(inArray(leagueSeason.leagueId, ids("league"))),
  ]);
  const refsOf = new Map<string, string[]>();
  for (const row of [...brackets, ...lives, ...leagues].sort((x, y) => Number(x.n) - Number(y.n))) {
    if (Number(row.n) > FACES) continue;
    refsOf.set(row.id, [...(refsOf.get(row.id) ?? []), row.ref]);
  }
  // «Canción por canción» muestra sus dos lados, no lo que compite.
  const versusIds = (kind: "bracket" | "live") => games.flatMap((game) => (game.kind === kind && game.versus ? [game.id] : []));
  const [played, live] = await Promise.all([versusFaces(versusIds("bracket")), liveVersusSidesOf(versusIds("live"))]);
  const versus = new Map([...played, ...live]);
  const sides = await sidesOf(games.flatMap((game) => (versus.has(game.id) ? [] : (refsOf.get(game.id) ?? []).map((ref) => ({ entityType: game.entityType, ref })))));
  return games.map((game) => {
    const pair = versus.get(game.id);
    if (pair) return { ...game, faces: [pair.a, pair.b] };
    const refs = refsOf.get(game.id);
    return refs ? { ...game, faces: refs.flatMap((ref) => sides.get(ref) ?? []) } : game;
  });
}

/** Los dos lados de cada partida canción por canción, por id de la partida. */
async function versusFaces(ids: string[]): Promise<Map<string, VersusSides>> {
  if (ids.length === 0) return new Map();
  const rows = await db.select({ id: userList.id, tournamentId: userList.tournamentId }).from(userList).where(inArray(userList.id, ids));
  const sides = await versusSidesOf(rows.map((row) => row.tournamentId!));
  return new Map(rows.flatMap((row) => (sides.get(row.tournamentId!) ? [[row.id, sides.get(row.tournamentId!)!] as const] : [])));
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
  const sides = await sidesOf(
    rows.map((row) => {
      const own = progress.get(row.id);
      return { entityType: own?.versus?.sideType ?? (row.entityType as DuelEntityType), ref: own?.champion };
    }),
  );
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
      layout: bracketLayoutOf(row.format as BracketFormat),
      // Participantes, no lugares: un cuadro con pases directos tiene menos (add-bracket-byes).
      size: row.items,
      remaining: own?.remaining ?? 0,
      champion: sides.get(own?.champion ?? "") ?? null,
      versus: own?.versus ?? null,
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
  const [rows, results] = await Promise.all([db.select().from(liveTournament).where(inArray(liveTournament.id, ids)), liveResults(ids)]);
  const duels = await liveVersusSidesOf(rows.flatMap((row) => (row.format === "versus" ? [row.id] : [])));
  const champions = await sidesOf(rows.flatMap((row) => (row.format === "versus" ? [] : [{ entityType: row.entityType, ref: results.get(row.id)?.winnerRef }])));
  const now = new Date();
  return rows.map((row) => {
    const sides = duels.get(row.id);
    const result = results.get(row.id);
    const winnerSide = result?.versus?.winner ?? null;
    return {
      kind: "live",
      id: row.id,
      title: row.title,
      entityType: row.entityType,
      hidden: row.moderationStatus === "hidden",
      calendar: liveCalendar(row, now),
      champion: sides ? winnerSide && sides[winnerSide] : (champions.get(result?.winnerRef ?? "") ?? null),
      versus: sides ? { sideType: versusSideType(sides.mode), crossings: row.size / 2, score: result?.versus?.score ?? null, winnerSide } : null,
    };
  });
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

/** El cuadro sin campeón o la tier list con ítems en la bandeja que se tocó último. `null` si no hay ninguno. Un Top no cuenta. */
export async function getPendingGame(ownerId: string): Promise<PendingGame | null> {
  const [row] = await db
    .select({ id: userList.id, kind: userList.kind, title: userList.title, entityType: userList.entityType })
    .from(userList)
    .where(
      and(
        eq(userList.ownerId, ownerId),
        sql`((${userList.kind} = 'bracket' AND NOT ${BRACKET_FINISHED_SQL})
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
    next: own.next && a && b ? { stage: own.next.stage, a: a.name, b: b.name } : null,
  };
}
