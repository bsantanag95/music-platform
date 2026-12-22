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
  tournamentEntry,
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
import { bracketOwnerUsername, getUserBracket, joinTournament, ownBracketInTournament, type BracketDetail } from "@/services/laminas/brackets";
import { getProfileByUsername } from "@/services/social/profiles";
import { audiencesForProfile } from "@/services/social/visibility";
import { ensureTournamentFresh, type StoredCommunityMatch } from "./recompute";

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

export interface TournamentPage {
  id: string;
  /** Título del cuadro original; `null` si no se puede ver (la página genera uno por tipo y tamaño). */
  title: string | null;
  entityType: TournamentEntityType;
  /** Torneo oficial de la página (add-official-tournaments). */
  official: boolean;
  /** Solo en un torneo de músicos (add-musician-tournaments). */
  instrument: Instrument | null;
  size: number;
  /** Eliminación directa o grupos + eliminación (add-tournaments-phase4). */
  layout: TournamentFormat;
  plays: number;
  minPlays: number;
  /**
   * Cuadro de la comunidad, desde `minPlays` jugadas: `rounds` son las de eliminación y `groupMatches`, los duelos de grupo resueltos
   * (round 0; vacío en eliminación directa). Las tablas salen de ellos con las reglas del formato.
   */
  community: { rounds: CommunityMatchView[][]; groupMatches: CommunityMatchView[]; champion: DuelSideView; finalist: DuelSideView } | null;
  /** Participantes en orden de siembra de origen. */
  entries: DuelSideView[];
  /** En un torneo de músicos, hasta dos bandas de cada participante, por su id. */
  bands: Record<string, string[]>;
  brackets: TournamentBracketSummary[];
  /** El cuadro de quien mira en este torneo, si ya lo jugó. */
  viewerBracketId: string | null;
}

const BRACKETS_SHOWN = 60;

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
  /** Cruces sin ganador, también los que aún no tienen participantes. */
  remaining: number;
  champion: string | null;
  /** El primer cruce por elegir: cuántos quedan en su ronda (o la fase de grupos) y quiénes son. */
  next: { participants: number | "groups"; a: string; b: string } | null;
}

/** Campeón (ref del catálogo) de cada cuadro que lo tiene, en lote. */
export async function bracketChampions(listIds: string[]): Promise<Map<string, string>> {
  const progress = await bracketProgress(listIds);
  return new Map([...progress].flatMap(([id, own]) => (own.champion ? [[id, own.champion] as const] : [])));
}

/** Avance de cada cuadro con las mismas rondas que muestra el editor, en lote: tres consultas para todos. */
export async function bracketProgress(listIds: string[]): Promise<Map<string, BracketProgress>> {
  if (listIds.length === 0) return new Map();
  const [formats, items, picks] = await Promise.all([
    db.select({ id: userList.id, format: userList.laminaFormat }).from(userList).where(inArray(userList.id, listIds)),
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
      .select({ listId: bracketPick.listId, round: bracketPick.round, slot: bracketPick.slot, winner: bracketPick.winnerItemId })
      .from(bracketPick)
      .where(inArray(bracketPick.listId, listIds)),
  ]);
  const layoutOf = new Map(formats.map((row) => [row.id, bracketLayoutOf(row.format as BracketFormat)]));
  const itemsOf = groupByList(items);
  const picksOf = groupByList(picks);
  const result = new Map<string, BracketProgress>();
  for (const listId of layoutOf.keys()) {
    const own = itemsOf.get(listId) ?? [];
    const rounds = bracketRounds(
      own.map((item) => item.id),
      picksOf.get(listId) ?? [],
      layoutOf.get(listId),
    );
    const refOf = new Map(own.map((item) => [item.id, item.ref]));
    const open = nextOpenMatch(rounds);
    result.set(listId, {
      remaining: rounds.flat().filter((match) => match.winner === null).length,
      champion: refOf.get(bracketChampion(rounds) ?? "") ?? null,
      next: open
        ? { participants: open.round === 0 ? "groups" : roundMatches(rounds, open.round).length * 2, a: refOf.get(open.a!)!, b: refOf.get(open.b!)! }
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
      plays: tournament.plays,
      result: tournament.result,
      championSeed: tournament.championSeed,
      finalistSeed: tournament.finalistSeed,
      title: originTitle,
      official: officialOrigin,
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
  const shown = visible.filter((bracket) => !blocked.has(bracket.ownerId));
  const refs = entryRows.map((entry) => entry.ref!);
  const [sides, bands, champions, viewerBracketId] = await Promise.all([
    resolveSides(row.entityType, refs),
    row.instrument ? musicianBands(row.instrument, refs) : new Map<string, string[]>(),
    bracketChampions(shown.map((bracket) => bracket.id)),
    viewerId ? ownBracketInTournament(viewerId, id) : Promise.resolve(null),
  ]);
  const bySeed = new Map(entryRows.flatMap((entry) => (sides.get(entry.ref!) ? [[entry.seed, sides.get(entry.ref!)!] as const] : [])));

  let community: TournamentPage["community"] = null;
  const stored = (row.result as StoredCommunityMatch[] | null) ?? null;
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

  return {
    id: row.id,
    title: row.title,
    entityType: row.entityType,
    official: row.official,
    instrument: row.instrument,
    size: row.size,
    layout: row.format,
    plays: row.plays,
    minPlays: COMMUNITY_MIN_PLAYS,
    community,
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

export interface PalmaresEntry {
  tournamentId: string;
  title: string | null;
  size: number;
  /** Solo en un torneo de músicos. */
  instrument: Instrument | null;
  plays: number;
  place: "champion" | "finalist";
}

export interface EntityTournaments {
  palmares: PalmaresEntry[];
  /** Torneos con página en los que aparece la entidad. */
  tournamentCount: number;
  duels: EntityDuel[];
}

const PALMARES_SHOWN = 10;

/** La sección "Torneos" de artista, disco y canción. Lee el resultado guardado: no recalcula. */
export async function getEntityTournaments(
  entityType: TournamentEntityType,
  entityId: string,
  viewerId: string | null,
): Promise<EntityTournaments> {
  const presence = and(eq(tournamentEntry.ref, entityId), eq(tournament.entityType, entityType), hasPage());
  const [rows, [count], duels] = await Promise.all([
    db
      .select({
        tournamentId: tournament.id,
        // Participantes, no lugares: un cuadro con pases directos tiene menos (add-bracket-byes).
        size: sql<number>`(SELECT count(*)::int FROM tournament_entry e WHERE e.tournament_id = ${tournament.id})`,
        instrument: tournament.instrument,
        plays: tournament.plays,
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
  ]);
  return {
    palmares: rows.map((row) => ({
      tournamentId: row.tournamentId,
      title: row.title,
      size: row.size,
      instrument: row.instrument,
      plays: row.plays,
      place: row.championSeed === row.seed ? "champion" : "finalist",
    })),
    tournamentCount: count?.total ?? 0,
    duels,
  };
}

export interface ProfileBracket {
  id: string;
  title: string;
  entityType: TournamentEntityType;
  instrument: Instrument | null;
  size: number;
  champion: DuelSideView | null;
  /** El torneo, si tiene página. */
  tournamentId: string | null;
}

const PROFILE_BRACKETS_SHOWN = 6;

/** Los cuadros de un perfil que quien mira puede ver (spec profile-tournaments), los más recientes primero. */
export async function listProfileBrackets(username: string, viewerId: string | null): Promise<{ brackets: ProfileBracket[]; total: number }> {
  const profile = await getProfileByUsername(username, viewerId);
  const audiences = audiencesForProfile(profile);
  if (audiences.length === 0) return { brackets: [], total: 0 };
  const where = and(
    eq(userList.ownerId, profile.id),
    eq(userList.kind, "bracket"),
    inArray(userList.audience, audiences),
    profile.relation === "self" ? undefined : eq(userList.moderationStatus, "visible"),
  );
  const [rows, [count]] = await Promise.all([
    db
      .select({
        id: userList.id,
        title: userList.title,
        entityType: userList.entityType,
        // Participantes, no lugares: un cuadro con pases directos tiene menos (add-bracket-byes).
        entrants: sql<number>`(SELECT count(*)::int FROM user_list_item i WHERE i.list_id = "user_list"."id")`,
        tournamentId: userList.tournamentId,
        instrument: sql<Instrument | null>`(SELECT t.instrument FROM tournament t WHERE t.id = "user_list"."tournament_id")`,
        hasPage: sql<boolean>`EXISTS (
          SELECT 1 FROM user_list l JOIN app_user u ON u.id = l.owner_id
          WHERE l.tournament_id = "user_list"."tournament_id" AND l.kind = 'bracket' AND l.audience = 'public'
            AND l.moderation_status = 'visible' AND u.profile_visibility = 'public' AND u.deactivated_at IS NULL
        ) AND NOT EXISTS (
          SELECT 1 FROM tournament t JOIN user_list o ON o.id = t.origin_list_id JOIN app_user cu ON cu.id = o.owner_id
          WHERE t.id = "user_list"."tournament_id" AND cu.username = ${CURATOR_USERNAME} AND o.audience <> 'public'
        )`,
      })
      .from(userList)
      .where(where)
      .orderBy(desc(userList.updatedAt), desc(userList.id))
      .limit(PROFILE_BRACKETS_SHOWN),
    db.select({ total: sql<number>`count(*)::int` }).from(userList).where(where),
  ]);
  const champions = await bracketChampions(rows.map((row) => row.id));
  const byType = new Map<TournamentEntityType, string[]>();
  for (const row of rows) {
    const ref = champions.get(row.id);
    if (ref) byType.set(row.entityType as TournamentEntityType, [...(byType.get(row.entityType as TournamentEntityType) ?? []), ref]);
  }
  const sides = new Map<string, DuelSideView>();
  for (const [type, refs] of byType) for (const [ref, side] of await resolveSides(type, refs)) sides.set(ref, side);
  return {
    brackets: rows.map((row) => ({
      id: row.id,
      title: row.title,
      entityType: row.entityType as TournamentEntityType,
      instrument: row.instrument,
      size: row.entrants,
      champion: sides.get(champions.get(row.id) ?? "") ?? null,
      tournamentId: row.hasPage ? row.tournamentId : null,
    })),
    total: count?.total ?? 0,
  };
}

/**
 * "Arma la tuya" (spec tournaments): el cuadro de `viewerId` en el torneo. Se puede si el cuadro desde el que llega es visible para
 * quien juega y es de ese torneo, o si el torneo tiene página. `TOURNAMENT_NOT_FOUND` (404) si no.
 */
export async function playTournament(
  viewerId: string,
  tournamentId: string,
  input: { title: string; fromBracketId?: string },
): Promise<{ bracket: BracketDetail; existing: boolean }> {
  let allowed = false;
  if (input.fromBracketId) {
    const username = await bracketOwnerUsername(input.fromBracketId);
    const from = username ? await getUserBracket(username, input.fromBracketId, viewerId).catch(() => null) : null;
    allowed = from?.tournamentId === tournamentId && !(await isOfficialClosed(tournamentId));
  }
  if (!allowed) allowed = await tournamentHasPage(tournamentId);
  if (!allowed) throw new ApiError("TOURNAMENT_NOT_FOUND", 404, "El torneo no existe");
  return joinTournament(viewerId, tournamentId, input.title);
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
