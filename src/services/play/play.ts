// Torneos (openspec: add-tournaments-phase3 y split-play-hub-phase1; specs play-hub y home-play): lo que reúnen la portada `/tournaments`,
// su vista de cuadros y las secciones de Inicio. Todo se lee en el servidor con las mismas reglas de visibilidad que el resto: un torneo
// aparece si tiene página (un cuadro público y visible, ADR 0083). Las tier lists y los Tops viven en Listas (`laminas/community.ts`).

import { and, desc, eq, inArray, isNull, ne, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { appUser, tournament, tournamentEntry, userFollow, userList, type TournamentEntityType } from "@/db/schema";
import type { Instrument } from "@/lib/musicians";
import { COMMUNITY_MIN_PLAYS } from "@/lib/brackets/community";
import { FEATURED_MIN_RECENT_PLAYS, FEATURED_ROTATION, FEATURED_WINDOW_DAYS, OFFICIAL_FEATURED_DAYS, pickOfTheDay } from "@/lib/brackets/featured";
import { getDuels, listPopularDuelIds, listPopularDuels, resolveSides, type DuelListItem, type DuelSideView, type DuelView } from "@/services/duels/duels";
import { getLivePage, listLiveTournaments, type LiveListItem, type LivePage } from "@/services/live/live";
import { notBlockedByReader } from "@/services/lists/discovery";
import { getBracketPreview, type BracketPreview } from "@/services/tournaments/preview";
import { bracketProgress, hasPage, officialOrigin, originTitle, publicBracket } from "@/services/tournaments/tournaments";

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
  /** Solo en un torneo de músicos. */
  instrument: Instrument | null;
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
  /** Torneo oficial de la página, destacado por su publicación reciente (add-official-tournament-highlight). */
  official: boolean;
  preview: BracketPreview;
}

export interface PlayHub {
  /** Torneo en vivo destacado, con los cruces de su ronda. Ocupa el lugar del cuadro. */
  live: LivePage | null;
  /** Tanda de duelos para votar en la portada; con sesión, sin los ya votados o descartados. */
  batch: DuelView[];
  /** Cuadro destacado, si no hay un torneo en vivo. */
  bracket: FeaturedBracket | null;
}

/** Torneos con página, los más jugados primero. Una consulta más una por tipo para los campeones. */
async function readPlayTournaments(where: SQL | undefined, limit: number): Promise<PlayTournament[]> {
  const rows = await db
    .select({
      id: tournament.id,
      title: originTitle,
      entityType: tournament.entityType,
      instrument: tournament.instrument,
      // Participantes, no lugares: un cuadro con pases directos tiene menos (add-bracket-byes).
      size: sql<number>`(SELECT count(*)::int FROM tournament_entry e WHERE e.tournament_id = ${tournament.id})`,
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
    instrument: row.instrument,
    size: row.size,
    plays: row.plays,
    champion: row.championRef ? (champions.get(row.entityType)?.get(row.championRef) ?? null) : null,
  }));
}

/** El destacado dibuja la primera ronda de un cuadro: «El que gana sigue» y «Canción por canción» no la tienen. */
const BRACKETS_ONLY = inArray(tournament.format, ["knockout", "groups"]);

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
        BRACKETS_ONLY,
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

/**
 * El torneo oficial que se destaca (spec home-play y play-hub): publicado hace menos de `OFFICIAL_FEATURED_DAYS` días (su última acción
 * `publish`), con página (publicado y sin retirar) y, con sesión, sin cuadro de quien mira. El publicado más recientemente primero.
 */
export async function findOfficialFeatured(viewerId: string | null): Promise<PlayTournament | null> {
  const publishedAt = sql<Date>`(SELECT max(a.created_at) FROM editorial_action a WHERE a.list_id = "tournament"."origin_list_id" AND a.action = 'publish')`;
  const [row] = await db
    .select({ id: tournament.id })
    .from(tournament)
    .where(and(hasPage(), officialOrigin, sql`${publishedAt} > now() - make_interval(days => ${OFFICIAL_FEATURED_DAYS})`, viewerId ? notPlayedBy(viewerId) : undefined))
    .orderBy(desc(publishedAt), desc(tournament.id))
    .limit(1);
  if (!row) return null;
  const [entry] = await readPlayTournaments(eq(tournament.id, row.id), 1);
  return entry ?? null;
}

async function findFeaturedBracket(where: SQL | undefined, now: Date): Promise<{ tournament: PlayTournament; recentPlays: number | null } | null> {
  const busiest = await findBusiestBracket(where);
  if (busiest) {
    const [entry] = await readPlayTournaments(eq(tournament.id, busiest.id), 1);
    if (entry) return { tournament: entry, recentPlays: busiest.recent };
  }
  const entry = pickOfTheDay(await readPlayTournaments(and(BRACKETS_ONLY, where), FEATURED_ROTATION), now);
  return entry ? { tournament: entry, recentPlays: null } : null;
}

/**
 * El cuadro destacado de la portada (spec play-hub): el más jugado de la semana o, si ninguno llega al mínimo, uno de los más jugados de
 * siempre que cambia cada día. Sin los que quien mira ya jugó, salvo que los haya jugado todos. Un torneo oficial publicado hace poco y por jugar
 * tiene prioridad sobre ambos.
 */
export async function getFeaturedBracket(viewerId: string | null, now = new Date()): Promise<FeaturedBracket | null> {
  // Un torneo oficial reciente por jugar va primero (add-official-tournament-highlight).
  const official = await findOfficialFeatured(viewerId);
  const officialPreview = official ? await getBracketPreview(official.id) : null;
  if (official && officialPreview) {
    return { ...official, plays: officialPreview.plays, champion: officialPreview.champion, recentPlays: null, played: false, official: true, preview: officialPreview };
  }
  const fresh = await findFeaturedBracket(viewerId ? notPlayedBy(viewerId) : undefined, now);
  const found = fresh ?? (viewerId ? await findFeaturedBracket(undefined, now) : null);
  if (!found) return null;
  const preview = await getBracketPreview(found.tournament.id);
  if (!preview) return null;
  return { ...found.tournament, plays: preview.plays, champion: preview.champion, recentPlays: found.recentPlays, played: !fresh, official: false, preview };
}

/** El torneo en vivo que ya empezó y termina antes: los que están en curso van primero. */
async function findOpenLive(): Promise<LiveListItem | null> {
  const [first] = await listLiveTournaments(1);
  return first?.state === "open" ? first : null;
}

/** Lo que va junto a la tanda de duelos: un torneo en vivo que se esté votando o, si no hay, un cuadro. */
async function getFeaturedSlot(viewerId: string | null): Promise<Pick<PlayHub, "live" | "bracket">> {
  const open = await findOpenLive();
  const page = open ? await getLivePage(open.id, viewerId) : null;
  const live = page?.current?.state === "open" ? page : null;
  return { live, bracket: live ? null : await getFeaturedBracket(viewerId) };
}

/** La tanda de duelos, completa para votarla sin pedir nada más. */
async function getDuelBatch(viewerId: string | null): Promise<DuelView[]> {
  return getDuels(await listPopularDuelIds(PLAY_DUEL_BATCH, viewerId ? { unvotedBy: viewerId } : {}), viewerId);
}

/** Lo destacado de la portada de Torneos. La lista de abajo la lee `listTournaments`. */
export async function getPlayHub(viewerId: string | null): Promise<PlayHub> {
  const [slot, batch] = await Promise.all([getFeaturedSlot(viewerId), getDuelBatch(viewerId)]);
  return { ...slot, batch };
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
  const progress = await bracketProgress(rows.map((row) => row.id));
  const byType = new Map<TournamentEntityType, string[]>();
  for (const row of rows) {
    const own = progress.get(row.id);
    // Canción por canción lo gana uno de los lados, que no es del tipo de los participantes.
    const type = own?.versus?.sideType ?? (row.entityType as TournamentEntityType);
    if (own?.champion) byType.set(type, [...(byType.get(type) ?? []), own.champion]);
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
    champion: sides.get(progress.get(row.id)?.champion ?? "") ?? null,
  }));
}

export interface HomePlay {
  /** El torneo en vivo que se vota ahora y termina antes. */
  live: LiveListItem | null;
  duels: DuelListItem[];
  brackets: FollowedBracket[];
  /** El torneo oficial recién publicado que quien mira todavía no jugó. */
  official: PlayTournament | null;
}

/** "Para jugar" de Inicio con sesión: el torneo en vivo en curso, duelos que no votó y cuadros de quienes sigue. */
export async function getHomePlay(viewerId: string): Promise<HomePlay> {
  const [live, duels, brackets, official] = await Promise.all([
    findOpenLive(),
    listPopularDuels(HOME_PLAY_DUELS, { unvotedBy: viewerId }),
    listFollowedBrackets(viewerId),
    findOfficialFeatured(viewerId),
  ]);
  return { live, duels, brackets, official };
}
