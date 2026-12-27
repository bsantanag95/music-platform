// Recálculo del resultado de la comunidad de un torneo (openspec: add-tournaments-phase2, spec tournaments; ADR 0083).
//
// Las preferencias no se guardan: se derivan de los cuadros que cuentan (no ocultos por moderación, de cuentas activas), de las
// elecciones hechas a mano. La audiencia no filtra: el voto es anónimo. El resultado se guarda en `tournament` con la versión que
// se leyó: los triggers de 0114 suben `change_version` en la misma transacción que cambia lo que cuenta, así que un cambio
// concurrente deja el resultado viejo y nunca se pierde.

import { and, asc, eq, inArray, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { appUser, bracketPick, rating, tournament, tournamentEntry, userList, userListItem } from "@/db/schema";
import type { TournamentEntityType } from "@/db/schema";
import { bracketPreferences, resolveCommunityBracket, type CommunityBasis, type Preference } from "@/lib/brackets/community";
import { bracketFinalRound, bracketFormat } from "@/lib/brackets/seed";
import { tournamentStats, type StatsBracket } from "@/lib/brackets/stats";
import { versusVotes } from "@/lib/brackets/versus";
import { winnerStaysStats } from "@/lib/brackets/winner-stays";
import type { StoredVersusResult } from "./versus";

/** Un cruce del cuadro de la comunidad, guardado con siembras de origen. */
export interface StoredCommunityMatch {
  round: number;
  slot: number;
  a: number;
  b: number;
  winner: number;
  directVotes: number;
  basis: CommunityBasis;
}

/** Las estadísticas guardadas (add-tournament-stats), por siembra como `result`. */
export interface StoredTournamentStats {
  finished: number;
  finalRound: number;
  entries: Array<{ seed: number; champion: number; finals: number; won: number; played: number; typicalRound: number | null; /** Solo en «El que gana sigue»: su racha más larga. */ bestRun?: number }>;
}

const RATING_COLUMN = {
  artist: rating.artistId,
  "release-group": rating.releaseGroupId,
  recording: rating.recordingId,
} as const;

/** Nota media de la casa por participante (estrellas), para desempatar cruces sin preferencias (y los de un torneo en vivo). */
export async function houseScores(
  tx: Pick<typeof db, "select">,
  entityType: TournamentEntityType,
  refs: readonly string[],
): Promise<Map<string, number>> {
  const column = RATING_COLUMN[entityType];
  const rows = await tx
    .select({ ref: column, average: sql<number>`avg(${rating.stars})::float` })
    .from(rating)
    .where(inArray(column, [...refs]))
    .groupBy(column);
  return new Map(rows.flatMap((row) => (row.ref ? [[row.ref, row.average] as const] : [])));
}

function groupBy<T>(rows: readonly T[], keyOf: (row: T) => string): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const row of rows) {
    const key = keyOf(row);
    const group = groups.get(key);
    if (group) group.push(row);
    else groups.set(key, [row]);
  }
  return groups;
}

/** Recalcula y guarda el resultado si está viejo. Serializado por torneo con un bloqueo consultivo. */
export async function recomputeTournament(id: string): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${`tournament:${id}`}))`);
    const [row] = await tx.select().from(tournament).where(eq(tournament.id, id)).limit(1);
    if (!row || row.computedVersion >= row.changeVersion) return;
    const version = row.changeVersion;

    const entries = await tx
      .select({ seed: tournamentEntry.seed, ref: tournamentEntry.ref })
      .from(tournamentEntry)
      .where(eq(tournamentEntry.tournamentId, id))
      .orderBy(asc(tournamentEntry.seed));
    const refs = entries.map((entry) => entry.ref!);
    const seedOf = new Map(entries.map((entry) => [entry.ref!, entry.seed]));

    const counted = await tx
      .select({ id: userList.id })
      .from(userList)
      .innerJoin(appUser, eq(appUser.id, userList.ownerId))
      .where(and(eq(userList.tournamentId, id), eq(userList.moderationStatus, "visible"), isNull(appUser.deactivatedAt)));
    const listIds = counted.map((list) => list.id);

    const [items, picks] = listIds.length
      ? await Promise.all([
          tx
            .select({
              listId: userListItem.listId,
              id: userListItem.id,
              ref: sql<string>`COALESCE(${userListItem.artistId}, ${userListItem.releaseGroupId}, ${userListItem.recordingId})`,
            })
            .from(userListItem)
            .where(inArray(userListItem.listId, listIds))
            .orderBy(asc(userListItem.listId), asc(userListItem.position), asc(userListItem.id)),
          tx
            .select({ listId: bracketPick.listId, round: bracketPick.round, slot: bracketPick.slot, winner: bracketPick.winnerItemId, automatic: bracketPick.automatic })
            .from(bracketPick)
            .where(inArray(bracketPick.listId, listIds)),
        ])
      : [[], []];

    const itemsByList = groupBy(items, (item) => item.listId);
    const picksByList = groupBy(picks, (pick) => pick.listId);
    const preferences: Preference[] = [];
    // Los mismos cuadros, traducidos a participantes, para las estadísticas.
    const statsBrackets: StatsBracket[] = [];
    let plays = 0;
    for (const listId of listIds) {
      const own = itemsByList.get(listId) ?? [];
      const refOf = new Map(own.map((item) => [item.id, item.ref]));
      const found = bracketPreferences(
        own.map((item) => item.id),
        picksByList.get(listId) ?? [],
        row.format,
      ).flatMap(({ winner, loser }) => {
        const w = refOf.get(winner);
        const l = refOf.get(loser);
        // Un participante que no es del torneo no cuenta (no debería pasar: los cuadros copian sus participantes).
        return w && l && seedOf.has(w) && seedOf.has(l) ? [{ winner: w, loser: l }] : [];
      });
      if (found.length > 0) plays++;
      preferences.push(...found);
      statsBrackets.push({
        items: own.map((item) => item.ref),
        picks: (picksByList.get(listId) ?? []).flatMap((pick) => {
          const winner = refOf.get(pick.winner);
          return winner ? [{ round: pick.round, slot: pick.slot, winner, automatic: pick.automatic }] : [];
        }),
      });
    }
    if (row.format === "versus") {
      // Todos votan los mismos cruces: basta con contar. Gana un lado, no una canción, así que no hay campeón (ADR 0099).
      const voted = versusVotes(refs.length / 2, statsBrackets);
      const result: StoredVersusResult = { crossings: voted.crossings };
      await tx
        .update(tournament)
        .set({ computedVersion: version, computedAt: new Date(), plays: voted.plays, championSeed: null, finalistSeed: null, result, stats: null })
        .where(eq(tournament.id, id));
      return;
    }
    if (row.format === "winner_stays") {
      // Sin cuadro de la comunidad (ADR 0098): una partida simulada dependería sobre todo del orden. El campeón es el que más partidas ganó.
      const { finished, byParticipant, champion } = winnerStaysStats(refs, statsBrackets);
      const stats: StoredTournamentStats = {
        finished,
        finalRound: refs.length - 1,
        entries: [...byParticipant].map(([ref, entry]) => ({ seed: seedOf.get(ref)!, ...entry, finals: 0, typicalRound: null })),
      };
      await tx
        .update(tournament)
        .set({ computedVersion: version, computedAt: new Date(), plays, championSeed: champion ? seedOf.get(champion)! : null, finalistSeed: null, result: null, stats })
        .where(eq(tournament.id, id));
      return;
    }
    const computed = tournamentStats(refs, statsBrackets, row.format, bracketFinalRound(bracketFormat(row.size, row.format)));
    const stats: StoredTournamentStats = {
      finished: computed.finished,
      finalRound: computed.finalRound,
      entries: [...computed.byParticipant].map(([ref, entry]) => ({ seed: seedOf.get(ref)!, ...entry })),
    };

    // En un torneo de músicos no desempata: la nota de un artista no dice cómo toca (ADR 0090). Decide la siembra.
    const house = row.instrument ? new Map<string, number>() : await houseScores(tx, row.entityType, refs);
    // En grupos, el resultado guarda también los duelos de grupo (round 0).
    const community = resolveCommunityBracket(refs, preferences, (ref) => house.get(ref) ?? null, row.format);
    const result: StoredCommunityMatch[] = community.rounds.flat().map((match) => ({
      round: match.round,
      slot: match.slot,
      a: seedOf.get(match.a)!,
      b: seedOf.get(match.b)!,
      winner: seedOf.get(match.winner)!,
      directVotes: match.directVotes,
      basis: match.basis,
    }));

    await tx
      .update(tournament)
      .set({
        computedVersion: version,
        computedAt: new Date(),
        plays,
        championSeed: seedOf.get(community.champion)!,
        finalistSeed: seedOf.get(community.finalist)!,
        result,
        stats,
      })
      .where(eq(tournament.id, id));
  });
}

/** Recalcula en línea si el resultado está viejo (la página del torneo: el recálculo en segundo plano pudo descartarse). */
export async function ensureTournamentFresh(id: string): Promise<void> {
  const [row] = await db
    .select({ changeVersion: tournament.changeVersion, computedVersion: tournament.computedVersion })
    .from(tournament)
    .where(eq(tournament.id, id))
    .limit(1);
  if (row && row.computedVersion < row.changeVersion) await recomputeTournament(id);
}
