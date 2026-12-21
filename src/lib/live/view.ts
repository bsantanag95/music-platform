// Lo que la página de un torneo en vivo deduce de sus cruces (openspec: redesign-live-page). Funciones puras, sin textos.

/** El próximo cruce sin votar después de `from`, dando la vuelta; `null` si no queda ninguno. `from` puede ser -1 (desde el principio). */
export function nextUnvoted(voted: readonly boolean[], from: number): number | null {
  for (let step = 1; step <= voted.length; step++) {
    const index = (from + step) % voted.length;
    if (!voted[index]) return index;
  }
  return null;
}

/** De los cruces cerrados que votó quien mira, en cuántos avanzó su elección. */
export function viewerHits(matches: readonly { viewerSide: "a" | "b" | null; winnerSide: "a" | "b" | null }[]): { voted: number; hits: number } {
  const voted = matches.filter((match) => match.viewerSide !== null && match.winnerSide !== null);
  return { voted: voted.length, hits: voted.filter((match) => match.viewerSide === match.winnerSide).length };
}
