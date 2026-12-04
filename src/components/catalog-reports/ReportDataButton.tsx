"use client";

import { useCallback, useState } from "react";
import { useTranslations } from "next-intl";
import { CATALOG_REPORT_DETAILS_MAX, CATALOG_REPORT_FIELDS, CATALOG_REPORT_URL_MAX, type CatalogReportTargetType } from "@/lib/catalog-reports";
import { PhotoSuggestionDialog } from "./PhotoSuggestion";
import { fieldClass, labelClass, ReportDialog, textOf } from "./ReportDialog";

// "Reportar un dato" de una ficha de artista, álbum o canción (openspec: add-catalog-data-reports). Los campos salen de
// la lista cerrada de esa ficha; los géneros no están: se corrigen con sus votos. Solo con sesión (lo decide quien lo usa).

const KINDS = ["wrong_data", "missing_info", "duplicate_or_misattributed"] as const;
type Kind = (typeof KINDS)[number];

export function ReportDataButton({
  type,
  id,
  name,
  suggestAnotherPhoto = false,
}: {
  type: CatalogReportTargetType;
  id: string;
  name: string;
  /** En un artista con foto que admite sugerencias: desde el campo "foto" se llega a sugerir otra. */
  suggestAnotherPhoto?: boolean;
}) {
  const t = useTranslations("catalog.report");
  const [kind, setKind] = useState<Kind>("wrong_data");
  const fields: readonly string[] = CATALOG_REPORT_FIELDS[type];
  const [field, setField] = useState(fields[0]!);
  const [suggesting, setSuggesting] = useState(false);
  const stopSuggesting = useCallback(() => setSuggesting(false), []);

  return (
    <>
    <ReportDialog
      openLabel={t("data.open")}
      title={t("data.title", { name })}
      request={(data) => {
        const details = textOf(data, "details");
        const sourceUrl = textOf(data, "sourceUrl");
        const target = { type, id };
        return kind === "duplicate_or_misattributed"
          ? { kind, target, details, sourceUrl }
          : { kind, target, field: textOf(data, "field"), details, sourceUrl };
      }}
    >
      {(close) => (
        <>
      <fieldset className="flex flex-col gap-1">
        <legend className="mb-1 font-data text-xs text-paper-muted">{t("data.kindLabel")}</legend>
        {KINDS.map((value) => (
          <label key={value} className="flex min-h-8 items-center gap-2 font-body text-sm text-paper">
            <input type="radio" name="kind" value={value} checked={kind === value} onChange={() => setKind(value)} />
            {t(`data.kinds.${value}`)}
          </label>
        ))}
      </fieldset>
      {kind !== "duplicate_or_misattributed" && (
        <label className={labelClass}>
          {t("data.field")}
          <select name="field" className={fieldClass} value={field} onChange={(e) => setField(e.target.value)}>
            {fields.map((value) => (
              <option key={value} value={value}>
                {t(`fields.${type}.${value}`)}
              </option>
            ))}
          </select>
        </label>
      )}
      {suggestAnotherPhoto && kind !== "duplicate_or_misattributed" && field === "photo" && (
        <button
          type="button"
          onClick={() => {
            close();
            setSuggesting(true);
          }}
          className="self-start font-data text-xs text-amber underline underline-offset-4"
        >
          {t("photo.openAnother")}
        </button>
      )}
      <label className={labelClass}>
        {t(`data.details.${kind}`)}
        <textarea name="details" required maxLength={CATALOG_REPORT_DETAILS_MAX} className={`min-h-24 ${fieldClass}`} />
      </label>
      <label className={labelClass}>
        {t("sourceOptional")}
        <input type="url" name="sourceUrl" maxLength={CATALOG_REPORT_URL_MAX} placeholder="https://" className={fieldClass} />
      </label>
        </>
      )}
    </ReportDialog>
    {suggesting && <PhotoSuggestionDialog artistId={id} name={name} onClose={stopSuggesting} />}
    </>
  );
}
