// Quién ganó varios torneos en vivo ya cerrados, en lote (openspec: add-versus-live): el lado que ganó la final de una eliminación o, en un «Canción por
// canción», el disco o el artista con más cruces. Lo usan la lista de Torneos y Mis juegos. No cierra nada: lo que venció sin cerrarse no tiene resultado.

import { sql } from "drizzle-orm";
import { db } from "@/db";
import { versusCommunity, type VersusSide } from "@/lib/brackets/versus";

export interface LiveResult {
  /** El participante que ganó o, en un duelo, el disco o el artista; `null` si el duelo terminó empatado. */
  winnerRef: string | null;
  /** Solo en un duelo. */
  versus: { score: Record<VersusSide, number>; winner: VersusSide | null } | null;
}

/** Una lista de ids en un solo parámetro. */
const uuids = (ids: readonly string[]) => sql`string_to_array(${ids.join(",")}, ',')::uuid[]`;

export async function liveResults(ids: readonly string[]): Promise<Map<string, LiveResult>> {
  if (ids.length === 0) return new Map();
  const [finals, crossings] = await Promise.all([
    db.execute<{ id: string; ref: string }>(sql`
      SELECT l.id, CASE m.winner_side WHEN 'a' THEN d.a_ref ELSE d.b_ref END AS ref
      FROM live_tournament l JOIN live_match m ON m.tournament_id = l.id AND 2 ^ m.round = l.size JOIN duel d ON d.id = m.duel_id
      WHERE l.format = 'knockout' AND m.winner_side IS NOT NULL AND l.id = ANY(${uuids(ids)})`),
    // El lado del duelo va en forma canónica: los votos se dan la vuelta si el lado A del cruce quedó en `b`.
    db.execute<{ id: string; a: number; b: number; side_a: string; side_b: string }>(sql`
      SELECT l.id, CASE WHEN d.a_ref = e.ref THEN m.votes_a ELSE m.votes_b END AS a, CASE WHEN d.a_ref = e.ref THEN m.votes_b ELSE m.votes_a END AS b,
        COALESCE(sa.release_group_id, sa.artist_id) AS side_a, COALESCE(sb.release_group_id, sb.artist_id) AS side_b
      FROM live_tournament l JOIN live_match m ON m.tournament_id = l.id JOIN duel d ON d.id = m.duel_id
      JOIN live_entry e ON e.tournament_id = l.id AND e.position = m.slot * 2
      JOIN live_side sa ON sa.tournament_id = l.id AND sa.side = 'a' JOIN live_side sb ON sb.tournament_id = l.id AND sb.side = 'b'
      WHERE l.format = 'versus' AND m.closed_at IS NOT NULL AND l.id = ANY(${uuids(ids)})`),
  ]);
  const results = new Map<string, LiveResult>([...finals].map((row) => [row.id, { winnerRef: row.ref, versus: null }]));
  const duels = new Map<string, { sides: Record<VersusSide, string>; votes: Record<VersusSide, number>[] }>();
  for (const { id, a, b, side_a, side_b } of crossings) {
    const own = duels.get(id) ?? { sides: { a: side_a, b: side_b }, votes: [] };
    own.votes.push({ a: Number(a), b: Number(b) });
    duels.set(id, own);
  }
  for (const [id, { sides, votes }] of duels) {
    const { score, winner } = versusCommunity(votes);
    results.set(id, { winnerRef: winner && sides[winner], versus: { score, winner } });
  }
  return results;
}
