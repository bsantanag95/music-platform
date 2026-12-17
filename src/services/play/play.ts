// Torneos (openspec: add-tournaments-phase3 y split-play-hub-phase1; specs play-hub y home-play): lo que reúnen la portada `/tournaments`,
// su vista de cuadros y las secciones de Inicio. Todo se lee en el servidor con las mismas reglas de visibilidad que el resto: un torneo
// aparece si tiene página (un cuadro público y visible, ADR 0083). Las tier lists y los Tops viven en Listas (`laminas/community.ts`).

import { and, desc, eq, inArray, isNull, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { appUser, tournament, tournamentEntry, userFollow, userList, type TournamentEntityType } from "@/db/schema";
import { COMMUNITY_MIN_PLAYS } from "@/lib/brackets/community";
import { FEATURED_MIN_RECENT_PLAYS, FEATURED_ROTATION, FEATURED_WINDOW_DAYS, pickOfTheDay } from "@/lib/brackets/featured";
import type { ListingQuery } from "@/lib/listing";
import { getDuels, listPopularDuelIds, listPopularDuels, resolveSides, type DuelListItem, type DuelSideView, type DuelView } from "@/services/duels/duels";
import { listActiveLeagues, type LeagueListItem } from "@/services/leagues/leagues";
import { getLivePage, listLiveTournaments, type LiveListItem, type LivePage } from "@/services/live/live";
import { notBlockedByReader } from "@/services/lists/discovery";
import { getBracketPreview, type BracketPreview } from "@/services/tournaments/preview";
import { bracketChampions, hasPage, originTitle, publicBracket } from "@/services/tournaments/tournaments";

/** Tope de cada estante del hub (spec play-hub). */
export const PLAY_SHELF_LIMIT = 12;
/** Duelos de la tanda de la portada (redesign-tournaments-home-phase1). */
export const PLAY_DUEL_BATCH = 5;
/** "Para jugar" de Inicio con sesión (spec home-play). */
export const HOME_PLAY_DUELS = 3;
export const HOME_PLAY_BRACKETS = 4;

export interface PlayTournament {
  id: string;
  /** Título del cuadro original si se puede ver; `null` → la página genera uno por tipo y tamaño. */
  title: string | null;
  entityType: TournamentEntityType;
  size: number;
  plays: number;
  /** Campeón de la comunidad, solo desde las jugadas mínimas. */
  champion: DuelSideView | null;
}

/** El cuadro que destaca la portada, con sus primeros cruces. */
export interface FeaturedBracket extends PlayTournament {
  /** Jugadas de la última semana, solo si por eso se destaca; `null` si tocó por rotación. */
  recentPlays: number | null;
  /** Quien mira ya lo jugó (porque ya los jugó todos): se enlaza al torneo en vez de invitar a jugar. */
  played: boolean;
  preview: BracketPreview;
}

export interface PlayHub {
  /** Torneo en vivo destacado, con los cruces de su ronda. Ocupa el lugar del cuadro. */
  live: LivePage | null;
  /** Hay un torneo en vivo que se vota o que va a empezar. */
  anyLive: boolean;
  /** Tanda de duelos para votar en la portada; con sesión, sin los ya votados o descartados. */
  batch: DuelView[];
  /** Cuadro destacado, si no hay un torneo en vivo. */
  bracket: FeaturedBracket | null;
  /** Estantes: sin lo que ya se destaca arriba. */
  tournaments: PlayTournament[];
  /** Ligas con temporada en curso (add-tournaments-phase5). */
  leagues: LeagueListItem[];
  duels: DuelListItem[];
}

/** Torneos con página, los más jugados primero. Una consulta más una por tipo para los campeones. */
export async function listPlayTournaments(limit = PLAY_SHELF_LIMIT, { offset = 0, entityType }: ListingQuery = {}): Promise<PlayTournament[]> {
  return readPlayTournaments(entityType ? eq(tournament.entityType, entityType) : undefined, limit, offset);
}

async function readPlayTournaments(where: SQL | undefined, limit: number, offset = 0): Promise<PlayTournament[]> {
  const rows = await db
    .select({
      id: tournament.id,
      title: originTitle,
      entityType: tournament.entityType,
      size: tournament.size,
      plays: tournament.plays,
      championRef: tournamentEntry.ref,
    })
    .from(tournament)
    .leftJoin(
      tournamentEntry,
      and(eq(tournamentEntry.tournamentId, tournament.id), eq(tournamentEntry.seed, tournament.championSeed), sql`${tournament.plays} >= ${COMMUNITY_MIN_PLAYS}`),
    )
    .where(and(hasPage(), where))
    .orderBy(desc(tournament.plays), desc(tournament.createdAt), desc(tournament.id))
    .limit(limit)
    .offset(offset);
  const champions = new Map<TournamentEntityType, Map<string, DuelSideView>>();
  const types = [...new Set(rows.filter((row) => row.championRef).map((row) => row.entityType))];
  await Promise.all(
    types.map(async (type) =>
      champions.set(type, await resolveSides(type, rows.filter((row) => row.entityType === type && row.championRef).map((row) => row.championRef!))),
    ),
  );
  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    entityType: row.entityType,
    size: row.size,
    plays: row.plays,
    champion: row.championRef ? (champions.get(row.entityType)?.get(row.championRef) ?? null) : null,
  }));
}

/** Cantidad de torneos con página, para paginar su vista. */
export async function countPlayTournaments(entityType?: TournamentEntityType): Promise<number> {
  return db.$count(tournament, and(hasPage(), entityType ? eq(tournament.entityType, entityType) : undefined));
}

/** Quien mira no tiene un cuadro en ese torneo. */
const notPlayedBy = (viewerId: string) => sql`NOT EXISTS (SELECT 1 FROM user_list m WHERE m.owner_id = ${viewerId} AND m.tournament_id = "tournament"."id")`;

/**
 * El torneo más jugado de la última semana, con cuántas jugadas. Cuenta lo mismo que `tournament.plays` (cuadros visibles de cuentas activas
 * con alguna elección a mano), sin mirar su audiencia ni decir de quién son.
 */
async function findBusiestBracket(where: SQL | undefined): Promise<{ id: string; recent: number } | null> {
  const recent = sql<number>`count(*)::int`;
  const [row] = await db
    .select({ id: tournament.id, recent })
    .from(tournament)
    .innerJoin(userList, eq(userList.tournamentId, tournament.id))
    .innerJoin(appUser, eq(appUser.id, userList.ownerId))
    .where(
      and(
        hasPage(),
        where,
        sql`${userList.createdAt} > now() - make_interval(days => ${FEATURED_WINDOW_DAYS})`,
        eq(userList.moderationStatus, "visible"),
        isNull(appUser.deactivatedAt),
        sql`EXISTS (SELECT 1 FROM bracket_pick p WHERE p.list_id = "user_list"."id" AND NOT p.automatic)`,
      ),
    )
    .groupBy(tournament.id)
    .having(sql`count(*) >= ${FEATURED_MIN_RECENT_PLAYS}`)
    .orderBy(desc(recent), desc(tournament.plays), desc(tournament.id))
    .limit(1);
  return row ?? null;
}

async function findFeaturedBracket(where: SQL | undefined, now: Date): Promise<{ tournament: PlayTournament; recentPlays: number | null } | null> {
  const busiest = await findBusiestBracket(where);
  if (busiest) {
    const [entry] = await readPlayTournaments(eq(tournament.id, busiest.id), 1);
    if (entry) return { tournament: entry, recentPlays: busiest.recent };
  }
  const entry = pickOfTheDay(await readPlayTournaments(where, FEATURED_ROTATION), now);
  return entry ? { tournament: entry, recentPlays: null } : null;
}

/**
 * El cuadro destacado de la portada (spec play-hub): el más jugado de la semana o, si ninguno llega al mínimo, uno de los más jugados de
 * siempre que cambia cada día. Sin los que quien mira ya jugó, salvo que los haya jugado todos.
 */
export async function getFeaturedBracket(viewerId: string | null, now = new Date()): Promise<FeaturedBracket | null> {
  const fresh = await findFeaturedBracket(viewerId ? notPlayedBy(viewerId) : undefined, now);
  const found = fresh ?? (viewerId ? await findFeaturedBracket(undefined, now) : null);
  if (!found) return null;
  const preview = await getBracketPreview(found.tournament.id);
  if (!preview) return null;
  return { ...found.tournament, plays: preview.plays, champion: preview.champion, recentPlays: found.recentPlays, played: !fresh, preview };
}

/** El primer torneo en vivo sin terminar: los que están en curso van primero, el que termina antes arriba. */
async function findNextLive(): Promise<LiveListItem | null> {
  const [first] = await listLiveTournaments(1);
  return first ?? null;
}

/** El torneo en vivo que ya empezó y termina antes. */
async function findOpenLive(): Promise<LiveListItem | null> {
  const first = await findNextLive();
  return first?.state === "open" ? first : null;
}

/** Lo que va junto a la tanda de duelos: un torneo en vivo que se esté votando o, si no hay, un cuadro. */
async function getFeaturedSlot(viewerId: string | null): Promise<Pick<PlayHub, "live" | "bracket" | "anyLive">> {
  const next = await findNextLive();
  const page = next?.state === "open" ? await getLivePage(next.id, viewerId) : null;
  const live = page?.current?.state === "open" ? page : null;
  return { live, bracket: live ? null : await getFeaturedBracket(viewerId), anyLive: next !== null };
}

/** La tanda de duelos, completa para votarla sin pedir nada más. */
async function getDuelBatch(viewerId: string | null): Promise<DuelView[]> {
  return getDuels(await listPopularDuelIds(PLAY_DUEL_BATCH, viewerId ? { unvotedBy: viewerId } : {}), viewerId);
}

/** La portada de Torneos en paralelo. Los estantes piden de más para poder quitar lo destacado sin quedar cortos. */
export async function getPlayHub(viewerId: string | null): Promise<PlayHub> {
  const [slot, batch, tournaments, leagues, duels] = await Promise.all([
    getFeaturedSlot(viewerId),
    getDuelBatch(viewerId),
    listPlayTournaments(PLAY_SHELF_LIMIT + 1),
    listActiveLeagues(PLAY_SHELF_LIMIT),
    listPopularDuels(PLAY_SHELF_LIMIT + PLAY_DUEL_BATCH, { viewerId }),
  ]);
  const featured = new Set(batch.map((entry) => entry.id));
  return {
    ...slot,
    batch,
    leagues,
    tournaments: tournaments.filter((entry) => entry.id !== slot.bracket?.id).slice(0, PLAY_SHELF_LIMIT),
    duels: duels.filter((entry) => !featured.has(entry.id)).slice(0, PLAY_SHELF_LIMIT),
  };
}

/** Duelo destacado de Inicio sin sesión: el más popular (spec home-play). `null` sin duelos. */
export async function getFeaturedDuelId(): Promise<string | null> {
  const [first] = await listPopularDuels(1);
  return first?.id ?? null;
}

export interface FollowedBracket {
  id: string;
  title: string;
  username: string;
  displayName: string | null;
  champion: DuelSideView | null;
}

/** Cuadros públicos recientes de cuentas que sigue, sin los de torneos que ya jugó. */
export async function listFollowedBrackets(viewerId: string, limit = HOME_PLAY_BRACKETS): Promise<FollowedBracket[]> {
  const rows = await db
    .select({
      id: userList.id,
      title: userList.title,
      entityType: userList.entityType,
      username: appUser.username,
      displayName: appUser.displayName,
    })
    .from(userList)
    .innerJoin(appUser, eq(appUser.id, userList.ownerId))
    .where(
      and(
        publicBracket(),
        notBlockedByReader(viewerId),
        inArray(
          userList.ownerId,
          db.select({ id: userFollow.followedId }).from(userFollow).where(and(eq(userFollow.followerId, viewerId), eq(userFollow.status, "accepted"))),
        ),
        sql`NOT EXISTS (SELECT 1 FROM user_list m WHERE m.owner_id = ${viewerId} AND m.tournament_id = "user_list"."tournament_id")`,
      ),
    )
    .orderBy(desc(userList.updatedAt), desc(userList.id))
    .limit(limit);
  if (rows.length === 0) return [];
  const champions = await bracketChampions(rows.map((row) => row.id));
  const byType = new Map<TournamentEntityType, string[]>();
  for (const row of rows) {
    const ref = champions.get(row.id);
    if (ref) byType.set(row.entityType as TournamentEntityType, [...(byType.get(row.entityType as TournamentEntityType) ?? []), ref]);
  }
  const sides = new Map<string, DuelSideView>();
  await Promise.all(
    [...byType.entries()].map(async ([type, refs]) => {
      for (const [ref, view] of await resolveSides(type, refs)) sides.set(ref, view);
    }),
  );
  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    username: row.username,
    displayName: row.displayName,
    champion: sides.get(champions.get(row.id) ?? "") ?? null,
  }));
}

export interface HomePlay {
  /** El torneo en vivo que se vota ahora y termina antes. */
  live: LiveListItem | null;
  duels: DuelListItem[];
  brackets: FollowedBracket[];
}

/** "Para jugar" de Inicio con sesión: el torneo en vivo en curso, duelos que no votó y cuadros de quienes sigue. */
export async function getHomePlay(viewerId: string): Promise<HomePlay> {
  const [live, duels, brackets] = await Promise.all([findOpenLive(), listPopularDuels(HOME_PLAY_DUELS, { unvotedBy: viewerId }), listFollowedBrackets(viewerId)]);
  return { live, duels, brackets };
}
