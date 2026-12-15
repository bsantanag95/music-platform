import { useTranslations } from "next-intl";
import { levelForScore } from "@/lib/ratings/score-levels";

// Insignia de la nota de la comunidad 1–100 (openspec: add-community-score-badge, capability `community-score-badge`): un
// círculo discreto con solo el número, sin «/100» ni texto, y el borde en el color del nivel (`score-levels`). No va
// rellena como la `ScoreChip`: es una referencia junto al título, no una nota propia. Sin nota (bajo el umbral) no dibuja nada.

export function CommunityScoreBadge({
  score,
  count,
  size = "md",
  className = "",
}: {
  /** Nota 1–100; `null` bajo el umbral de valoraciones. */
  score: number | null;
  /** Valoraciones de la comunidad, para la ayuda al pasar el puntero. */
  count: number;
  /** `sm`: en las filas de un listado. */
  size?: "md" | "sm";
  className?: string;
}) {
  const t = useTranslations("catalog.album.community");
  if (score === null) return null;
  const level = levelForScore(score);
  return (
    <span
      role="img"
      aria-label={t("scoreLabel", { score })}
      title={t("scoreTitle", { count })}
      data-testid="community-score-badge"
      data-level={level.id}
      className={`inline-flex shrink-0 items-center justify-center rounded-full border-2 bg-ink/60 font-data font-medium leading-none tabular-nums text-paper ${
        size === "sm" ? "size-7 text-xs" : "size-11 text-base"
      } ${className}`}
      style={{ borderColor: level.background }}
    >
      {score}
    </span>
  );
}
