"use client";

import { useTranslations } from "next-intl";
import { CATALOG_REPORT_DETAILS_MAX } from "@/lib/catalog-reports";
import { WATCH_LINK_URL_MAX } from "@/lib/watch-links";
import { fieldClass, labelClass, ReportDialog, textOf } from "./ReportDialog";

// «Sugerir un enlace» de un video de concierto (openspec: add-concert-videos-phase1, capability `watch-link-suggestions`).
// Solo con sesión (lo decide quien lo usa). El enlace se valida en el servidor y nunca se visita.

export function SuggestWatchLinkButton({ releaseGroupId, name }: { releaseGroupId: string; name: string }) {
  const t = useTranslations("catalog.report.watchLink");
  return (
    <ReportDialog
      openLabel={t("open")}
      title={t("title", { name })}
      intro={<p className="font-body text-sm text-paper-muted">{t("intro")}</p>}
      request={(data) => ({
        kind: "watch_link_suggestion",
        releaseGroupId,
        url: textOf(data, "url"),
        details: textOf(data, "details"),
      })}
    >
      <label className={labelClass}>
        {t("url")}
        <input type="url" name="url" required maxLength={WATCH_LINK_URL_MAX} placeholder="https://" className={fieldClass} />
      </label>
      <label className={labelClass}>
        {t("details")}
        <textarea name="details" maxLength={CATALOG_REPORT_DETAILS_MAX} className={`min-h-16 ${fieldClass}`} />
      </label>
    </ReportDialog>
  );
}
