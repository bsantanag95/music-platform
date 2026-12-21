// Reglas puras de los torneos en vivo (openspec add-tournaments-phase6, ADR 0086): duración de las rondas, calendario, forma válida,
// quién puede crear uno (decisión T8) y cómo se decide un cruce. Los `CHECK` de drizzle/0117_live_tournaments.sql repiten las listas.
// La siembra y el armado de rondas son los del cuadro (`src/lib/brackets/seed.ts`).

import { isBracketSize, roundCount } from "@/lib/brackets/seed";

export const LIVE_ROUND_LENGTHS = ["hour", "day", "three_days"] as const;
export type LiveRoundLength = (typeof LIVE_ROUND_LENGTHS)[number];

export const LIVE_STATUSES = ["active", "finished"] as const;
export type LiveStatus = (typeof LIVE_STATUSES)[number];

/** Con qué se decidió un cruce; todo lo que no es `votes` es un desempate. */
export const LIVE_DECIDED_BY = ["votes", "head_to_head", "rating", "seed"] as const;
export type LiveDecidedBy = (typeof LIVE_DECIDED_BY)[number];

const HOUR_MS = 60 * 60_000;
const DAY_MS = 24 * HOUR_MS;

export const LIVE_LIMITS = {
  titleMax: 100,
  /** Antigüedad mínima de una cuenta sin permiso editorial. */
  minAccountAgeDays: 30,
  /** Torneos sin terminar por cuenta sin permiso editorial. */
  activePerOwner: 1,
  /** Hasta cuándo se puede programar el inicio. */
  maxStartDays: 14,
} as const;

/** Señal de voto inflado, solo para quien modera: un lado con muchos votos y la mayoría de cuentas nuevas. */
export const LIVE_SUSPICION = { minVotes: 10, newAccountDays: 7, minShare: 0.5 } as const;

export function roundLengthMs(length: LiveRoundLength): number {
  if (length === "hour") return HOUR_MS;
  return length === "day" ? DAY_MS : 3 * DAY_MS;
}

/** Ventana de la ronda `round` (desde 1): calendario fijo desde el inicio. */
export function roundWindow(start: Date, length: LiveRoundLength, round: number): { opensAt: Date; closesAt: Date } {
  const ms = roundLengthMs(length);
  return { opensAt: new Date(start.getTime() + (round - 1) * ms), closesAt: new Date(start.getTime() + round * ms) };
}

/** Apertura y cierre de todas las rondas, de la primera a la final. */
export function liveSchedule(start: Date, length: LiveRoundLength, size: number): { round: number; opensAt: Date; closesAt: Date }[] {
  return Array.from({ length: roundCount(size) }, (_, index) => ({ round: index + 1, ...roundWindow(start, length, index + 1) }));
}

/** Cierre de la final. */
export function liveEnd(start: Date, length: LiveRoundLength, size: number): Date {
  return roundWindow(start, length, roundCount(size)).closesAt;
}

/** En qué está un torneo en vivo según su calendario. */
export interface LiveCalendar {
  state: "open" | "upcoming" | "finished";
  /** Participantes que quedan en la ronda en curso; `null` si todavía no empieza o ya terminó. */
  participants: number | null;
  startsAt: string;
  /** Cierre de la ronda en curso (de la primera si no empezó; de la última si terminó). */
  closesAt: string;
}

/** El estado sale del calendario, sin cerrar rondas: sirve para listados. */
export function liveCalendar(
  live: { size: number; roundLength: LiveRoundLength; status: LiveStatus; startsAt: Date; endsAt: Date },
  now: Date,
): LiveCalendar {
  const state = live.status !== "active" || live.endsAt <= now ? "finished" : live.startsAt <= now ? "open" : "upcoming";
  const elapsed = Math.floor((now.getTime() - live.startsAt.getTime()) / roundLengthMs(live.roundLength));
  const round = Math.min(Math.max(elapsed + 1, 1), roundCount(live.size));
  return {
    state,
    participants: state === "open" ? live.size / 2 ** (round - 1) : null,
    startsAt: live.startsAt.toISOString(),
    closesAt: (state === "finished" ? live.endsAt : roundWindow(live.startsAt, live.roundLength, state === "open" ? round : 1).closesAt).toISOString(),
  };
}

export type LiveShapeProblem = "title" | "size" | "duplicate";

/** El primer problema de un alta, o `null` si es válida. */
export function validateLiveShape(input: { title: string; entries: readonly string[] }): LiveShapeProblem | null {
  const title = input.title.trim();
  if (title.length < 1 || title.length > LIVE_LIMITS.titleMax) return "title";
  if (new Set(input.entries).size !== input.entries.length) return "duplicate";
  if (!isBracketSize(input.entries.length)) return "size";
  return null;
}

/**
 * Inicio pedido: sin fecha o con una que ya pasó hace menos de una hora, ahora (el formulario redondea al minuto y la persona tarda en
 * enviarlo); `null` si cae más atrás o más allá del máximo.
 */
export function resolveStart(requested: Date | null, now: Date): Date | null {
  if (!requested) return now;
  const diff = requested.getTime() - now.getTime();
  if (Number.isNaN(diff) || diff < -HOUR_MS || diff > LIVE_LIMITS.maxStartDays * DAY_MS) return null;
  return diff <= 0 ? now : requested;
}

/** Puede crear un torneo en vivo: permiso editorial o cuenta con la antigüedad mínima. */
export function canCreateLive(input: { editorial: boolean; accountCreatedAt: Date }, now: Date): boolean {
  return input.editorial || now.getTime() - input.accountCreatedAt.getTime() >= LIVE_LIMITS.minAccountAgeDays * DAY_MS;
}

export interface LiveTally {
  votes: number;
  /** Votos en el enfrentamiento directo del par; 0 si no existe. */
  headToHead: number;
  /** Nota media de la casa; `null` sin notas. */
  rating: number | null;
  /** Siembra (1 = favorito). */
  seed: number;
}

/** Quién gana un cruce cerrado: votos, enfrentamiento directo, nota media y siembra, en ese orden. */
export function decideMatch(a: LiveTally, b: LiveTally): { winner: "a" | "b"; decidedBy: LiveDecidedBy } {
  if (a.votes !== b.votes) return { winner: a.votes > b.votes ? "a" : "b", decidedBy: "votes" };
  if (a.headToHead !== b.headToHead) return { winner: a.headToHead > b.headToHead ? "a" : "b", decidedBy: "head_to_head" };
  // Sin notas de un lado no hay comparación: una sola nota no dice quién es mejor.
  if (a.rating !== null && b.rating !== null && a.rating !== b.rating) return { winner: a.rating > b.rating ? "a" : "b", decidedBy: "rating" };
  return { winner: a.seed <= b.seed ? "a" : "b", decidedBy: "seed" };
}

/** Un lado con muchos votos y la mitad o más de cuentas nuevas. */
export function isSuspicious(votes: number, newAccountVotes: number): boolean {
  return votes >= LIVE_SUSPICION.minVotes && newAccountVotes / votes >= LIVE_SUSPICION.minShare;
}
