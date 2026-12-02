"use client";

import { useTranslations } from "next-intl";
import {
  CATALOG_REPORT_DETAILS_MAX,
  CATALOG_REPORT_NAME_MAX,
  CATALOG_REPORT_RELEASE_TYPES,
  CATALOG_REPORT_URL_MAX,
  CATALOG_REPORT_YEAR_MAX,
  CATALOG_REPORT_YEAR_MIN,
  type CatalogReportReleaseType,
} from "@/lib/catalog-reports";
import { fieldClass, labelClass, ReportDialog, textOf } from "./ReportDialog";

// "Falta un disco" en la discografía de un artista (openspec: add-catalog-data-reports): título, tipo, año opcional y un
// enlace de fuente obligatorio. Solo con sesión (lo decide quien lo usa).

export function MissingReleaseButton({ artistId, artistName }: { artistId: string; artistName: string }) {
  const t = useTranslations("catalog.report");

  return (
    <ReportDialog
      openLabel={t("release.open")}
      title={t("release.title", { name: artistName })}
      request={(data) => {
        const year = textOf(data, "year");
        return {
          kind: "missing_release",
          artistId,
          title: textOf(data, "title"),
          releaseType: textOf(data, "releaseType") as CatalogReportReleaseType,
          year: year ? Number(year) : null,
          sourceUrl: textOf(data, "sourceUrl"),
          details: textOf(data, "details"),
        };
      }}
    >
      <label className={labelClass}>
        {t("release.name")}
        <input name="title" required maxLength={CATALOG_REPORT_NAME_MAX} className={fieldClass} />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className={labelClass}>
          {t("release.type")}
          <select name="releaseType" className={fieldClass} defaultValue="album">
            {CATALOG_REPORT_RELEASE_TYPES.map((value) => (
              <option key={value} value={value}>
                {t(`release.types.${value}`)}
              </option>
            ))}
          </select>
        </label>
        <label className={labelClass}>
          {t("release.year")}
          <input type="number" name="year" min={CATALOG_REPORT_YEAR_MIN} max={CATALOG_REPORT_YEAR_MAX} className={fieldClass} />
        </label>
      </div>
      <label className={labelClass}>
        {t("sourceRequired")}
        <input type="url" name="sourceUrl" required maxLength={CATALOG_REPORT_URL_MAX} placeholder="https://" className={fieldClass} />
      </label>
      <label className={labelClass}>
        {t("detailsOptional")}
        <textarea name="details" maxLength={CATALOG_REPORT_DETAILS_MAX} className={`min-h-20 ${fieldClass}`} />
      </label>
    </ReportDialog>
  );
}
