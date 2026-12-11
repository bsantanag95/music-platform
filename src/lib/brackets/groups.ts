// Fase de grupos del formato grupos + eliminación (openspec: add-tournaments-phase4, spec bracket-groups; ADR 0084). Funciones puras
// que comparten el cliente (jugar) y el servidor (validar, resultado de la comunidad). Los participantes llegan en orden de siembra
// (índice 0 = siembra 1); los grupos son de 4 y se arman por bombos en serpentina. Las elecciones de grupo son `(round = 0, slot, winner)`
// con `slot = grupo·6 + duelo`.

import type { BracketMatch, BracketPick } from "./seed";

export const GROUP_SIZE = 4;
export const GROUP_MATCHES = 6;

/** Duelos de un grupo por jornada, con la posición de cada uno en su grupo (0 = el del bombo 1). */
const MATCH_ORDER: ReadonlyArray<readonly [number, number]> = [
  [0, 3],
  [1, 2],
  [0, 2],
  [3, 1],
  [0, 1],
  [2, 3],
];

export function groupCount(participants: number): number {
  return participants / GROUP_SIZE;
}

/**
 * Siembras de cada grupo (desde 1), por bombos de G: el grupo g recibe la siembra g + 1 del bombo 1 y las de los siguientes en
 * serpentina (bombo 2 al revés, bombo 3 al derecho, bombo 4 al revés). Cada grupo suma lo mismo y las dos primeras siembras de un
 * bombo nunca comparten grupo.
 */
export function groupSeeds(participants: number): number[][] {
  const groups = groupCount(participants);
  return Array.from({ length: groups }, (_, g) => [g + 1, 2 * groups - g, 2 * groups + g + 1, 4 * groups - g]);
}

/** Los participantes de cada grupo, en el orden de sus bombos. */
export function groupMembers(items: readonly string[]): string[][] {
  return groupSeeds(items.length).map((seeds) => seeds.map((seed) => items[seed - 1]!));
}

/** Grupo de un duelo de la fase de grupos. */
export function groupOfSlot(slot: number): number {
  return Math.floor(slot / GROUP_MATCHES);
}

/** Letra del grupo: A, B, … (hasta 16 grupos). */
export function groupLetter(group: number): string {
  return String.fromCharCode(65 + group);
}

/** Los duelos de la fase de grupos (ronda 0), grupo por grupo y jornada por jornada, con sus ganadores elegidos. */
export function groupStageMatches(items: readonly string[], picks: readonly BracketPick[]): BracketMatch[] {
  const chosen = new Map(picks.filter((pick) => pick.round === 0).map((pick) => [pick.slot, pick.winner]));
  return groupMembers(items).flatMap((members, group) =>
    MATCH_ORDER.map(([x, y], index) => {
      const slot = group * GROUP_MATCHES + index;
      const a = members[x]!;
      const b = members[y]!;
      const picked = chosen.get(slot) ?? null;
      return { round: 0, slot, a, b, winner: picked === a || picked === b ? picked : null };
    }),
  );
}

export interface GroupStanding {
  id: string;
  wins: number;
  played: number;
  /** Entre los dos primeros de un grupo decidido. */
  qualified: boolean;
}

export interface GroupTable {
  group: number;
  standings: GroupStanding[];
  /** Los 6 duelos tienen ganador. */
  complete: boolean;
}

/**
 * Orden de un grupo: por victorias; entre dos empatados decide el duelo entre ellos y entre tres o más, las victorias entre ellos y
 * después la siembra (`seedOf`, menor es mejor). Con cuatro participantes y un ganador por duelo no hay más casos.
 */
export function rankGroup(
  members: readonly string[],
  matches: ReadonlyArray<{ a: string | null; b: string | null; winner: string | null }>,
  seedOf: (id: string) => number,
): string[] {
  const decided = matches.filter((match) => match.winner !== null && match.a !== null && match.b !== null);
  const winsAmong = (id: string, among: ReadonlySet<string>) =>
    decided.filter((match) => match.winner === id && among.has(match.a === id ? match.b! : match.a!)).length;
  const all = new Set(members);
  const total = new Map(members.map((id) => [id, winsAmong(id, all)]));
  const byWins = [...members].sort((x, y) => total.get(y)! - total.get(x)! || seedOf(x) - seedOf(y));
  const ranked: string[] = [];
  for (let start = 0; start < byWins.length; ) {
    let end = start;
    while (end + 1 < byWins.length && total.get(byWins[end + 1]!) === total.get(byWins[start]!)) end++;
    const tied = byWins.slice(start, end + 1);
    const among = new Set(tied);
    ranked.push(...tied.sort((x, y) => winsAmong(y, among) - winsAmong(x, among) || seedOf(x) - seedOf(y)));
    start = end + 1;
  }
  return ranked;
}

/** La tabla de cada grupo con las elecciones hechas: en un grupo incompleto el orden es provisional y nadie pasa todavía. */
export function groupTables(items: readonly string[], picks: readonly BracketPick[]): GroupTable[] {
  const seeds = new Map(items.map((id, index) => [id, index + 1]));
  const seedOf = (id: string) => seeds.get(id) ?? Number.POSITIVE_INFINITY;
  const matches = groupStageMatches(items, picks);
  return groupMembers(items).map((members, group) => {
    const own = matches.filter((match) => groupOfSlot(match.slot) === group);
    const complete = own.every((match) => match.winner !== null);
    const order = rankGroup(members, own, seedOf);
    return {
      group,
      complete,
      standings: order.map((id, index) => ({
        id,
        wins: own.filter((match) => match.winner === id).length,
        played: own.filter((match) => match.winner !== null && (match.a === id || match.b === id)).length,
        qualified: complete && index < 2,
      })),
    };
  });
}

/**
 * Los clasificados en el orden de siembra de la eliminación: los primeros de cada grupo (A, B, …) y después los segundos en el mismo
 * orden. Con la siembra estándar el primero del grupo g se cruza con el segundo del grupo G − 1 − g, nunca con el de su grupo. `null`
 * mientras algún grupo no está decidido.
 */
export function groupQualifiers(items: readonly string[], picks: readonly BracketPick[]): string[] | null {
  const tables = groupTables(items, picks);
  if (tables.some((table) => !table.complete)) return null;
  return [...tables.map((table) => table.standings[0]!.id), ...tables.map((table) => table.standings[1]!.id)];
}
