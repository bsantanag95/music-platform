// Lo que se va a crear, antes de crearlo (openspec: redesign-game-creation-forms, D1): los cruces y los grupos salen de las mismas
// funciones que arman el juego. Los lugares sin ocupar van en `null`.

import { groupMembers } from "@/lib/brackets/groups";
import { BRACKET_MAX_SIZE, BRACKET_SIZES, bracketRounds, fittingBracketSize } from "@/lib/brackets/seed";

export interface PreviewMatch {
  slot: number;
  a: string | null;
  b: string | null;
  /** Pase directo: `a` pasa sin jugar. */
  bye: boolean;
}

/** Relleno que ningún participante usa: un lugar libre. */
const EMPTY = "";
const slotOf = (id: string | null) => (id ? id : null);

/**
 * Las rondas de eliminación. Con `exact` (torneo en vivo) los lugares que faltan quedan libres, porque hay que llenarlos; si no, con el
 * mínimo de participantes son pases directos, como al crear el cuadro.
 */
export function previewRounds(ids: readonly string[], { exact = false }: { exact?: boolean } = {}): PreviewMatch[][] {
  const size = BRACKET_SIZES.find((option) => option >= ids.length) ?? BRACKET_MAX_SIZE;
  const byes = !exact && ids.length >= BRACKET_SIZES[0];
  const items = byes ? ids.slice(0, size) : Array.from({ length: size }, (_, index) => ids[index] ?? EMPTY);
  return bracketRounds(items, []).map((matches) => matches.map(({ slot, a, b, bye }) => ({ slot, a: slotOf(a), b: slotOf(b), bye: bye ?? false })));
}

/** Los grupos: los que caben o, mientras no se llega al mínimo, dos con lugares libres. */
export function previewGroups(ids: readonly string[]): (string | null)[][] {
  const size = fittingBracketSize(ids.length, "groups") ?? 8;
  return groupMembers(Array.from({ length: size }, (_, index) => ids[index] ?? EMPTY)).map((members) => members.map(slotOf));
}
