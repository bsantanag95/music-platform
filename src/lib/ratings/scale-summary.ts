import { levelForRating } from "@/lib/ratings/score-levels";
import type { MyRatingsScaleFacet, MyRatingsScoreBucket } from "@/lib/api/schemas/my-ratings";

// Resumen y ajuste local de «Tu escala» (openspec: redesign-ratings-score-phase2). La faceta `scale` de
// `GET /api/me/ratings` trae los puntajes usados con su cantidad; de ahí salen la media, la mediana y el rango sin
// otra consulta, y `adjustScale` la mantiene al día cuando la persona afina, edita o borra sin recargar la lista.

export interface ScaleSummary {
  /** Cantidad de valoraciones con puntaje. */
  count: number;
  /** Media redondeada a entero: es la cifra que se muestra y la que da el color del nivel. */
  mean: number;
  /** Mediana redondeada a entero (con cantidad par, promedio de las dos centrales). */
  median: number;
  min: number;
  max: number;
}

/** Resumen de los puntajes usados, o `null` si no hay ninguno. No depende del orden de `scores`. */
export function summarizeScale(scores: readonly MyRatingsScoreBucket[]): ScaleSummary | null {
  const buckets = [...scores.filter((bucket) => bucket.count > 0)].sort((a, b) => a.value - b.value);
  const count = buckets.reduce((sum, bucket) => sum + bucket.count, 0);
  if (count === 0) return null;
  const total = buckets.reduce((sum, bucket) => sum + bucket.value * bucket.count, 0);
  // Valor en la posición `index` (base 0) de la lista expandida, sin expandirla.
  const at = (index: number): number => {
    let seen = 0;
    for (const bucket of buckets) {
      seen += bucket.count;
      if (index < seen) return bucket.value;
    }
    return buckets[buckets.length - 1]!.value;
  };
  const middle = Math.floor(count / 2);
  const median = count % 2 === 1 ? at(middle) : (at(middle - 1) + at(middle)) / 2;
  return {
    count,
    mean: Math.round(total / count),
    median: Math.round(median),
    min: buckets[0]!.value,
    max: buckets[buckets.length - 1]!.value,
  };
}

type ScaleEntry = { stars: number; detailedScore: number | null };

function bump(scale: MyRatingsScaleFacet, entry: ScaleEntry, delta: 1 | -1): MyRatingsScaleFacet {
  const levelId = levelForRating(entry).id;
  const levels = { ...scale.levels, [levelId]: Math.max(0, scale.levels[levelId] + delta) };
  if (entry.detailedScore === null) {
    return { ...scale, levels, untuned: Math.max(0, scale.untuned + delta) };
  }
  const value = entry.detailedScore;
  const existing = scale.scores.find((bucket) => bucket.value === value);
  const scores = existing
    ? scale.scores
        .map((bucket) => (bucket.value === value ? { ...bucket, count: bucket.count + delta } : bucket))
        .filter((bucket) => bucket.count > 0)
    : delta > 0
      ? [...scale.scores, { value, count: 1 }].sort((a, b) => a.value - b.value)
      : scale.scores;
  return { ...scale, levels, scores };
}

/**
 * Aplica un cambio local a la faceta: quita `before` (si no es `null`) y agrega `after` (si no es `null`). Sirve
 * para afinar (sin puntaje → con puntaje), editar estrellas o puntaje, agregar o borrar. Nunca baja de cero.
 */
export function adjustScale(
  scale: MyRatingsScaleFacet,
  before: ScaleEntry | null,
  after: ScaleEntry | null,
): MyRatingsScaleFacet {
  let next = scale;
  if (before) next = bump(next, before, -1);
  if (after) next = bump(next, after, 1);
  return next;
}
