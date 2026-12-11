// Reglas puras de las ligas (openspec add-tournaments-phase5, ADR 0085): calendario por el método del círculo, puntos de un
// partido (decisión T7), tabla, y ascenso y descenso. Las comparten el servicio, la página y los tests; los `CHECK` de
// drizzle/0116_leagues.sql repiten los límites y la regla de puntos.

export const LEAGUE_CADENCES = ["daily", "weekly"] as const;
export type LeagueCadence = (typeof LEAGUE_CADENCES)[number];

export const LEAGUE_SEASON_STATUSES = ["active", "finished"] as const;
export type LeagueSeasonStatus = (typeof LEAGUE_SEASON_STATUSES)[number];

export const LEAGUE_LIMITS = {
  titleMax: 100,
  minDivisions: 1,
  maxDivisions: 4,
  minDivisionSize: 4,
  maxDivisionSize: 20,
  minPromotionSpots: 1,
  maxPromotionSpots: 3,
  /** Ligas con temporada en curso por cuenta. */
  activePerOwner: 3,
} as const;

const DAY_MS = 24 * 60 * 60_000;

/** Duración de una jornada según la cadencia. */
export function cadenceMs(cadence: LeagueCadence): number {
  return cadence === "daily" ? DAY_MS : 7 * DAY_MS;
}

/** Jornadas de una división de `n`: `n − 1` con `n` par, `n` con `n` impar (un libre por jornada). */
export function matchdayCount(n: number): number {
  return n % 2 === 0 ? n - 1 : n;
}

/**
 * Todos contra todos por el método del círculo: jornadas de pares de posiciones (0..n−1). Con `n` impar se suma un
 * hueco y quien cae contra él descansa esa jornada. Cada par aparece exactamente una vez.
 */
export function roundRobin(n: number): Array<Array<[number, number]>> {
  const slots: number[] = Array.from({ length: n }, (_, i) => i);
  if (n % 2 === 1) slots.push(-1);
  const m = slots.length;
  const days: Array<Array<[number, number]>> = [];
  let ring = slots;
  for (let day = 0; day < m - 1; day += 1) {
    const pairs: Array<[number, number]> = [];
    for (let i = 0; i < m / 2; i += 1) {
      const x = ring[i]!;
      const y = ring[m - 1 - i]!;
      if (x >= 0 && y >= 0) pairs.push(x < y ? [x, y] : [y, x]);
    }
    days.push(pairs);
    // El primero queda fijo; el resto gira una posición.
    ring = [ring[0]!, ring[m - 1]!, ...ring.slice(1, m - 1)];
  }
  return days;
}

/** Puntos de un partido cerrado: igualdad (también 0–0) 1 y 1; el ganador con 55 % o más 3 y 0; con menos, 2 y 1. */
export function matchPoints(votesA: number, votesB: number): { a: number; b: number } {
  if (votesA === votesB) return { a: 1, b: 1 };
  const total = votesA + votesB;
  const winner = Math.max(votesA, votesB);
  // 20·v ≥ 11·total ⇔ v/total ≥ 0,55, en enteros (el mismo cálculo del CHECK de la base).
  const commanding = 20 * winner >= 11 * total;
  const [win, lose] = commanding ? [3, 0] : [2, 1];
  return votesA > votesB ? { a: win, b: lose } : { a: lose, b: win };
}

/** Margen de un lado en puntos porcentuales (−100..100); 0 sin votos. */
export function matchMargin(own: number, other: number): number {
  const total = own + other;
  return total === 0 ? 0 : ((own - other) / total) * 100;
}

/** Un partido cerrado entre dos posiciones de la división. */
export interface ClosedMatch {
  a: number;
  b: number;
  votesA: number;
  votesB: number;
  pointsA: number;
  pointsB: number;
}

export interface StandingRow {
  position: number;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  points: number;
  /** Suma de márgenes en puntos porcentuales. */
  diff: number;
  /** Puesto en la tabla, desde 1. */
  rank: number;
}

/** Tabla de una división de `n` participantes: puntos, diferencia, victorias y orden de alta. */
export function standings(n: number, matches: ClosedMatch[]): StandingRow[] {
  const rows = Array.from({ length: n }, (_, position) => ({ position, played: 0, won: 0, drawn: 0, lost: 0, points: 0, diff: 0, rank: 0 }));
  for (const match of matches) {
    const a = rows[match.a];
    const b = rows[match.b];
    if (!a || !b) continue;
    a.played += 1;
    b.played += 1;
    a.points += match.pointsA;
    b.points += match.pointsB;
    a.diff += matchMargin(match.votesA, match.votesB);
    b.diff += matchMargin(match.votesB, match.votesA);
    if (match.votesA === match.votesB) {
      a.drawn += 1;
      b.drawn += 1;
    } else if (match.votesA > match.votesB) {
      a.won += 1;
      b.lost += 1;
    } else {
      b.won += 1;
      a.lost += 1;
    }
  }
  const sorted = rows.sort((x, y) => y.points - x.points || y.diff - x.diff || y.won - x.won || x.position - y.position);
  sorted.forEach((row, index) => {
    row.rank = index + 1;
  });
  return sorted;
}

/** Zona de un puesto: sube, baja o se queda. Primera no sube; la última división no baja. */
export function standingZone(rank: number, size: number, level: number, divisions: number, spots: number): "promotion" | "relegation" | null {
  if (level > 1 && rank <= spots) return "promotion";
  if (level < divisions && rank > size - spots) return "relegation";
  return null;
}

/**
 * Divisiones de la temporada siguiente a partir del orden final de cada una (posiciones de entrada ordenadas por la
 * tabla, de Primera hacia abajo, como ids). Los `spots` primeros de la división `n + 1` suben y los `spots` últimos de la
 * `n` bajan; el resto se queda, en su orden de la tabla.
 */
export function nextSeasonDivisions<T>(finalOrder: T[][], spots: number): T[][] {
  const next = finalOrder.map((order) => [...order]);
  for (let level = 0; level < finalOrder.length - 1; level += 1) {
    const upper = finalOrder[level]!;
    const lower = finalOrder[level + 1]!;
    const down = upper.slice(upper.length - spots);
    const up = lower.slice(0, spots);
    next[level] = next[level]!.filter((item) => !down.includes(item));
    next[level + 1] = next[level + 1]!.filter((item) => !up.includes(item));
    next[level]!.push(...up);
    next[level + 1]!.unshift(...down);
  }
  return next;
}

export type LeagueInputError = "divisions" | "divisionSize" | "promotionSpots" | "duplicate" | "title";

/** Valida la forma de una liga. Devuelve el primer problema o `null`. */
export function validateLeagueShape(input: { title: string; divisions: string[][]; promotionSpots: number }): LeagueInputError | null {
  const title = input.title.trim();
  if (title.length < 1 || title.length > LEAGUE_LIMITS.titleMax) return "title";
  const { divisions } = input;
  if (divisions.length < LEAGUE_LIMITS.minDivisions || divisions.length > LEAGUE_LIMITS.maxDivisions) return "divisions";
  if (divisions.some((d) => d.length < LEAGUE_LIMITS.minDivisionSize || d.length > LEAGUE_LIMITS.maxDivisionSize)) return "divisionSize";
  const spots = input.promotionSpots;
  if (!Number.isInteger(spots) || spots < LEAGUE_LIMITS.minPromotionSpots || spots > LEAGUE_LIMITS.maxPromotionSpots) return "promotionSpots";
  // Menos de la mitad de la división más chica: nadie sube y baja a la vez.
  if (divisions.length > 1 && spots * 2 >= Math.min(...divisions.map((d) => d.length))) return "promotionSpots";
  const all = divisions.flat().map((id) => id.toLowerCase());
  if (new Set(all).size !== all.length) return "duplicate";
  return null;
}

/** Ventana de la jornada `k` (desde 1) de una temporada que empieza en `start`. */
export function matchdayWindow(start: Date, cadence: LeagueCadence, matchday: number): { opensAt: Date; closesAt: Date } {
  const step = cadenceMs(cadence);
  return { opensAt: new Date(start.getTime() + (matchday - 1) * step), closesAt: new Date(start.getTime() + matchday * step) };
}
