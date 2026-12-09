import { bandScores, levelForRating } from "@/lib/ratings/score-levels";
import type { MyRatingEntry } from "@/lib/api/schemas/my-ratings";

interface ScoreBandRulerProps {
  entry: Pick<MyRatingEntry, "stars" | "detailedScore">;
  className?: string;
}

// Mini regla de la banda (openspec: redesign-ratings-score-phase3 D3, rescale-detailed-score-bands): una marca por
// cifra que permiten las estrellas (de 5 para 3,5★–5★ a 20 para ½★). Con puntaje, las anteriores van en el color del
// nivel atenuado, la del puntaje en el color pleno y más alta, y las siguientes en gris; sin puntaje, todas en gris. Decorativa: el puntaje y el nivel ya están en el
// texto visible y en el nombre accesible de la Ficha.
export function ScoreBandRuler({ entry, className = "" }: ScoreBandRulerProps) {
  const level = levelForRating(entry);
  const score = entry.detailedScore;
  return (
    <span aria-hidden data-testid="score-band-ruler" className={`flex h-3 items-end gap-0.5 ${className}`}>
      {bandScores(entry.stars).map((value) => {
        const state = score === null || value > score ? "after" : value === score ? "current" : "before";
        return (
          <span
            key={value}
            data-state={state}
            className={`w-1 rounded-full ${state === "current" ? "h-3" : "h-2"} ${
              state === "after" ? "bg-ink-border" : state === "before" ? "opacity-50" : ""
            }`}
            style={state === "after" ? undefined : { backgroundColor: level.background }}
          />
        );
      })}
    </span>
  );
}
