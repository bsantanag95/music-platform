"use client";

import { useTranslations } from "next-intl";
import { fittingBracketSize, layoutSizes, type BracketLayout } from "@/lib/brackets/seed";

// Cuántos van y qué cuadro sale (openspec: add-bracket-byes, design D5): lo comparten el formulario de alta y la edición de participantes.

export function useBracketCount(count: number, layout: BracketLayout): { text: string; missing: number } {
  const t = useTranslations("laminas.bracket.create");
  const min = layoutSizes(layout)[0]!;
  const size = fittingBracketSize(count, layout);
  if (!size) return { text: t("missing", { missing: min - count, min }), missing: min - count };
  if (layout === "winner_stays") return { text: t("countDuels", { count: size, duels: size - 1 }), missing: 0 };
  if (layout === "groups") return { text: count > size ? t("countGroups", { count, size, out: count - size }) : t("count", { count, size }), missing: 0 };
  const taken = Math.min(count, size);
  return { text: taken < size ? t("countByes", { count: taken, size, byes: size - taken }) : t("count", { count: taken, size }), missing: 0 };
}
