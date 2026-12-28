// Cierre perezoso de las rondas de un torneo en vivo (openspec add-tournaments-phase6, ADR 0086 D2): no hay programador de tareas. Quien
// lee el torneo o uno de sus duelos cierra las rondas vencidas en orden: congela votos, ganador y criterio, y crea los cruces de la
// siguiente con la ventana de su calendario. El torneo se bloquea en la transacción, así que dos lecturas a la vez cierran una sola vez.
// Módulo aparte de `live.ts` para que el servicio de duelos lo use sin un ciclo de importaciones.

import { randomUUID } from "node:crypto";
import { and, asc, eq, inArray, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { duel, duelVote, liveEntry, liveMatch, liveTournament } from "@/db/schema";
import { seedBracket } from "@/lib/brackets/seed";
import { DUEL_SIDE_COLUMNS, canonicalPair, type DuelEntityType } from "@/lib/duels";
import { decideCrossing, decideMatch, liveRounds, roundWindow, type LiveRoundLength } from "@/lib/live/rules";
import { houseScores } from "@/services/tournaments/recompute";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export interface LiveSchedule {
  id: string;
  ownerId: string | null;
  entityType: DuelEntityType;
  roundLength: LiveRoundLength;
  startsAt: Date;
}

/** Crea los cruces de una ronda: un duelo por par, con la ventana de la ronda. `pairs` va en orden de slot. */
export async function insertRound(tx: Tx, target: LiveSchedule, round: number, pairs: Array<[string, string]>): Promise<void> {
  const window = roundWindow(target.startsAt, target.roundLength, round);
  const columns = DUEL_SIDE_COLUMNS[target.entityType];
  const rows = pairs.map(([first, second], slot) => {
    const [a, b] = canonicalPair(first, second);
    return { id: randomUUID(), a, b, slot };
  });
  await tx.insert(duel).values(
    rows.map(({ id, a, b }): typeof duel.$inferInsert => ({
      id,
      entityType: target.entityType,
      kind: "live",
      opensAt: window.opensAt,
      closesAt: window.closesAt,
      createdBy: target.ownerId,
      [columns.a]: a,
      [columns.b]: b,
    })),
  );
  await tx.insert(liveMatch).values(rows.map(({ id, slot }) => ({ tournamentId: target.id, round, slot, duelId: id })));
}

/** Pares de la primera ronda con la siembra estándar del cuadro; `entries` en orden de siembra. */
export function firstRoundPairs(entries: readonly string[]): Array<[string, string]> {
  const order = seedBracket(entries.length);
  return Array.from({ length: entries.length / 2 }, (_, slot) => [entries[order[slot * 2]! - 1]!, entries[order[slot * 2 + 1]! - 1]!]);
}

/** Los cruces de un duelo canción por canción: `entries` va de a pares (A, B, A, B…). */
export function versusPairs(entries: readonly string[]): Array<[string, string]> {
  return Array.from({ length: entries.length / 2 }, (_, slot) => [entries[slot * 2]!, entries[slot * 2 + 1]!]);
}

/** Votos de cada lado de varios duelos. */
async function tallies(tx: Tx, duelIds: string[]): Promise<Map<string, { a: number; b: number }>> {
  const result = new Map(duelIds.map((id) => [id, { a: 0, b: 0 }]));
  const rows = await tx
    .select({ duelId: duelVote.duelId, side: duelVote.side, votes: sql<number>`count(*)::int` })
    .from(duelVote)
    .where(inArray(duelVote.duelId, duelIds))
    .groupBy(duelVote.duelId, duelVote.side);
  for (const row of rows) result.get(row.duelId)![row.side] = row.votes;
  return result;
}

/** Votos del enfrentamiento directo de cada par empatado, por `a:b`. */
async function headToHead(tx: Tx, entityType: DuelEntityType, pairs: Array<{ a: string; b: string }>): Promise<Map<string, { a: number; b: number }>> {
  const wanted = new Set(pairs.map((pair) => `${pair.a}:${pair.b}`));
  const direct = await tx
    .select({ id: duel.id, aRef: duel.aRef, bRef: duel.bRef })
    .from(duel)
    .where(
      and(
        eq(duel.kind, "direct"),
        eq(duel.entityType, entityType),
        inArray(
          duel.aRef,
          pairs.map((pair) => pair.a),
        ),
        inArray(
          duel.bRef,
          pairs.map((pair) => pair.b),
        ),
      ),
    );
  const found = direct.filter((row) => wanted.has(`${row.aRef}:${row.bRef}`));
  if (found.length === 0) return new Map();
  const votes = await tallies(
    tx,
    found.map((row) => row.id),
  );
  return new Map(found.map((row) => [`${row.aRef}:${row.bRef}`, votes.get(row.id)!]));
}

/** Cierra en orden las rondas vencidas de un torneo; tras la final, lo da por terminado. Un duelo canción por canción tiene una sola ronda. */
export async function closeDueRounds(tournamentId: string): Promise<void> {
  // Comprobación barata sin bloquear: casi todas las lecturas no tienen nada que cerrar.
  const due = and(eq(liveMatch.tournamentId, tournamentId), isNull(liveMatch.closedAt), sql`${duel.closesAt} <= now()`);
  const [pending] = await db.select({ slot: liveMatch.slot }).from(liveMatch).innerJoin(duel, eq(duel.id, liveMatch.duelId)).where(due).limit(1);
  if (!pending) return;

  await db.transaction(async (tx) => {
    const [target] = await tx.select().from(liveTournament).where(eq(liveTournament.id, tournamentId)).for("update");
    if (!target || target.status === "finished") return;
    const entries = await tx
      .select({ ref: liveEntry.ref, position: liveEntry.position })
      .from(liveEntry)
      .where(eq(liveEntry.tournamentId, tournamentId));
    const seedOf = new Map(entries.map((entry) => [entry.ref!, entry.position + 1]));
    const versus = target.format === "versus";
    const rounds = liveRounds(target.format, target.size);

    for (let pass = 0; pass < rounds; pass += 1) {
      const matches = await tx
        .select({ round: liveMatch.round, slot: liveMatch.slot, duelId: liveMatch.duelId, aRef: duel.aRef, bRef: duel.bRef })
        .from(liveMatch)
        .innerJoin(duel, eq(duel.id, liveMatch.duelId))
        .where(due)
        .orderBy(asc(liveMatch.slot));
      if (matches.length === 0) return;
      const votes = await tallies(
        tx,
        matches.map((match) => match.duelId),
      );
      // En un duelo un cruce empatado no es de nadie: no hay desempate que buscar.
      const tied = versus
        ? []
        : matches.filter((match) => votes.get(match.duelId)!.a === votes.get(match.duelId)!.b).map((match) => ({ a: match.aRef!, b: match.bRef! }));
      const history = tied.length ? await headToHead(tx, target.entityType, tied) : new Map<string, { a: number; b: number }>();
      const ratings = tied.length
        ? await houseScores(
            tx,
            target.entityType,
            tied.flatMap((pair) => [pair.a, pair.b]),
          )
        : new Map<string, number>();

      const closedAt = new Date();
      const winners: string[] = [];
      for (const match of matches) {
        const a = match.aRef!;
        const b = match.bRef!;
        const count = votes.get(match.duelId)!;
        const past = history.get(`${a}:${b}`);
        const { winner, decidedBy } = versus
          ? decideCrossing(count.a, count.b)
          : decideMatch(
              { votes: count.a, headToHead: past?.a ?? 0, rating: ratings.get(a) ?? null, seed: seedOf.get(a)! },
              { votes: count.b, headToHead: past?.b ?? 0, rating: ratings.get(b) ?? null, seed: seedOf.get(b)! },
            );
        await tx
          .update(liveMatch)
          .set({ votesA: count.a, votesB: count.b, winnerSide: winner, decidedBy, closedAt })
          .where(eq(liveMatch.duelId, match.duelId));
        if (winner) winners.push(winner === "a" ? a : b);
      }

      const round = matches[0]!.round;
      if (round === rounds) {
        await tx.update(liveTournament).set({ status: "finished" }).where(eq(liveTournament.id, tournamentId));
        return;
      }
      await insertRound(
        tx,
        target,
        round + 1,
        Array.from({ length: winners.length / 2 }, (_, slot): [string, string] => [winners[slot * 2]!, winners[slot * 2 + 1]!]),
      );
    }
  });
}

/** Cierra las rondas vencidas del torneo de un duelo en vivo. */
export async function closeDueRoundsForDuel(duelId: string): Promise<void> {
  const [row] = await db.select({ tournamentId: liveMatch.tournamentId }).from(liveMatch).where(eq(liveMatch.duelId, duelId)).limit(1);
  if (row) await closeDueRounds(row.tournamentId);
}
