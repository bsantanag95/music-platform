// Jugar (openspec: add-tournaments-phase3; specs play-hub y home-play): lo que reúnen el hub `/play` y las secciones de Inicio.
// Todo se lee en el servidor con las mismas reglas de visibilidad que el resto: un torneo aparece si tiene página (un cuadro
// público y visible, ADR 0083); una tier list o un Top, si es público, visible para moderación, de un perfil público, de una cuenta
// activa y sin bloqueo con quien mira.

import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { appUser, tournament, tournamentEntry, userFollow, userList, type TournamentEntityType } from "@/db/schema";
import { COMMUNITY_MIN_PLAYS } from "@/lib/brackets/community";
import { activeUserCondition } from "@/services/auth/account-status";
import { listPopularDuels, resolveSides, type DuelListItem, type DuelSideView } from "@/services/duels/duels";
import { listActiveLeagues, type LeagueListItem } from "@/services/leagues/leagues";
import { listLiveTournaments, type LiveListItem } from "@/services/live/live";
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

export interface PlayLamina {
  id: string;
  kind: "tier" | "top";
  title: string;
  username: string;
  displayName: string | null;
}

export interface PlayHub {
  /** Torneos en vivo sin terminar (add-tournaments-phase6). */
  live: LiveListItem[];
  tournaments: PlayTournament[];
  /** Ligas con temporada en curso (add-tournaments-phase5). */
  leagues: LeagueListItem[];
  duels: DuelListItem[];
  laminas: PlayLamina[];
}

/** Torneos con página, los más jugados primero. Una consulta más una por tipo para los campeones. */
export async function listPlayTournaments(limit = PLAY_SHELF_LIMIT): Promise<PlayTournament[]> {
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
    .where(hasPage())
    .orderBy(desc(tournament.plays), desc(tournament.createdAt), desc(tournament.id))
    .limit(limit);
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

/** Tier lists y Tops públicos, los actualizados más recientemente primero. */
export async function listPlayLaminas(viewerId: string | null, limit = PLAY_SHELF_LIMIT): Promise<PlayLamina[]> {
  const rows = await db
    .select({ id: userList.id, kind: userList.kind, title: userList.title, username: appUser.username, displayName: appUser.displayName })
    .from(userList)
    .innerJoin(appUser, eq(appUser.id, userList.ownerId))
    .where(
      and(
        inArray(userList.kind, ["tier", "top"]),
        eq(userList.audience, "public"),
        eq(userList.moderationStatus, "visible"),
        eq(appUser.profileVisibility, "public"),
        activeUserCondition(),
        isNull(userList.officialWithdrawnAt),
        notBlockedByReader(viewerId),
      ),
    )
    .orderBy(desc(userList.updatedAt), desc(userList.id))
    .limit(limit);
  return rows.map((row) => ({ ...row, kind: row.kind as PlayLamina["kind"] }));
}

/** Todo el hub en paralelo. */
export async function getPlayHub(viewerId: string | null): Promise<PlayHub> {
  const [live, tournaments, leagues, duels, laminas] = await Promise.all([
    listLiveTournaments(PLAY_SHELF_LIMIT),
    listPlayTournaments(),
    listActiveLeagues(PLAY_SHELF_LIMIT),
    listPopularDuels(PLAY_SHELF_LIMIT, { viewerId }),
    listPlayLaminas(viewerId),
  ]);
  return { live, tournaments, leagues, duels, laminas };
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
  duels: DuelListItem[];
  brackets: FollowedBracket[];
}

/** "Para jugar" de Inicio con sesión: duelos que no votó y cuadros de quienes sigue. */
export async function getHomePlay(viewerId: string): Promise<HomePlay> {
  const [duels, brackets] = await Promise.all([listPopularDuels(HOME_PLAY_DUELS, { unvotedBy: viewerId }), listFollowedBrackets(viewerId)]);
  return { duels, brackets };
}
