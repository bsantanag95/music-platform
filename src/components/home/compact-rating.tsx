import { formatStars } from "@/components/album/album-format";
import { ScoreChip } from "@/components/ratings/ScoreChip";

/**
 * Nota en la forma compacta que `rating-display` fija para la actividad de la comunidad: `86/100` si la
 * valoración tiene puntaje detallado, el número de estrellas si no — nunca ambos. Vive fuera de
 * `ActivityCard` (cliente) para que también la usen componentes de servidor como el estante de Inicio.
 */
export function compactRatingValue(stars: string, detailedScore: number | null, locale: string): string {
  return detailedScore != null ? `${detailedScore}/100` : formatStars(Number(stars), locale);
}

/**
 * La misma nota compacta, dibujada tras la estrella ámbar: el puntaje en su `ScoreChip` (color de su nivel,
 * openspec: color-scores-sitewide) o, sin puntaje, el número de estrellas en tono neutro. Se lee igual que el
 * texto plano: la ficha se anuncia (`announce`), y dentro de un contenedor `aria-hidden` queda oculta con él.
 */
export function CompactRatingValue({
  stars,
  detailedScore,
  locale,
}: {
  stars: string;
  detailedScore: number | null;
  locale: string;
}) {
  return detailedScore != null ? (
    <ScoreChip score={detailedScore} announce />
  ) : (
    <span className="font-medium text-paper">{formatStars(Number(stars), locale)}</span>
  );
}
