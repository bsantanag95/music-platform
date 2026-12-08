"use client";

import { useTranslations } from "next-intl";
import { CATALOG_REPORT_DETAILS_MAX, CATALOG_REPORT_NAME_MAX, CATALOG_REPORT_URL_MAX } from "@/lib/catalog-reports";
import { fieldClass, labelClass, ReportDialog, textOf } from "./ReportDialog";

// "¿No encuentras un artista?" en la búsqueda (openspec: add-catalog-data-reports). Primero explica cómo darlo de alta en
// MusicBrainz (de donde sale el catálogo) y deja el reporte debajo. La aplicación no envía nada a MusicBrainz: solo
// enlaza a su formulario. Solo con sesión (lo decide quien lo usa).

export const MUSICBRAINZ_CREATE_ARTIST_URL = "https://musicbrainz.org/artist/create";

export function MissingArtistButton({ initialName }: { initialName: string }) {
  const t = useTranslations("catalog.report");

  return (
    <ReportDialog
      openLabel={t("artist.open")}
      title={t("artist.title")}
      intro={
        <div className="flex flex-col gap-2 rounded border border-ink-border bg-ink p-3 font-body text-sm text-paper-muted">
          <p>{t("artist.guide")}</p>
          <a
            href={MUSICBRAINZ_CREATE_ARTIST_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="text-amber underline underline-offset-4"
          >
            {t("artist.guideLink")}
          </a>
          <p>{t("artist.fallback")}</p>
        </div>
      }
      request={(data) => ({
        kind: "missing_artist",
        name: textOf(data, "name"),
        sourceUrl: textOf(data, "sourceUrl"),
        details: textOf(data, "details"),
      })}
    >
      <label className={labelClass}>
        {t("artist.name")}
        <input name="name" required maxLength={CATALOG_REPORT_NAME_MAX} defaultValue={initialName.slice(0, CATALOG_REPORT_NAME_MAX)} className={fieldClass} />
      </label>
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
