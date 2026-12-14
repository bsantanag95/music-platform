// Torneos (openspec: add-tournaments-phase3 y split-play-hub-phase1; specs play-hub y home-play): lo que reúnen la portada `/tournaments`,
// su vista de cuadros y las secciones de Inicio. Todo se lee en el servidor con las mismas reglas de visibilidad que el resto: un torneo
// aparece si tiene página (un cuadro público y visible, ADR 0083). Las tier lists y los Tops viven en Listas (`laminas/community.ts`).

import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { appUser, tournament, tournamentEntry, userFollow, userList, type TournamentEntityType } from "@/db/schema";
import { COMMUNITY_MIN_PLAYS } from "@/lib/brackets/community";
import type { ListingQuery } from "@/lib/listing";
import { getDuel, listPopularDuels, resolveSides, type DuelListItem, type DuelSideView, type DuelView } from "@/services/duels/duels";
import { listActiveLeagues, type LeagueListItem } from "@/services/leagues/leagues";
import { getLivePage, listLiveTournaments, type LiveListItem, type LivePage } from "@/services/live/live";
import { notBlockedByReader } from "@/services/lists/discovery";
import { bracketChampions, hasPage, originTitle, publicBracket } from "@/services/tournaments/tournaments";

/** Tope de cada estante del hub (spec play-hub). */
export const PLAY_SHELF_LIMIT = 12;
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

export interface PlayHub {
  /** Torneo en vivo destacado, con los cruces de su ronda. */
  live: LivePage | null;
  /** Duelo del momento, para votarlo en la portada. */
  duel: DuelView | null;
  tournaments: PlayTournament[];
  /** Ligas con temporada en curso (add-tournaments-phase5). */
  leagues: LeagueListItem[];
  duels: DuelListItem[];
}

/** Torneos con página, los más jugados primero. Una consulta más una por tipo para los campeones. */
export async function listPlayTournaments(limit = PLAY_SHELF_LIMIT, { offset = 0, entityType }: ListingQuery = {}): Promise<PlayTournament[]> {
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
    .where(and(hasPage(), entityType ? eq(tournament.entityType, entityType) : undefined))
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

/** El torneo en vivo que ya empezó y termina antes: los que están en curso van primero. */
async function findOpenLive(): Promise<LiveListItem | null> {
  const [first] = await listLiveTournaments(1);
  return first?.state === "open" ? first : null;
}

/** El torneo en vivo destacado, con los cruces de su ronda. `null` si no hay ninguno. */
async function getFeaturedLive(viewerId: string | null): Promise<LivePage | null> {
  const first = await findOpenLive();
  if (!first) return null;
  const page = await getLivePage(first.id, viewerId);
  return page?.current?.state === "open" ? page : null;
}

/** La portada de Torneos en paralelo. El duelo del momento es el primero de los enfrentamientos. */
export async function getPlayHub(viewerId: string | null): Promise<PlayHub> {
  const [live, tournaments, leagues, duels] = await Promise.all([
    getFeaturedLive(viewerId),
    listPlayTournaments(),
    listActiveLeagues(PLAY_SHELF_LIMIT),
    listPopularDuels(PLAY_SHELF_LIMIT + 1, { viewerId }),
  ]);
  const duel = duels[0] ? await getDuel(duels[0].id, viewerId) : null;
  // El del momento ya se vota arriba: no se repite en el estante, salvo que sea el único.
  const shelf = duel && duels.length > 1 ? duels.filter((entry) => entry.id !== duel.id) : duels;
  return { live, duel, tournaments, leagues, duels: shelf.slice(0, PLAY_SHELF_LIMIT) };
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
