"use client";

import { useLocale, useTranslations } from "next-intl";
import type { CorrectionValue } from "@/lib/api/schemas/catalog-corrections";
import type { CatalogCorrectionTarget } from "@/lib/catalog-corrections";
import type { CatalogReportReleaseType } from "@/lib/catalog-reports";
import { albumHref, artistHref, songHref } from "@/lib/catalog-links";
import { countryName } from "@/lib/personal-info";

// Cómo se leen un dato corregible y su ficha en las pantallas de curación (openspec: add-protected-catalog-corrections).

export function targetHref(
  target: { type: CatalogCorrectionTarget; id: string; name: string },
  targetArtist: { name: string } | null,
): string {
  if (target.type === "artist") return artistHref(target.name, target.id);
  if (target.type === "release_group") return albumHref(targetArtist?.name ?? null, target.name, target.id);
  return songHref(targetArtist?.name ?? null, target.name, target.id);
}

export function useCorrectionFormat() {
  const locale = useLocale();
  const t = useTranslations("catalog.corrections");
  const tTypes = useTranslations("catalog.report.release.types");

  return {
    field: (type: CatalogCorrectionTarget, field: string) => t(`fields.${type}.${field}`),
    value: (field: string, value: CorrectionValue): string => {
      if (typeof value === "object" && value !== null) {
        return value.date ?? (value.ended ? t("endedNoDate") : t("stillActive"));
      }
      if (value === null) return t("noValue");
      if (field === "country") return countryName(value, locale);
      if (field === "type") return tTypes(value as CatalogReportReleaseType);
      return value;
    },
  };
}
