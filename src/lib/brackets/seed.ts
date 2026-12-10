// Reglas puras del cuadro personal de eliminación directa (openspec: add-tournaments-phase1, spec bracket-laminas; ADR 0082).
// Se comparten entre el servidor, que valida cada elección con la lista bloqueada, y el cliente, que juega y resuelve por notas
// sin esperar al servidor. Los participantes llegan en orden de siembra (índice 0 = siembra 1); una elección es
// `(round, slot, winner)`, con `round` desde 1 y `slot` desde 0 dentro de la ronda.

export const BRACKET_SIZES = [4, 8, 16, 32, 64] as const;
export type BracketSize = (typeof BRACKET_SIZES)[number];

export const BRACKET_FORMATS = ["b4", "b8", "b16", "b32", "b64"] as const;
export type BracketFormat = (typeof BRACKET_FORMATS)[number];

export const BRACKET_MIN_SIZE: BracketSize = 4;
export const BRACKET_MAX_SIZE: BracketSize = 64;

export function isBracketSize(value: number): value is BracketSize {
  return (BRACKET_SIZES as readonly number[]).includes(value);
}

export function bracketFormat(size: BracketSize): BracketFormat {
  return `b${size}` as BracketFormat;
}

export function bracketSizeOf(format: BracketFormat): BracketSize {
  return Number(format.slice(1)) as BracketSize;
}

/** El tamaño que se juega con `count` participantes: el pedido si alcanzan, si no la mayor potencia de 2 que cabe; `null` con menos de 4. */
export function fittingBracketSize(count: number, requested: BracketSize = BRACKET_MAX_SIZE): BracketSize | null {
  const fitting = [...BRACKET_SIZES].reverse().find((size) => size <= requested && size <= count);
  return fitting ?? null;
}

export function roundCount(size: number): number {
  return Math.log2(size);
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
  b: string | null;
  winner: string | null;
}

const key = (round: number, slot: number) => `${round}:${slot}`;

/**
 * Las rondas del cuadro con sus cruces, a partir de los participantes en orden de siembra y las elecciones. Una elección cuyo
 * ganador no llega a ese cruce se ignora (no se muestra ni avanza).
 */
export function bracketRounds(items: readonly string[], picks: readonly BracketPick[]): BracketMatch[][] {
  const order = seedBracket(items.length);
  const chosen = new Map(picks.map((pick) => [key(pick.round, pick.slot), pick.winner]));
  const rounds: BracketMatch[][] = [];
  let previous: BracketMatch[] | null = null;
  for (let round = 1; round <= roundCount(items.length); round++) {
    const matches: BracketMatch[] = [];
    const count = items.length / 2 ** round;
    for (let slot = 0; slot < count; slot++) {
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
export function isValidPick(items: readonly string[], picks: readonly BracketPick[], pick: BracketPick): boolean {
  const match = bracketRounds(items, picks)[pick.round - 1]?.[pick.slot];
  return Boolean(match && match.a !== null && match.b !== null && (pick.winner === match.a || pick.winner === match.b));
}

/** Las elecciones que siguen en pie: las que llegan a su cruce, de la primera ronda en adelante. */
export function livePicks(items: readonly string[], picks: readonly BracketPick[]): BracketPick[] {
  return bracketRounds(items, picks)
    .flat()
    .flatMap((match) => (match.winner ? [{ round: match.round, slot: match.slot, winner: match.winner }] : []));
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
export function applyPick(items: readonly string[], picks: readonly BracketPick[], pick: BracketPick): PickResult | null {
  const current = livePicks(items, picks);
  if (!isValidPick(items, current, pick)) return null;
  const next = [...current.filter((p) => !(p.round === pick.round && p.slot === pick.slot)), pick];
  const kept = livePicks(items, next);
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

/** Elecciones "por mis notas" para los cruces de una ronda que están listos y sin ganador. */
export function resolveRound(
  items: readonly string[],
  picks: readonly BracketPick[],
  round: number,
  scoreOf: (id: string) => number | null,
): BracketPick[] {
  const seedOf = seedIndex(items);
  const matches = bracketRounds(items, picks)[round - 1] ?? [];
  return matches.flatMap((match) =>
    match.a !== null && match.b !== null && match.winner === null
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

/** Campeón del cuadro, si la final tiene ganador. */
export function bracketChampion(rounds: readonly BracketMatch[][]): string | null {
  return rounds.at(-1)?.[0]?.winner ?? null;
}
