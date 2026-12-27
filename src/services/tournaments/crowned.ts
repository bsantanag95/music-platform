// «Los más coronados» (openspec: add-most-crowned-ranking, spec play-hub): los participantes que más veces fueron campeones en los cuadros
// terminados de los torneos con página y al menos 3 jugadas, entre todos los torneos. Suma `tournament.stats`, como la ficha
// (add-entity-tournament-stats): todos los cuadros, sin nombres. Solo entra quien está en al menos 2 de esos torneos y ganó alguna vez.
// «El que gana sigue» no cuenta (ADR 0098): quien entra al final se corona con un solo duelo. «Canción por canción» tampoco (ADR 0099): gana un
// disco por la suma de sus canciones, sin final.

import { and, eq, gte, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { tournament, tournamentEntry, type TournamentEntityType } from "@/db/schema";
import { COMMUNITY_MIN_PLAYS } from "@/lib/brackets/community";
import { resolveSides, type DuelSideView } from "@/services/duels/duels";
import { rankCrowned, type CrownedTotals } from "@/lib/brackets/crowned-rank";
import { entityFamilies } from "@/services/genres/entity-families";
import { GENRE_FAMILIES, type FamilyKey } from "@/services/genres/families";
import { hasPage } from "./tournaments";

/** Torneos con página en los que debe aparecer un participante para entrar al ranking. */
export const CROWNED_MIN_TOURNAMENTS = 2;
export const CROWNED_BLOCK_SIZE = 5;
export const CROWNED_PAGE_SIZE = 50;
export const CROWNED_TYPES = ["artist", "release-group", "recording"] as const satisfies readonly TournamentEntityType[];

export interface CrownedRow extends Omit<CrownedTotals, "ref"> {
  /** Puesto, compartido con el mismo número de títulos y de finales. */
  rank: number;
  side: DuelSideView;
}

/** Totales por participante de un tipo, ya con el umbral (D1). Una consulta. */
async function crownedTotals(type: TournamentEntityType): Promise<CrownedTotals[]> {
  const rows = await db
    .select({
      ref: sql<string>`${tournamentEntry.ref}`,
      champion: sql<number>`sum(COALESCE((s.value->>'champion')::int, 0))::int`,
      finals: sql<number>`sum(COALESCE((s.value->>'finals')::int, 0))::int`,
      won: sql<number>`sum(COALESCE((s.value->>'won')::int, 0))::int`,
      played: sql<number>`sum(COALESCE((s.value->>'played')::int, 0))::int`,
      tournaments: sql<number>`count(DISTINCT ${tournament.id})::int`,
    })
    .from(tournamentEntry)
    .innerJoin(tournament, eq(tournament.id, tournamentEntry.tournamentId))
    .innerJoin(
      sql`LATERAL jsonb_array_elements(COALESCE(${tournament.stats}->'entries', '[]'::jsonb)) AS s(value)`,
      sql`(s.value->>'seed')::int = ${tournamentEntry.seed}`,
    )
    .where(and(eq(tournament.entityType, type), inArray(tournament.format, ["knockout", "groups"]), hasPage(), gte(tournament.plays, COMMUNITY_MIN_PLAYS)))
    .groupBy(tournamentEntry.ref)
    .having(sql`count(DISTINCT ${tournament.id}) >= ${CROWNED_MIN_TOURNAMENTS} AND sum(COALESCE((s.value->>'champion')::int, 0)) > 0`);
  return rows.map((row) => ({ ...row, ref: String(row.ref) }));
}

/** El ranking de un tipo, hasta `limit` filas, con cada participante resuelto (nombre, enlace a su ficha); con `genre`, solo esa familia. */
export async function listMostCrowned(type: TournamentEntityType, limit: number, genre?: FamilyKey): Promise<CrownedRow[]> {
  const totals = await crownedTotals(type);
  if (!genre) return rankAndResolve(type, totals, limit);
  const families = await entityFamilies(type, totals.map((row) => row.ref));
  return rankAndResolve(type, totals.filter((row) => families.get(row.ref)?.includes(genre)), limit);
}

/**
 * Familias con alguien en el ranking, en el orden de `GENRE_FAMILIES`, y el ranking del género pedido (add-crowned-by-genre, design D2). El
 * puesto se calcula dentro del género; uno pedido sin nadie queda vacío, no cae en otro.
 */
async function byGenre(
  type: TournamentEntityType,
  totals: CrownedTotals[],
  genre: FamilyKey | undefined,
): Promise<{ genres: FamilyKey[]; totals: CrownedTotals[] }> {
  const families = await entityFamilies(type, totals.map((row) => row.ref));
  const present = new Set(Array.from(families.values()).flat());
  const genres = GENRE_FAMILIES.map((family) => family.key).filter((key) => present.has(key));
  return { genres, totals: genre ? totals.filter((row) => families.get(row.ref)?.includes(genre)) : totals };
}

async function rankAndResolve(type: TournamentEntityType, totals: CrownedTotals[], limit: number): Promise<CrownedRow[]> {
  if (totals.length === 0) return [];
  const sides = await resolveSides(type, totals.map((row) => row.ref));
  const resolved = totals.flatMap((row) => {
    const side = sides.get(row.ref);
    return side ? [{ ...row, side }] : [];
  });
  return rankCrowned(resolved, (row) => row.side.name)
    .slice(0, limit)
    .map(({ rank, champion, finals, won, played, tournaments, side }) => ({ rank, champion, finals, won, played, tournaments, side }));
}

export interface MostCrownedBlock {
  /** Tipos con alguien que pasa el umbral, en el orden de `CROWNED_TYPES`. */
  types: TournamentEntityType[];
  type: TournamentEntityType;
  /** Solo con `withGenres`: familias con alguien en el ranking del tipo, y la elegida (`null`, todas). */
  genres: FamilyKey[];
  genre: FamilyKey | null;
  rows: CrownedRow[];
}

/**
 * El bloque de Cuadros y la página completa: los tipos con datos y el ranking del pedido (o del primero con datos). `null` si nadie pasa
 * el umbral en ningún tipo. Una consulta por tipo y la resolución de las filas mostradas; con `withGenres` (la página completa), además
 * las familias de los participantes del tipo elegido.
 */
export async function loadMostCrowned(
  requested: TournamentEntityType | undefined,
  limit: number,
  options: { withGenres?: boolean; genre?: FamilyKey } = {},
): Promise<MostCrownedBlock | null> {
  const totals = await Promise.all(CROWNED_TYPES.map(async (type) => [type, await crownedTotals(type)] as const));
  const types = totals.filter(([, rows]) => rows.length > 0).map(([type]) => type);
  if (types.length === 0) return null;
  const type = requested && types.includes(requested) ? requested : types[0]!;
  const ofType = totals.find(([key]) => key === type)![1];
  if (!options.withGenres) return { types, type, genres: [], genre: null, rows: await rankAndResolve(type, ofType, limit) };
  const genre = options.genre ?? null;
  const filtered = await byGenre(type, ofType, genre ?? undefined);
  return { types, type, genres: filtered.genres, genre, rows: await rankAndResolve(type, filtered.totals, limit) };
}
