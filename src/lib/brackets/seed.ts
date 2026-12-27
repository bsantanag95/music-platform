// Reglas puras del cuadro personal de eliminación directa (openspec: add-tournaments-phase1, spec bracket-laminas; ADR 0082).
// Se comparten entre el servidor, que valida cada elección con la lista bloqueada, y el cliente, que juega y resuelve por notas
// sin esperar al servidor. Los participantes llegan en orden de siembra (índice 0 = siembra 1); una elección es
// `(round, slot, winner)`, con `round` desde 1 y `slot` desde 0 dentro de la ronda.
//
// Formato grupos + eliminación (add-tournaments-phase4, ADR 0084): la ronda 0 es la fase de grupos (`./groups.ts`) y las rondas 1… son
// la eliminación entre sus clasificados. Las funciones que reciben `layout` sirven a los dos formatos; con `knockout` por defecto.
//
// Pases directos (add-bracket-byes): en eliminación directa el tamaño es la menor potencia de 2 que contiene a los participantes. Las
// siembras que faltan no existen, y el que les toca en primera ronda pasa sin jugar: ese cruce lleva `bye`, un solo participante y el
// ganador ya puesto. No se guarda ni se elige, y no cuenta como cruce resuelto ni como voto.
//
// «El que gana sigue» (add-winner-stays-format, ADR 0098): cada duelo es una ronda con un solo cruce (`./winner-stays.ts`) y el orden de los
// participantes es el de entrada. Admite cualquier número de 4 a 64.
//
// «Canción por canción» (add-versus-albums, ADR 0099): dos lados que se enfrentan en varios cruces independientes (`./versus.ts`), todos en la
// ronda 1. El cruce `slot` es entre los participantes `2·slot` (lado A) y `2·slot + 1` (lado B). Gana un lado, no un participante: no hay campeón.

import { groupQualifiers, groupStageMatches } from "./groups";
import { VERSUS_MAX, VERSUS_MIN, versusRounds } from "./versus";
import { WINNER_STAYS_MAX, WINNER_STAYS_MIN, winnerStaysRounds } from "./winner-stays";

export const BRACKET_SIZES = [4, 8, 16, 32, 64] as const;
export type BracketSize = (typeof BRACKET_SIZES)[number];

/** Tamaños del formato de grupos: grupos de 4, al menos dos. */
export const GROUP_BRACKET_SIZES = [8, 16, 32, 64] as const;

/** Tamaños de «El que gana sigue»: cualquiera, sin potencias de 2. */
export const WINNER_STAYS_SIZES: readonly number[] = Array.from({ length: WINNER_STAYS_MAX - WINNER_STAYS_MIN + 1 }, (_, index) => WINNER_STAYS_MIN + index);

/** Participantes de «Canción por canción»: dos por cruce. */
export const VERSUS_SIZES: readonly number[] = Array.from({ length: VERSUS_MAX - VERSUS_MIN + 1 }, (_, index) => (VERSUS_MIN + index) * 2);

/** Eliminación directa, grupos de 4 + eliminación, «El que gana sigue» o «Canción por canción» (`tournament.format`). */
export const BRACKET_LAYOUTS = ["knockout", "groups", "winner_stays", "versus"] as const;
export type BracketLayout = (typeof BRACKET_LAYOUTS)[number];

const POWER_FORMATS = ["b4", "b8", "b16", "b32", "b64", "g8", "g16", "g32", "g64"] as const;
export type BracketFormat = (typeof POWER_FORMATS)[number] | `w${number}` | `v${number}`;
export const BRACKET_FORMATS: readonly BracketFormat[] = [...POWER_FORMATS, ...WINNER_STAYS_SIZES.map((size) => `w${size}` as const), ...VERSUS_SIZES.map((size) => `v${size / 2}` as const)];

export const BRACKET_MIN_SIZE: BracketSize = 4;
export const BRACKET_MAX_SIZE: BracketSize = 64;

export function isBracketSize(value: number): value is BracketSize {
  return (BRACKET_SIZES as readonly number[]).includes(value);
}

const FORMAT_PREFIX = { knockout: "b", groups: "g", winner_stays: "w", versus: "v" } as const satisfies Record<BracketLayout, string>;

export function bracketFormat(size: number, layout: BracketLayout = "knockout"): BracketFormat {
  // «Canción por canción» lleva el número de cruces, no el de participantes.
  return `${FORMAT_PREFIX[layout]}${layout === "versus" ? size / 2 : size}` as BracketFormat;
}

export function bracketLayoutOf(format: BracketFormat): BracketLayout {
  return format.startsWith("v") ? "versus" : format.startsWith("w") ? "winner_stays" : format.startsWith("g") ? "groups" : "knockout";
}

/** Tamaños válidos de un formato. */
export function layoutSizes(layout: BracketLayout): readonly number[] {
  return layout === "versus" ? VERSUS_SIZES : layout === "winner_stays" ? WINNER_STAYS_SIZES : layout === "groups" ? GROUP_BRACKET_SIZES : BRACKET_SIZES;
}

/** Lugares del formato; en «El que gana sigue» y «Canción por canción», sus participantes. */
export function bracketSizeOf(format: BracketFormat): number {
  const count = Number(format.slice(1));
  return bracketLayoutOf(format) === "versus" ? count * 2 : count;
}

/**
 * El tamaño que se juega con `count` participantes: en eliminación directa, la menor potencia de 2 que los contiene (hasta 64, con pases
 * directos en los lugares que sobran); en grupos, el mayor cuadro que cabe (quedan fuera los últimos); en «El que gana sigue», los que
 * haya; en «Canción por canción» también, y de a pares. `null` con menos del mínimo del formato (4, u 8 en grupos).
 */
export function fittingBracketSize(count: number, layout: BracketLayout = "knockout"): number | null {
  const sizes = layoutSizes(layout);
  if (layout === "versus") return sizes.includes(count) ? count : null;
  if (count < sizes[0]!) return null;
  if (layout === "groups") return [...sizes].reverse().find((size) => size <= count)!;
  return sizes.find((size) => size >= count) ?? BRACKET_MAX_SIZE;
}

/** Lugares del cuadro de eliminación directa para `count` participantes (la menor potencia de 2 que los contiene). */
export function bracketSlots(count: number): number {
  let size = 2;
  while (size < count) size *= 2;
  return size;
}

export function roundCount(size: number): number {
  return Math.log2(size);
}

/**
 * La ronda de la final de un formato: la última de la eliminación. En grupos la ronda 0 son los grupos y la eliminación empieza con la
 * mitad de participantes. Los pases directos solo están en la primera ronda, así que la final es siempre un cruce real que se guarda.
 */
export function bracketFinalRound(format: BracketFormat): number {
  const size = bracketSizeOf(format);
  const layout = bracketLayoutOf(format);
  // Un duelo menos que participantes, y cada duelo es una ronda.
  if (layout === "winner_stays") return size - 1;
  // Una sola ronda, con todos los cruces: no tiene final.
  if (layout === "versus") return 1;
  return roundCount(layout === "groups" ? size / 2 : size);
}

/**
 * Siembra estándar: el orden de las siembras en la línea del cuadro, de arriba abajo. Los cruces de la primera ronda son pares
 * consecutivos (1–8, 4–5, 2–7, 3–6 en un cuadro de 8): la siembra 1 y la 2 quedan en mitades distintas y, en general, las 2^k
 * primeras en ramas distintas, así que solo se cruzan lo más tarde posible.
 */
export function seedBracket(size: number): number[] {
  let order = [1, 2];
  while (order.length < size) {
    const total = order.length * 2 + 1;
    order = order.flatMap((seed) => [seed, total - seed]);
  }
  return order.slice(0, size);
}

export interface BracketPick {
  round: number;
  slot: number;
  winner: string;
}

export interface BracketMatch {
  round: number;
  slot: number;
  /** Participante de arriba; `null` mientras el cruce anterior no tiene ganador. */
  a: string | null;
  /** En un pase directo, `null`: no hay rival. */
  b: string | null;
  winner: string | null;
  /** Pase directo: `a` pasa sin jugar. Solo en la primera ronda de la eliminación. */
  bye?: boolean;
}

const key = (round: number, slot: number) => `${round}:${slot}`;

/**
 * Las rondas del cuadro con sus cruces, a partir de los participantes en orden de siembra y las elecciones. Una elección cuyo
 * ganador no llega a ese cruce se ignora (no se muestra ni avanza). En grupos, la primera "ronda" es la fase de grupos (round 0) y la
 * eliminación sigue entre sus clasificados; mientras algún grupo no está decidido, sus cruces quedan por definir.
 */
export function bracketRounds(items: readonly string[], picks: readonly BracketPick[], layout: BracketLayout = "knockout"): BracketMatch[][] {
  if (layout === "winner_stays") return winnerStaysRounds(items, picks);
  if (layout === "versus") return versusRounds(items, picks);
  if (layout === "knockout") return knockoutRounds(items, picks);
  const knockout = picks.filter((pick) => pick.round >= 1);
  const qualifiers = groupQualifiers(items, picks);
  return [
    groupStageMatches(items, picks),
    ...(qualifiers ? knockoutRounds(qualifiers, knockout) : pendingKnockout(items.length / 2)),
  ];
}

/** Rondas de eliminación sin participantes todavía. */
function pendingKnockout(size: number): BracketMatch[][] {
  return Array.from({ length: roundCount(size) }, (_, index) =>
    Array.from({ length: size / 2 ** (index + 1) }, (_, slot) => ({ round: index + 1, slot, a: null, b: null, winner: null })),
  );
}

/** Los cruces de una ronda por su número (en grupos la ronda 0 va primero). */
export function roundMatches(rounds: readonly BracketMatch[][], round: number): BracketMatch[] {
  return rounds.find((matches) => matches[0]?.round === round) ?? [];
}

/** Un cruce por ronda y slot. */
export function findMatch(rounds: readonly BracketMatch[][], round: number, slot: number): BracketMatch | undefined {
  return roundMatches(rounds, round).find((match) => match.slot === slot);
}

function knockoutRounds(items: readonly string[], picks: readonly BracketPick[]): BracketMatch[][] {
  const size = bracketSlots(items.length);
  const order = seedBracket(size);
  const chosen = new Map(picks.map((pick) => [key(pick.round, pick.slot), pick.winner]));
  const rounds: BracketMatch[][] = [];
  let previous: BracketMatch[] | null = null;
  for (let round = 1; round <= roundCount(size); round++) {
    const matches: BracketMatch[] = [];
    const count = size / 2 ** round;
    for (let slot = 0; slot < count; slot++) {
      if (!previous) {
        // La siembra estándar pone cada siembra que falta frente a una de las mejores: nunca hay dos pases directos juntos.
        const top = items[order[slot * 2]! - 1] ?? null;
        const bottom = items[order[slot * 2 + 1]! - 1] ?? null;
        if (top === null || bottom === null) {
          const alone = top ?? bottom;
          matches.push({ round, slot, a: alone, b: null, winner: alone, bye: true });
          continue;
        }
      }
      const a: string | null = previous ? previous[slot * 2]!.winner : items[order[slot * 2]! - 1]!;
      const b: string | null = previous ? previous[slot * 2 + 1]!.winner : items[order[slot * 2 + 1]! - 1]!;
      const picked = chosen.get(key(round, slot)) ?? null;
      const winner = a !== null && b !== null && (picked === a || picked === b) ? picked : null;
      matches.push({ round, slot, a, b, winner });
    }
    rounds.push(matches);
    previous = matches;
  }
  return rounds;
}

/** Que el cruce exista, tenga a sus dos participantes y el ganador sea uno de ellos. */
export function isValidPick(items: readonly string[], picks: readonly BracketPick[], pick: BracketPick, layout: BracketLayout = "knockout"): boolean {
  const match = findMatch(bracketRounds(items, picks, layout), pick.round, pick.slot);
  return Boolean(match && match.a !== null && match.b !== null && (pick.winner === match.a || pick.winner === match.b));
}

/** Las elecciones que siguen en pie: las que llegan a su cruce, de la primera ronda en adelante. */
export function livePicks(items: readonly string[], picks: readonly BracketPick[], layout: BracketLayout = "knockout"): BracketPick[] {
  return bracketRounds(items, picks, layout)
    .flat()
    .flatMap((match) => (match.winner && !match.bye ? [{ round: match.round, slot: match.slot, winner: match.winner }] : []));
}

export interface PickResult {
  picks: BracketPick[];
  /** Elecciones posteriores que dependían de la que cambió y ya no llegan a su cruce. */
  removed: BracketPick[];
}

/**
 * Aplica una elección: reemplaza la del cruce y quita las posteriores que dependían de la anterior. `null` si la elección no es
 * válida (el cruce no existe, le falta un participante o el ganador no llega a él).
 */
export function applyPick(
  items: readonly string[],
  picks: readonly BracketPick[],
  pick: BracketPick,
  layout: BracketLayout = "knockout",
): PickResult | null {
  const current = livePicks(items, picks, layout);
  if (!isValidPick(items, current, pick, layout)) return null;
  const before = current.find((p) => p.round === pick.round && p.slot === pick.slot);
  const next = [...current.filter((p) => !(p.round === pick.round && p.slot === pick.slot)), pick];
  // En «El que gana sigue», otro ganador cambia todos los duelos que siguen, aunque los suyos todavía puedan llegar a ellos.
  const restart = layout === "winner_stays" && before !== undefined && before.winner !== pick.winner;
  const kept = livePicks(items, restart ? next.filter((p) => p.round <= pick.round) : next, layout);
  const keptKeys = new Set(kept.map((p) => key(p.round, p.slot)));
  return { picks: kept, removed: next.filter((p) => !keptKeys.has(key(p.round, p.slot))) };
}

/**
 * Quién gana un cruce "por mis notas" (y con "No conozco a ninguno"): el de mayor nota del dueño; sin notas o con empate, la mejor
 * siembra. `scoreOf` devuelve una clave comparable (mayor es mejor) o `null` sin nota.
 */
export function resolveByRatings(
  a: string,
  b: string,
  scoreOf: (id: string) => number | null,
  seedOf: (id: string) => number,
): string {
  const scoreA = scoreOf(a);
  const scoreB = scoreOf(b);
  if (scoreA !== null && scoreB !== null && scoreA !== scoreB) return scoreA > scoreB ? a : b;
  if (scoreA !== null && scoreB === null) return a;
  if (scoreB !== null && scoreA === null) return b;
  return seedOf(a) <= seedOf(b) ? a : b;
}

/** Clave comparable de una nota: primero las estrellas y, dentro de ellas, la nota detallada si la hay. */
export function ratingKey(score: { stars: string | number; detailedScore: number | null } | null): number | null {
  if (!score) return null;
  return Number(score.stars) * 1000 + (score.detailedScore ?? 0);
}

/**
 * Elecciones "por mis notas" para los cruces de una ronda que están listos y sin ganador; `only` limita a algunos (un grupo). En la
 * eliminación de un cuadro de grupos desempata la siembra de origen, no la de la eliminación.
 */
export function resolveRound(
  items: readonly string[],
  picks: readonly BracketPick[],
  round: number,
  scoreOf: (id: string) => number | null,
  layout: BracketLayout = "knockout",
  only: (match: BracketMatch) => boolean = () => true,
): BracketPick[] {
  const seedOf = seedIndex(items);
  const matches = roundMatches(bracketRounds(items, picks, layout), round);
  return matches.flatMap((match) =>
    only(match) && match.a !== null && match.b !== null && match.winner === null
      ? [{ round, slot: match.slot, winner: resolveByRatings(match.a, match.b, scoreOf, seedOf) }]
      : [],
  );
}

/** Siembra de cada participante (1 = favorito). */
export function seedIndex(items: readonly string[]): (id: string) => number {
  const seeds = new Map(items.map((id, index) => [id, index + 1]));
  return (id) => seeds.get(id) ?? Number.POSITIVE_INFINITY;
}

/** El primer cruce listo sin ganador, ronda por ronda; `null` si el cuadro está completo. */
export function nextOpenMatch(rounds: readonly BracketMatch[][]): BracketMatch | null {
  for (const matches of rounds) {
    const open = matches.find((match) => match.a !== null && match.b !== null && match.winner === null);
    if (open) return open;
  }
  return null;
}

/** Campeón del cuadro, si la final tiene ganador. «Canción por canción» no tiene final ni campeón: su ronda son varios cruces. */
export function bracketChampion(rounds: readonly BracketMatch[][]): string | null {
  const last = rounds.at(-1);
  return last?.length === 1 ? last[0]!.winner : null;
}
