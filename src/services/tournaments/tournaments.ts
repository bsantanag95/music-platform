// Torneos: página pública, sección del catálogo y cuadros del perfil (openspec: add-tournaments-phase2; specs tournament-page,
// entity-tournaments-section, profile-tournaments; ADR 0083).
//
// Un torneo "tiene página" mientras al menos uno de sus cuadros es público y visible: audiencia pública, sin ocultar por
// moderación, de un perfil público y una cuenta activa. Sin página no hay título que mostrar ni palmarés: el torneo no tiene
// texto propio, su título es el del cuadro original mientras ese cuadro se pueda ver.

import { and, desc, eq, exists, gte, inArray, isNull, not, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import {
  appUser,
  bracketPick,
  tournament,
  userFollow,
  tournamentEntry,
  tournamentSide,
  userBlock,
  userList,
  userListItem,
  type TournamentEntityType,
  type TournamentFormat,
} from "@/db/schema";
import { COMMUNITY_MIN_PLAYS, type CommunityBasis } from "@/lib/brackets/community";
import { bracketChampion, bracketLayoutOf, bracketRounds, nextOpenMatch, roundMatches, type BracketFormat } from "@/lib/brackets/seed";
import { musicianBands } from "@/services/catalog/musicians";
import { listEntityDuels, resolveSides, type DuelSideView, type EntityDuel } from "@/services/duels/duels";
import { ApiError } from "@/lib/api/errors";
import { CURATOR_USERNAME } from "@/services/discovery/constants";
import type { Instrument } from "@/lib/musicians";
import { bracketOwnerUsername, getUserBracket, joinTournament, ownBracketInTournament, type BracketDetail, type BracketPickInput } from "@/services/laminas/brackets";
import { listenLinksOf } from "@/services/listen-links/read";
import { compareStats } from "@/lib/brackets/stats";
import { otherSide, versusCommunity, versusEntryType, versusSideType, versusState, type VersusCommunity, type VersusMode, type VersusSide, type VersusVotes } from "@/lib/brackets/versus";
import type { EntryOrder } from "@/lib/brackets/winner-stays";
import { ensureTournamentFresh, type StoredCommunityMatch, type StoredTournamentStats } from "./recompute";
import { versusSidesOf, type StoredVersusResult, type VersusSides, type VersusSideType } from "./versus";

/** Condiciones de un cuadro público y visible para cualquiera (requiere el join con `app_user`). */
export function publicBracket(): SQL {
  return and(
    eq(userList.kind, "bracket"),
    eq(userList.audience, "public"),
    eq(userList.moderationStatus, "visible"),
    eq(appUser.profileVisibility, "public"),
    isNull(appUser.deactivatedAt),
  )!;
}

/** Torneo oficial (add-official-tournaments): su cuadro de origen es de la cuenta curadora (subconsulta correlacionada con `tournament`). */
export const officialOrigin = sql<boolean>`EXISTS (
  SELECT 1 FROM user_list o JOIN app_user u ON u.id = o.owner_id
  WHERE o.id = "tournament"."origin_list_id" AND u.username = ${CURATOR_USERNAME}
)`;

/** Torneo oficial sin publicar o retirado: su origen es de la cuenta curadora y no es público. Retirarlo lo oculta aunque otros publiquen su cuadro. */
const officialUnpublished = sql<boolean>`EXISTS (
  SELECT 1 FROM user_list o JOIN app_user u ON u.id = o.owner_id
  WHERE o.id = "tournament"."origin_list_id" AND u.username = ${CURATOR_USERNAME} AND o.audience <> 'public'
)`;

/** El torneo tiene al menos un cuadro público y visible (subconsulta correlacionada con `tournament`) y no es un oficial sin publicar. */
export function hasPage(): SQL {
  return and(
    exists(
      db
        .select({ one: sql`1` })
        .from(userList)
        .innerJoin(appUser, eq(appUser.id, userList.ownerId))
        .where(and(eq(userList.tournamentId, tournament.id), publicBracket())),
    ),
    not(officialUnpublished),
  )!;
}

/** Si el torneo es oficial y está sin publicar o retirado: no se abre ni se juega, ni siquiera desde el cuadro público de otra persona. */
async function isOfficialClosed(id: string): Promise<boolean> {
  const [row] = await db.select({ id: tournament.id }).from(tournament).where(and(eq(tournament.id, id), officialUnpublished)).limit(1);
  return Boolean(row);
}

/** Cuáles de estos torneos son oficiales, en una consulta. */
export async function officialTournamentIds(ids: readonly string[]): Promise<Set<string>> {
  if (ids.length === 0) return new Set();
  const rows = await db.select({ id: tournament.id }).from(tournament).where(and(inArray(tournament.id, [...ids]), officialOrigin));
  return new Set(rows.map((row) => row.id));
}

/** Título del cuadro original si es público y visible; `null` → título generado por tipo y tamaño. */
export const originTitle = sql<string | null>`(
  SELECT l.title FROM user_list l JOIN app_user u ON u.id = l.owner_id
  WHERE l.id = "tournament"."origin_list_id" AND l.audience = 'public' AND l.moderation_status = 'visible'
    AND u.profile_visibility = 'public' AND u.deactivated_at IS NULL
)`;

export interface CommunityMatchView {
  round: number;
  slot: number;
  a: DuelSideView;
  b: DuelSideView;
  winner: DuelSideView;
  directVotes: number;
  basis: CommunityBasis;
}

export interface TournamentBracketSummary {
  id: string;
  title: string;
  username: string;
  displayName: string | null;
  champion: DuelSideView | null;
}

export interface TournamentStatsRow {
  side: DuelSideView;
  champion: number;
  finals: number;
  won: number;
  played: number;
  typicalRound: number | null;
}

export interface TournamentPage {
  id: string;
  /** Título del cuadro original; `null` si no se puede ver (la página genera uno por tipo y tamaño). */
  title: string | null;
  entityType: TournamentEntityType;
  /** Torneo oficial de la página (add-official-tournaments). */
  official: boolean;
  /** El cuadro oficial (origen del torneo), para que un admin llegue a sus controles; `null` si el torneo no es oficial. */
  officialBracketId: string | null;
  /** Solo en un torneo de músicos (add-musician-tournaments). */
  instrument: Instrument | null;
  size: number;
  /** Eliminación directa, grupos + eliminación (add-tournaments-phase4), «El que gana sigue» (add-winner-stays-format) o «Canción por canción» (add-versus-albums). */
  layout: TournamentFormat;
  /** Solo en «El que gana sigue». */
  entryOrder: EntryOrder | null;
  plays: number;
  minPlays: number;
  /**
   * Cuadro de la comunidad, desde `minPlays` jugadas: `rounds` son las de eliminación y `groupMatches`, los duelos de grupo resueltos
   * (round 0; vacío en eliminación directa). Las tablas salen de ellos con las reglas del formato.
   */
  community: { rounds: CommunityMatchView[][]; groupMatches: CommunityMatchView[]; champion: DuelSideView; finalist: DuelSideView } | null;
  /**
   * Estadísticas por participante (add-tournament-stats), desde `minPlays` jugadas y ya ordenadas para la tabla. `finished` son los
   * cuadros con la final elegida a mano; `typicalRound` va de 0 (fase de grupos) a `finalRound + 1` (campeón).
   */
  stats: { finished: number; finalRound: number; rows: TournamentStatsRow[] } | null;
  /**
   * «El que gana sigue», desde `minPlays` jugadas: con quién terminaron las partidas y la racha más larga de cada uno, de mayor a menor. Cuenta
   * las de cualquier audiencia, sin decir de quién son.
   */
  winnerStays: { finished: number; champions: { side: DuelSideView; count: number }[]; runs: { side: DuelSideView; run: number }[] } | null;
  /** Solo en «Canción por canción»: los dos discos y, desde `minPlays` jugadas, qué votó la gente en cada cruce. */
  versus: (VersusSides & { community: (VersusCommunity & { crossings: VersusVotes[] }) | null }) | null;
  /** Participantes en orden de siembra de origen; en «Canción por canción», de a pares (A, B, A, B…). */
  entries: DuelSideView[];
  /** En un torneo de músicos, hasta dos bandas de cada participante, por su id. */
  bands: Record<string, string[]>;
  brackets: TournamentBracketSummary[];
  /** El cuadro de quien mira en este torneo, si ya lo jugó. */
  viewerBracketId: string | null;
}

const BRACKETS_SHOWN = 60;
/** Rachas que muestra la página de «El que gana sigue». */
const RUNS_SHOWN = 6;

/** Dueños bloqueados por quien mira o que bloquearon a quien mira, entre `ownerIds`. */
async function blockedOwners(viewerId: string | null, ownerIds: string[]): Promise<Set<string>> {
  if (!viewerId || ownerIds.length === 0) return new Set();
  const rows = await db
    .select({ blockerId: userBlock.blockerId, blockedId: userBlock.blockedId })
    .from(userBlock)
    .where(
      or(
        and(eq(userBlock.blockerId, viewerId), inArray(userBlock.blockedId, ownerIds)),
        and(eq(userBlock.blockedId, viewerId), inArray(userBlock.blockerId, ownerIds)),
      ),
    );
  return new Set(rows.map((row) => (row.blockerId === viewerId ? row.blockedId : row.blockerId)));
}

function groupByList<T extends { listId: string }>(rows: T[]): Map<string, T[]> {
  const result = new Map<string, T[]>();
  for (const row of rows) {
    const own = result.get(row.listId);
    if (own) own.push(row);
    else result.set(row.listId, [row]);
  }
  return result;
}

/** Cómo va un cuadro personal. Los participantes van por su referencia del catálogo. */
export interface BracketProgress {
  /** Lo que falta: cruces sin ganador, también los que aún no tienen participantes. En «Canción por canción», además, la pregunta del empate. */
  remaining: number;
  /** En «Canción por canción», el disco o el artista que ganó. */
  champion: string | null;
  versus: { sideType: VersusSideType; score: Record<VersusSide, number>; winnerSide: VersusSide | null; tied: boolean } | null;
  /** El primer cruce por elegir y quiénes son. */
  next: { stage: BracketStage; a: string; b: string } | null;
}

/** Dónde está un cruce: cuántos quedan en su ronda, la fase de grupos o, en «El que gana sigue» y «Canción por canción», qué duelo es. */
export type BracketStage = number | "groups" | { duel: number; total: number };

/** Campeón (ref del catálogo) de cada cuadro que lo tiene, en lote. */
export async function bracketChampions(listIds: string[]): Promise<Map<string, string>> {
  const progress = await bracketProgress(listIds);
  return new Map([...progress].flatMap(([id, own]) => (own.champion ? [[id, own.champion] as const] : [])));
}

/** Avance de cada cuadro con las mismas rondas que muestra el editor, en lote: tres consultas para todos, y una más si hay «Canción por canción». */
export async function bracketProgress(listIds: string[]): Promise<Map<string, BracketProgress>> {
  if (listIds.length === 0) return new Map();
  const [formats, items, picks] = await Promise.all([
    db.select({ id: userList.id, format: userList.laminaFormat, tieSide: userList.tieSide, tournamentId: userList.tournamentId }).from(userList).where(inArray(userList.id, listIds)),
    db
      .select({
        listId: userListItem.listId,
        id: userListItem.id,
        ref: sql<string>`COALESCE(${userListItem.artistId}, ${userListItem.releaseGroupId}, ${userListItem.recordingId})`,
      })
      .from(userListItem)
      .where(inArray(userListItem.listId, listIds))
      .orderBy(userListItem.listId, userListItem.position, userListItem.id),
    db
      .select({ listId: bracketPick.listId, round: bracketPick.round, slot: bracketPick.slot, winner: bracketPick.winnerItemId, automatic: bracketPick.automatic })
      .from(bracketPick)
      .where(inArray(bracketPick.listId, listIds)),
  ]);
  const layoutOf = new Map(formats.map((row) => [row.id, bracketLayoutOf(row.format as BracketFormat)]));
  const itemsOf = groupByList(items);
  const picksOf = groupByList(picks);
  const versusLists = formats.filter((row) => layoutOf.get(row.id) === "versus");
  const sideRows = versusLists.length
    ? await db
        .select({ tournamentId: tournamentSide.tournamentId, side: tournamentSide.side, albumId: tournamentSide.releaseGroupId, artistId: tournamentSide.artistId })
        .from(tournamentSide)
        .where(inArray(tournamentSide.tournamentId, versusLists.map((row) => row.tournamentId!)))
    : [];
  const versusOf = new Map(versusLists.map((row) => [row.id, row]));
  const result = new Map<string, BracketProgress>();
  for (const listId of layoutOf.keys()) {
    const own = itemsOf.get(listId) ?? [];
    const duel = versusOf.get(listId);
    const state = duel ? versusState(own.map((item) => item.id), picksOf.get(listId) ?? [], duel.tieSide) : null;
    const sides = duel ? sideRows.filter((side) => side.tournamentId === duel.tournamentId) : [];
    const winner = state?.winner ? sides.find((side) => side.side === state.winner) : null;
    const rounds = bracketRounds(
      own.map((item) => item.id),
      picksOf.get(listId) ?? [],
      layoutOf.get(listId),
    );
    const refOf = new Map(own.map((item) => [item.id, item.ref]));
    const open = nextOpenMatch(rounds);
    result.set(listId, {
      remaining: rounds.flat().filter((match) => match.winner === null).length + (state?.tied && !state.finished ? 1 : 0),
      champion: state
        ? (winner?.albumId ?? winner?.artistId ?? null)
        : (refOf.get(bracketChampion(rounds) ?? "") ?? null),
      versus: state ? { sideType: sides[0]?.artistId ? "artist" : "release-group", score: state.score, winnerSide: state.winner, tied: state.tied } : null,
      next: open
        ? {
            stage:
              layoutOf.get(listId) === "winner_stays"
                ? { duel: open.round, total: rounds.length }
                : state
                  ? { duel: open.slot + 1, total: state.total }
                  : open.round === 0
                    ? "groups"
                    : roundMatches(rounds, open.round).length * 2,
            a: refOf.get(open.a!)!,
            b: refOf.get(open.b!)!,
          }
        : null,
    });
  }
  return result;
}

/** La página del torneo; `null` si no existe o ningún cuadro es público y visible (404). */
export async function getTournamentPage(id: string, viewerId: string | null): Promise<TournamentPage | null> {
  // Un torneo oficial sin publicar o retirado no abre aunque alguien haya publicado su propio cuadro.
  const [open] = await db.select({ id: tournament.id }).from(tournament).where(and(eq(tournament.id, id), hasPage())).limit(1);
  if (!open) return null;
  const visible = await db
    .select({ id: userList.id, title: userList.title, ownerId: userList.ownerId, username: appUser.username, displayName: appUser.displayName })
    .from(userList)
    .innerJoin(appUser, eq(appUser.id, userList.ownerId))
    .where(and(eq(userList.tournamentId, id), publicBracket()))
    .orderBy(desc(userList.updatedAt), desc(userList.id))
    .limit(BRACKETS_SHOWN);
  if (visible.length === 0) return null;

  await ensureTournamentFresh(id);
  const [row] = await db
    .select({
      id: tournament.id,
      entityType: tournament.entityType,
      instrument: tournament.instrument,
      size: tournament.size,
      format: tournament.format,
      entryOrder: tournament.entryOrder,
      plays: tournament.plays,
      result: tournament.result,
      stats: tournament.stats,
      championSeed: tournament.championSeed,
      finalistSeed: tournament.finalistSeed,
      title: originTitle,
      official: officialOrigin,
      originListId: tournament.originListId,
    })
    .from(tournament)
    .where(eq(tournament.id, id))
    .limit(1);
  if (!row) return null;

  const entryRows = await db
    .select({ seed: tournamentEntry.seed, ref: tournamentEntry.ref })
    .from(tournamentEntry)
    .where(eq(tournamentEntry.tournamentId, id))
    .orderBy(tournamentEntry.seed);
  const blocked = await blockedOwners(viewerId, [...new Set(visible.map((bracket) => bracket.ownerId))]);
  // El cuadro de origen de un torneo oficial es de la cuenta curadora y no es una jugada: no va entre los cuadros de quienes lo jugaron.
  const shown = visible.filter((bracket) => !blocked.has(bracket.ownerId) && !(row.official && bracket.id === row.originListId));
  const refs = entryRows.map((entry) => entry.ref!);
  const [sides, bands, champions, viewerBracketId, albums] = await Promise.all([
    resolveSides(row.entityType, refs),
    row.instrument ? musicianBands(row.instrument, refs) : new Map<string, string[]>(),
    bracketChampions(shown.map((bracket) => bracket.id)),
    viewerId ? ownBracketInTournament(viewerId, id) : Promise.resolve(null),
    row.format === "versus" ? versusSidesOf([id]) : new Map<string, VersusSides>(),
  ]);
  const bySeed = new Map(entryRows.flatMap((entry) => (sides.get(entry.ref!) ? [[entry.seed, sides.get(entry.ref!)!] as const] : [])));

  const versusSides = albums.get(id);
  const votes = row.format === "versus" && row.plays >= COMMUNITY_MIN_PLAYS ? ((row.result as StoredVersusResult | null)?.crossings ?? null) : null;
  const versus: TournamentPage["versus"] = versusSides ? { ...versusSides, community: votes ? { ...versusCommunity(votes), crossings: votes } : null } : null;
  // El ganador de una partida canción por canción es uno de los dos lados, que no está entre los participantes.
  if (versusSides) for (const side of [versusSides.a, versusSides.b]) sides.set(side.id, side);

  let community: TournamentPage["community"] = null;
  const stored = row.format === "versus" ? null : ((row.result as StoredCommunityMatch[] | null) ?? null);
  if (row.plays >= COMMUNITY_MIN_PLAYS && stored && row.championSeed && row.finalistSeed) {
    const rounds: CommunityMatchView[][] = [];
    const groupMatches: CommunityMatchView[] = [];
    for (const match of stored) {
      const a = bySeed.get(match.a);
      const b = bySeed.get(match.b);
      const winner = bySeed.get(match.winner);
      if (!a || !b || !winner) continue;
      const view = { round: match.round, slot: match.slot, a, b, winner, directVotes: match.directVotes, basis: match.basis };
      if (match.round === 0) groupMatches.push(view);
      else (rounds[match.round - 1] ??= []).push(view);
    }
    const champion = bySeed.get(row.championSeed);
    const finalist = bySeed.get(row.finalistSeed);
    if (champion && finalist) community = { rounds, groupMatches, champion, finalist };
  }

  let stats: TournamentPage["stats"] = null;
  const storedStats = (row.stats as StoredTournamentStats | null) ?? null;
  let winnerStays: TournamentPage["winnerStays"] = null;
  if (row.format === "winner_stays") {
    if (row.plays >= COMMUNITY_MIN_PLAYS && storedStats) {
      const rows = storedStats.entries.flatMap((entry) => (bySeed.get(entry.seed) ? [{ ...entry, side: bySeed.get(entry.seed)! }] : []));
      winnerStays = {
        finished: storedStats.finished,
        champions: rows
          .filter((entry) => entry.champion > 0)
          .sort((x, y) => y.champion - x.champion || y.won - x.won)
          .map(({ side, champion }) => ({ side, count: champion })),
        // Un solo duelo ganado no es una racha.
        runs: rows
          .filter((entry) => (entry.bestRun ?? 0) > 1)
          .sort((x, y) => y.bestRun! - x.bestRun! || y.won - x.won)
          .slice(0, RUNS_SHOWN)
          .map(({ side, bestRun }) => ({ side, run: bestRun! })),
      };
    }
  } else if (row.plays >= COMMUNITY_MIN_PLAYS && storedStats) {
    const rows = storedStats.entries
      .flatMap((entry) => {
        const side = bySeed.get(entry.seed);
        return side ? [{ ...entry, side }] : [];
      })
      .sort(compareStats)
      .map(({ side, champion, finals, won, played, typicalRound }) => ({ side, champion, finals, won, played, typicalRound }));
    stats = { finished: storedStats.finished, finalRound: storedStats.finalRound, rows };
  }

  return {
    id: row.id,
    title: row.title,
    entityType: row.entityType,
    official: row.official,
    officialBracketId: row.official ? row.originListId : null,
    instrument: row.instrument,
    size: row.size,
    layout: row.format,
    entryOrder: row.entryOrder,
    plays: row.plays,
    minPlays: COMMUNITY_MIN_PLAYS,
    community,
    stats,
    winnerStays,
    versus,
    entries: entryRows.flatMap((entry) => (bySeed.get(entry.seed) ? [bySeed.get(entry.seed)!] : [])),
    bands: Object.fromEntries(bands),
    brackets: shown.map((bracket) => ({
      id: bracket.id,
      title: bracket.title,
      username: bracket.username,
      displayName: bracket.displayName,
      champion: sides.get(champions.get(bracket.id) ?? "") ?? null,
    })),
    viewerBracketId,
  };
}

/** Datos del torneo para su imagen y sus metadatos; `null` sin página. */
export async function getTournamentShare(id: string): Promise<TournamentPage | null> {
  return getTournamentPage(id, null);
}

/** Si el torneo de un cuadro tiene página (para el enlace "Ver el torneo"). */
export async function tournamentHasPage(id: string): Promise<boolean> {
  const [row] = await db.select({ id: tournament.id }).from(tournament).where(and(eq(tournament.id, id), hasPage())).limit(1);
  return Boolean(row);
}

/** Los votos de cada cruce de un duelo canción por canción, si tiene página y las jugadas mínimas (add-versus-albums). */
export async function communityCrossings(id: string): Promise<VersusVotes[] | null> {
  const [row] = await db
    .select({ result: tournament.result })
    .from(tournament)
    .where(and(eq(tournament.id, id), eq(tournament.format, "versus"), gte(tournament.plays, COMMUNITY_MIN_PLAYS), hasPage()))
    .limit(1);
  return (row?.result as StoredVersusResult | null)?.crossings ?? null;
}

export interface PalmaresEntry {
  tournamentId: string;
  title: string | null;
  size: number;
  /** Solo en un torneo de músicos. */
  instrument: Instrument | null;
  plays: number;
  layout: TournamentFormat;
  place: "champion" | "finalist";
}

/** Lo que dicen los cuadros de quienes jugaron (add-entity-tournament-stats): sumas de `tournament.stats`, todos los cuadros, sin nombres. */
export interface EntityPlayerStats {
  /** Torneos con página y al menos `COMMUNITY_MIN_PLAYS` jugadas en los que aparece. */
  tournaments: number;
  /** Cuadros terminados de esos torneos. */
  finished: number;
  champion: number;
  finals: number;
  won: number;
  played: number;
}

export interface CrownedBracket {
  id: string;
  title: string;
  username: string;
  displayName: string | null;
}

/** Cuadros que coronaron a la entidad y que quien mira puede ver; `visible` ≤ veces campeón. */
export interface EntityCrownedBy {
  brackets: CrownedBracket[];
  visible: number;
}

export interface EntityTournaments {
  palmares: PalmaresEntry[];
  /** Torneos con página en los que aparece la entidad. */
  tournamentCount: number;
  duels: EntityDuel[];
  /** `null` sin cuadros terminados. */
  players: EntityPlayerStats | null;
  /** `null` si nunca fue campeón en un cuadro terminado. */
  crownedBy: EntityCrownedBy | null;
  /** De un disco o un artista: sus duelos «Canción por canción» con página, los más jugados primero. */
  versus: EntityVersus[];
}

/** Un duelo canción por canción visto desde uno de sus dos lados. */
export interface EntityVersus {
  tournamentId: string;
  mode: VersusMode;
  rival: string;
  plays: number;
  /** El marcador de la comunidad, desde `COMMUNITY_MIN_PLAYS` jugadas. */
  community: { own: number; rival: number; won: boolean | null } | null;
}

const VERSUS_SHOWN = 10;
const SIDE_COLUMN = { artist: tournamentSide.artistId, "release-group": tournamentSide.releaseGroupId } as const;

async function entityVersus(sideType: VersusSideType, entityId: string): Promise<EntityVersus[]> {
  const rows = await db
    .select({ id: tournament.id, plays: tournament.plays, result: tournament.result, side: tournamentSide.side })
    .from(tournamentSide)
    .innerJoin(tournament, eq(tournament.id, tournamentSide.tournamentId))
    .where(and(eq(SIDE_COLUMN[sideType], entityId), hasPage()))
    .orderBy(desc(tournament.plays), desc(tournament.createdAt))
    .limit(VERSUS_SHOWN);
  const sides = await versusSidesOf(rows.map((row) => row.id));
  return rows.flatMap((row) => {
    const own = sides.get(row.id);
    if (!own) return [];
    const rival = otherSide(row.side);
    const crossings = row.plays >= COMMUNITY_MIN_PLAYS ? (row.result as StoredVersusResult | null)?.crossings : null;
    const community = crossings ? versusCommunity(crossings) : null;
    return [
      {
        tournamentId: row.id,
        mode: own.mode,
        rival: own[rival].name,
        plays: row.plays,
        community: community ? { own: community.score[row.side], rival: community.score[rival], won: community.winner ? community.winner === row.side : null } : null,
      },
    ];
  });
}

/** El duelo «Canción por canción» con página más jugado entre dos discos o dos artistas, en cualquier orden y del mismo modo. */
export async function findVersusBetween(mode: VersusMode, first: string, second: string): Promise<{ id: string; title: string | null; plays: number } | null> {
  const column = sql.raw(versusSideType(mode) === "artist" ? "artist_id" : "release_group_id");
  const hasSide = (ref: string) => sql`EXISTS (SELECT 1 FROM tournament_side s WHERE s.tournament_id = "tournament"."id" AND s.${column} = ${ref})`;
  const [row] = await db
    .select({ id: tournament.id, title: originTitle, plays: tournament.plays })
    .from(tournament)
    .where(and(eq(tournament.format, "versus"), eq(tournament.entityType, versusEntryType(mode)), hasSide(first), hasSide(second), hasPage()))
    .orderBy(desc(tournament.plays), desc(tournament.createdAt))
    .limit(1);
  return row ?? null;
}

const CROWNED_SHOWN = 6;
/** Tope de cuadros candidatos que se revisan para «Lo coronaron», los más recientes. */
const CROWNED_CANDIDATES = 500;

const PALMARES_SHOWN = 10;

/** La sección "Torneos" de artista, disco y canción. Lee el resultado guardado: no recalcula. */
export async function getEntityTournaments(
  entityType: TournamentEntityType,
  entityId: string,
  viewerId: string | null,
): Promise<EntityTournaments> {
  // Una canción no gana ni pierde un duelo entre discos, ni un disco uno entre artistas: su ficha no lo cuenta (ADR 0099 y 0100).
  const presence = and(eq(tournamentEntry.ref, entityId), eq(tournament.entityType, entityType), not(eq(tournament.format, "versus")), hasPage());
  const [rows, [count], duels, versus] = await Promise.all([
    db
      .select({
        tournamentId: tournament.id,
        // Participantes, no lugares: un cuadro con pases directos tiene menos (add-bracket-byes).
        size: sql<number>`(SELECT count(*)::int FROM tournament_entry e WHERE e.tournament_id = ${tournament.id})`,
        instrument: tournament.instrument,
        plays: tournament.plays,
        layout: tournament.format,
        seed: tournamentEntry.seed,
        championSeed: tournament.championSeed,
        finalistSeed: tournament.finalistSeed,
        title: originTitle,
      })
      .from(tournamentEntry)
      .innerJoin(tournament, eq(tournament.id, tournamentEntry.tournamentId))
      .where(
        and(
          presence,
          gte(tournament.plays, COMMUNITY_MIN_PLAYS),
          or(eq(tournament.championSeed, tournamentEntry.seed), eq(tournament.finalistSeed, tournamentEntry.seed)),
        ),
      )
      .orderBy(desc(tournament.plays), desc(tournament.createdAt))
      .limit(PALMARES_SHOWN),
    db
      .select({ total: sql<number>`count(*)::int` })
      .from(tournamentEntry)
      .innerJoin(tournament, eq(tournament.id, tournamentEntry.tournamentId))
      .where(presence),
    listEntityDuels(entityType, entityId, viewerId),
    entityType === "recording" ? Promise.resolve([]) : entityVersus(entityType, entityId),
  ]);
  const { players, tournamentIds } = await entityPlayerStats(entityType, entityId);
  const crownedBy = players && players.champion > 0 ? await entityCrownedBy(entityId, tournamentIds, viewerId, players.champion) : null;
  return {
    palmares: rows.map((row) => ({
      tournamentId: row.tournamentId,
      title: row.title,
      size: row.size,
      instrument: row.instrument,
      plays: row.plays,
      layout: row.layout,
      place: row.championSeed === row.seed ? "champion" : "finalist",
    })),
    tournamentCount: count?.total ?? 0,
    duels,
    players,
    crownedBy,
    versus,
  };
}

/** Sumas de las estadísticas guardadas de cada torneo (D2): una fila por torneo, la de la siembra de la entidad. */
async function entityPlayerStats(
  entityType: TournamentEntityType,
  entityId: string,
): Promise<{ players: EntityPlayerStats | null; tournamentIds: string[] }> {
  const rows = await db
    .select({
      tournamentId: tournament.id,
      finished: sql<number>`COALESCE((${tournament.stats}->>'finished')::int, 0)`,
      champion: sql<number>`COALESCE((s.value->>'champion')::int, 0)`,
      finals: sql<number>`COALESCE((s.value->>'finals')::int, 0)`,
      won: sql<number>`COALESCE((s.value->>'won')::int, 0)`,
      played: sql<number>`COALESCE((s.value->>'played')::int, 0)`,
    })
    .from(tournamentEntry)
    .innerJoin(tournament, eq(tournament.id, tournamentEntry.tournamentId))
    .innerJoin(
      sql`LATERAL jsonb_array_elements(COALESCE(${tournament.stats}->'entries', '[]'::jsonb)) AS s(value)`,
      sql`(s.value->>'seed')::int = ${tournamentEntry.seed}`,
    )
    .where(
      and(
        eq(tournamentEntry.ref, entityId),
        eq(tournament.entityType, entityType),
        // «El que gana sigue» no se suma: su campeón puede haber ganado un solo duelo (ADR 0098). «Canción por canción», tampoco (ADR 0099).
        inArray(tournament.format, ["knockout", "groups"]),
        hasPage(),
        gte(tournament.plays, COMMUNITY_MIN_PLAYS),
      ),
    );
  const sum = (key: "finished" | "champion" | "finals" | "won" | "played") => rows.reduce((total, row) => total + Number(row[key]), 0);
  const finished = sum("finished");
  if (finished === 0) return { players: null, tournamentIds: [] };
  return {
    players: { tournaments: rows.length, finished, champion: sum("champion"), finals: sum("finals"), won: sum("won"), played: sum("played") },
    tournamentIds: rows.map((row) => row.tournamentId),
  };
}

/**
 * «Lo coronaron» (D4): cuadros de esos torneos que quien mira puede ver (los propios; públicos de perfiles públicos; públicos y de
 * seguidores si sigue a su dueño), sin moderación, bloqueos ni cuentas desactivadas, nunca los de la cuenta curadora, cuya final
 * terminada ganó la entidad elegida a mano (el mismo criterio que las estadísticas).
 */
async function entityCrownedBy(entityId: string, tournamentIds: string[], viewerId: string | null, champion: number): Promise<EntityCrownedBy> {
  const follows = viewerId
    ? exists(
        db
          .select({ one: sql`1` })
          .from(userFollow)
          .where(and(eq(userFollow.followerId, viewerId), eq(userFollow.followedId, userList.ownerId), eq(userFollow.status, "accepted"))),
      )
    : sql`false`;
  const blocked = viewerId
    ? exists(
        db
          .select({ one: sql`1` })
          .from(userBlock)
          .where(
            or(
              and(eq(userBlock.blockerId, viewerId), eq(userBlock.blockedId, userList.ownerId)),
              and(eq(userBlock.blockedId, viewerId), eq(userBlock.blockerId, userList.ownerId)),
            ),
          ),
      )
    : sql`false`;
  const candidates = await db
    .select({
      id: userList.id,
      title: userList.title,
      format: userList.laminaFormat,
      username: appUser.username,
      displayName: appUser.displayName,
    })
    .from(userList)
    .innerJoin(appUser, eq(appUser.id, userList.ownerId))
    .where(
      and(
        inArray(userList.tournamentId, tournamentIds),
        eq(userList.kind, "bracket"),
        eq(userList.moderationStatus, "visible"),
        isNull(appUser.deactivatedAt),
        not(eq(appUser.username, CURATOR_USERNAME)),
        or(
          viewerId ? eq(userList.ownerId, viewerId) : sql`false`,
          and(eq(userList.audience, "public"), eq(appUser.profileVisibility, "public")),
          and(inArray(userList.audience, ["public", "followers"]), follows),
        ),
        not(blocked),
        // Filtro barato: alguna elección a mano ganada por la entidad. La final se confirma abajo.
        exists(
          db
            .select({ one: sql`1` })
            .from(bracketPick)
            .innerJoin(userListItem, eq(userListItem.id, bracketPick.winnerItemId))
            .where(
              and(
                eq(bracketPick.listId, userList.id),
                eq(bracketPick.automatic, false),
                sql`COALESCE(${userListItem.artistId}, ${userListItem.releaseGroupId}, ${userListItem.recordingId}) = ${entityId}`,
              ),
            ),
        ),
      ),
    )
    .orderBy(desc(userList.createdAt), desc(userList.id))
    .limit(CROWNED_CANDIDATES);
  if (candidates.length === 0) return { brackets: [], visible: 0 };

  const ids = candidates.map((row) => row.id);
  const [items, picks] = await Promise.all([
    db
      .select({
        listId: userListItem.listId,
        id: userListItem.id,
        ref: sql<string>`COALESCE(${userListItem.artistId}, ${userListItem.releaseGroupId}, ${userListItem.recordingId})`,
      })
      .from(userListItem)
      .where(inArray(userListItem.listId, ids))
      .orderBy(userListItem.listId, userListItem.position, userListItem.id),
    db
      .select({ listId: bracketPick.listId, round: bracketPick.round, slot: bracketPick.slot, winner: bracketPick.winnerItemId, automatic: bracketPick.automatic })
      .from(bracketPick)
      .where(inArray(bracketPick.listId, ids)),
  ]);
  const itemsOf = groupByList(items);
  const picksOf = groupByList(picks);
  const crowned = candidates.filter((row) => {
    const own = itemsOf.get(row.id) ?? [];
    const ownPicks = picksOf.get(row.id) ?? [];
    const rounds = bracketRounds(
      own.map((item) => item.id),
      ownPicks,
      bracketLayoutOf(row.format as BracketFormat),
    );
    const final = rounds.at(-1)?.[0];
    if (!final || final.winner === null || final.a === null || final.b === null) return false;
    const finalPick = ownPicks.find((pick) => pick.round === final.round && pick.slot === final.slot);
    if (!finalPick || finalPick.automatic) return false;
    return own.find((item) => item.id === final.winner)?.ref === entityId;
  });
  return {
    brackets: crowned.slice(0, CROWNED_SHOWN).map(({ id, title, username, displayName }) => ({ id, title, username, displayName })),
    // Las cifras guardadas pueden ir atrasadas: nunca más visibles que veces campeón.
    visible: Math.min(crowned.length, champion),
  };
}

/**
 * "Arma la tuya" (spec tournaments): el cuadro de `viewerId` en el torneo. Se puede si el cuadro desde el que llega es visible para
 * quien juega y es de ese torneo, o si el torneo tiene página. `TOURNAMENT_NOT_FOUND` (404) si no.
 */
export async function playTournament(
  viewerId: string,
  tournamentId: string,
  input: { title: string; fromBracketId?: string; picks?: BracketPickInput[]; tieSide?: VersusSide },
): Promise<{ bracket: BracketDetail; existing: boolean; picksDropped?: boolean }> {
  let allowed = false;
  if (input.fromBracketId) {
    const username = await bracketOwnerUsername(input.fromBracketId);
    const from = username ? await getUserBracket(username, input.fromBracketId, viewerId).catch(() => null) : null;
    allowed = from?.tournamentId === tournamentId && !(await isOfficialClosed(tournamentId));
  }
  if (!allowed) allowed = await tournamentHasPage(tournamentId);
  if (!allowed) throw new ApiError("TOURNAMENT_NOT_FOUND", 404, "El torneo no existe");
  return joinTournament(viewerId, tournamentId, input.title, input.picks, input.tieSide ?? null);
}

/**
 * El cuadro que juega sin sesión quien abre la página de un torneo (openspec: add-anonymous-tournament-play): los participantes en su
 * siembra, sin elecciones, con la forma de un cuadro para que la pantalla de juego sea la misma. No existe en la base: el id es el del torneo
 * y el de cada ítem, el del participante (así lo que se juega se guarda después por participante). `null` si falta algún participante.
 */
export async function tournamentPreviewBracket(page: TournamentPage, title: string): Promise<BracketDetail | null> {
  if (page.entries.length < 2) return null;
  const listen = await listenLinksOf(page.id);
  return {
    id: page.id,
    kind: "bracket",
    title,
    entityType: page.entityType,
    instrument: page.instrument,
    size: page.size,
    layout: page.layout,
    entryOrder: page.entryOrder,
    tournamentId: page.id,
    editsListenLinks: false,
    editsParticipants: false,
    official: page.official,
    withdrawn: false,
    audience: "private",
    updatedAt: new Date(0).toISOString(),
    items: page.entries.map((entry, index) => ({
      id: entry.id,
      position: index + 1,
      seed: index + 1,
      target: { id: entry.id, title: entry.name, artistName: entry.artistName, coverThumbUrl: entry.imageKind === "cover" ? entry.imageUrl : null },
      score: null,
      face: { imageUrl: entry.imageUrl, imageCredit: entry.imageCredit, imageKind: entry.imageKind, initials: entry.initials, color: entry.color },
      bands: page.bands[entry.id] ?? [],
      listen: listen.get(entry.id) ?? null,
    })),
    picks: [],
    versus: page.versus ? { mode: page.versus.mode, a: page.versus.a, b: page.versus.b, tieSide: null } : null,
  };
}

export interface BracketInvitation {
  bracketId: string;
  title: string;
  username: string;
  tournamentId: string;
  /** El cuadro propio en ese torneo, si ya lo jugaste. */
  ownBracketId: string | null;
}

/** El cuadro ajeno al que invita la intención `?lamina=<id>` (en `/me/cards?desde=<id>`); `null` si no es un cuadro visible o es propio. */
export async function getBracketInvitation(id: string, viewerId: string): Promise<BracketInvitation | null> {
  const username = await bracketOwnerUsername(id);
  if (!username) return null;
  const bracket = await getUserBracket(username, id, viewerId).catch(() => null);
  if (!bracket) return null;
  const ownBracketId = await ownBracketInTournament(viewerId, bracket.tournamentId);
  if (ownBracketId === bracket.id) return null;
  return { bracketId: bracket.id, title: bracket.title, username, tournamentId: bracket.tournamentId, ownBracketId };
}
