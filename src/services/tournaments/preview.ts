// Vista previa de un cuadro para la portada de Torneos (openspec: redesign-tournaments-home-phase1, spec play-hub): los primeros cruces
// con quién pasó según la comunidad. Lee solo esos participantes; la página completa (`getTournamentPage`) lee hasta 60 cuadros.

import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { tournament, tournamentEntry } from "@/db/schema";
import { COMMUNITY_MIN_PLAYS } from "@/lib/brackets/community";
import { groupSeeds } from "@/lib/brackets/groups";
import { seedBracket } from "@/lib/brackets/seed";
import { resolveSides, type DuelSideView } from "@/services/duels/duels";
import { ensureTournamentFresh, type StoredCommunityMatch } from "./recompute";

/** Cruces de la primera ronda que se dibujan (todos, en cuadros de 4 y 8). */
const PREVIEW_MATCHES = 4;
const PREVIEW_GROUPS = 2;

export interface BracketPreviewMatch {
  a: DuelSideView;
  b: DuelSideView;
  /** Id de quien pasó según la comunidad; `null` antes de las jugadas mínimas. */
  winner: string | null;
}

export interface BracketPreview {
  plays: number;
  /** Jugadas que faltan para el cuadro de la comunidad. */
  missingPlays: number;
  champion: DuelSideView | null;
  /** Eliminación directa: los primeros cruces. Vacío en grupos. */
  matches: BracketPreviewMatch[];
  /** Formato de grupos: los primeros grupos, con quienes clasificaron. Vacío en eliminación directa. */
  groups: { side: DuelSideView; qualified: boolean }[][];
}

export async function getBracketPreview(id: string): Promise<BracketPreview | null> {
  await ensureTournamentFresh(id);
  const [row] = await db
    .select({
      entityType: tournament.entityType,
      size: tournament.size,
      format: tournament.format,
      plays: tournament.plays,
      championSeed: tournament.championSeed,
      result: tournament.result,
    })
    .from(tournament)
    .where(eq(tournament.id, id))
    .limit(1);
  if (!row) return null;
  const decided = row.plays >= COMMUNITY_MIN_PLAYS && row.result ? (row.result as StoredCommunityMatch[]) : [];
  const groupsShown = row.format === "groups" ? groupSeeds(row.size).slice(0, PREVIEW_GROUPS) : [];
  const line = row.format === "groups" ? [] : seedBracket(row.size).slice(0, PREVIEW_MATCHES * 2);
  const championSeed = decided.length > 0 ? row.championSeed : null;
  const seeds = [...new Set([...groupsShown.flat(), ...line, ...(championSeed ? [championSeed] : [])])];

  const entries = await db
    .select({ seed: tournamentEntry.seed, ref: tournamentEntry.ref })
    .from(tournamentEntry)
    .where(and(eq(tournamentEntry.tournamentId, id), inArray(tournamentEntry.seed, seeds)));
  const sides = await resolveSides(row.entityType, entries.flatMap((entry) => entry.ref ?? []));
  const bySeed = new Map(entries.flatMap((entry) => (sides.get(entry.ref ?? "") ? [[entry.seed, sides.get(entry.ref ?? "")!] as const] : [])));

  const firstRound = decided.filter((match) => match.round === 1);
  const matches: BracketPreviewMatch[] = [];
  for (let slot = 0; slot * 2 < line.length; slot++) {
    const a = bySeed.get(line[slot * 2]!);
    const b = bySeed.get(line[slot * 2 + 1]!);
    if (!a || !b) continue;
    const winnerSeed = firstRound.find((match) => match.slot === slot)?.winner;
    matches.push({ a, b, winner: (winnerSeed && bySeed.get(winnerSeed)?.id) || null });
  }
  // En grupos, la ronda 1 la juegan los clasificados.
  const qualified = new Set(firstRound.flatMap((match) => [match.a, match.b]));
  return {
    plays: row.plays,
    missingPlays: Math.max(COMMUNITY_MIN_PLAYS - row.plays, 0),
    champion: championSeed ? (bySeed.get(championSeed) ?? null) : null,
    matches,
    groups: groupsShown.map((group) => group.flatMap((seed) => (bySeed.get(seed) ? [{ side: bySeed.get(seed)!, qualified: qualified.has(seed) }] : []))),
  };
}
