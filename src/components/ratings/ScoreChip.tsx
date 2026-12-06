import { levelForScore } from "@/lib/ratings/score-levels";

// Ficha del puntaje 1–100 fuera de «Mis valoraciones» (openspec: color-scores-sitewide, spec `rating-display`, «El
// puntaje se colorea por su nivel»): `86` y `/100` sobre el fondo y con el tono de número de su nivel (`score-levels`).
// Por defecto es decorativa: el valor lo anuncia la etiqueta accesible de la nota que la contiene. Con `announce` su
// texto (`86/100`) se lee tal cual, para cuando nada más lo anuncia (forma compacta). Las estrellas no se colorean.

const SIZES = {
  sm: { chip: "px-1.5 py-0.5 text-xs", scale: "text-[0.625rem]" },
  md: { chip: "px-2 py-1 text-sm", scale: "text-xs" },
  /** El valor elegido en el diálogo del puntaje. */
  lg: { chip: "px-3 py-1.5 text-2xl", scale: "text-sm" },
} as const;

export function ScoreChip({
  score,
  size = "sm",
  announce = false,
  className = "",
}: {
  score: number;
  size?: keyof typeof SIZES;
  /** Deja que el lector de pantalla lea `86/100` (si no, la ficha es decorativa). */
  announce?: boolean;
  className?: string;
}) {
  const level = levelForScore(score);
  const sizes = SIZES[size];
  return (
    <span
      aria-hidden={announce ? undefined : true}
      data-level={level.id}
      data-testid="score-chip"
      className={`inline-flex items-baseline rounded font-data font-medium leading-none tabular-nums ${sizes.chip} ${className}`}
      style={{ backgroundColor: level.background, color: level.foreground }}
    >
      {score}
      <span className={`${sizes.scale} font-normal opacity-75`}>/100</span>
    </span>
  );
}
