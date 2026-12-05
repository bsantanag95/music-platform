"use client";

import { RatingTile } from "./RatingTile";
import type { RatingsRendererProps } from "./ratings-view";

// Muro (openspec: redesign-ratings-score-phase1): carátulas grandes con la Ficha del puntaje y su leyenda siempre
// visible. Hasta seis columnas en pantallas muy anchas (redesign-ratings-score-phase3) para que la carátula no crezca
// de más; el contenedor no cambia de ancho entre modos.
export function RatingsWall({ entries, actions, display, priorityIds }: RatingsRendererProps) {
  return (
    <ul className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
      {entries.map((entry) => (
        <RatingTile
          key={entry.id}
          entry={entry}
          onEdit={actions.onEdit}
          onUpdate={actions.onUpdate}
          showArtist={display.showArtist}
          showType={display.showType}
          priority={priorityIds?.has(entry.id) ?? false}
        />
      ))}
    </ul>
  );
}
