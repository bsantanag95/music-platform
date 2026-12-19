// Siembra propuesta de un cuadro (spec bracket-laminas): por la nota de quien lo arma. La usan el servicio al crearlo y la vista previa
// del alta (openspec: redesign-game-creation-forms, D3), así lo que se ve antes de crear es lo que queda creado.

export interface SeedScore {
  stars: string | number;
  detailedScore: number | null;
}

const scoreValue = (score: SeedScore | null | undefined) => (score ? Number(score.stars) * 1000 + (score.detailedScore ?? 0) : -1);

/** Ordena por la nota (la siembra propuesta), conservando el orden recibido entre iguales, y recorta al tamaño. */
export function proposeSeeds(targetIds: readonly string[], scores: ReadonlyMap<string, SeedScore | null>, size: number): string[] {
  return targetIds
    .map((id, index) => ({ id, index, value: scoreValue(scores.get(id)) }))
    .sort((a, b) => b.value - a.value || a.index - b.index)
    .slice(0, size)
    .map((entry) => entry.id);
}
