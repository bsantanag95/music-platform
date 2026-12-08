"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { applyCorrection, getCorrectionTarget } from "@/lib/api/catalog-corrections";
import { ApiError } from "@/lib/api/errors";
import type { CorrectionTargetResponse, CorrectionValue } from "@/lib/api/schemas/catalog-corrections";
import { CATALOG_CORRECTION_AREA_MAX, CATALOG_CORRECTION_NOTE_MAX, CATALOG_CORRECTION_TITLE_MAX, CATALOG_CORRECTION_URL_MAX } from "@/lib/catalog-corrections";
import { CATALOG_REPORT_RELEASE_TYPES } from "@/lib/catalog-reports";
import { countryOptions, countryName } from "@/lib/personal-info";
import { sourceHost } from "@/lib/source-host";
import { CorrectionDetail } from "./CorrectionDetail";
import { useCorrectionFormat } from "./correction-format";
import { fieldClass, labelClass } from "./ReportDialog";
import { SourceRefresh } from "./SourceRefresh";

// Los datos corregibles de una ficha, cada uno con su formulario (openspec: add-protected-catalog-corrections). Primero
// se recuerda arreglar la fuente y se ofrece actualizar desde ella. Un reporte abierto se cierra al guardar uno de los
// datos que cubre; después deja de acompañar al resto.

export interface HandledReport {
  id: string;
  fieldLabel: string;
  details: string | null;
  sourceUrl: string | null;
  /** Los datos que, corregidos, lo resuelven. */
  fields: string[];
}

type Field = CorrectionTargetResponse["fields"][number];

export function CorrectionEditor({ initial, report: initialReport }: { initial: CorrectionTargetResponse; report: HandledReport | null }) {
  const t = useTranslations("common.curationConsole.editor");
  const [data, setData] = useState(initial);
  const [report, setReport] = useState(initialReport);
  const [saved, setSaved] = useState<"saved" | "savedAndClosed" | null>(null);

  const reload = async () => setData(await getCorrectionTarget(data.target));

  async function onSaved(closedReport: boolean) {
    await reload();
    setSaved(closedReport ? "savedAndClosed" : "saved");
    if (closedReport) setReport(null);
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-3 rounded-lg border border-ink-border p-4">
        <p className="font-body text-sm text-paper">{t("sourceFirst")}</p>
        <SourceRefresh
          target={data.target}
          targetArtist={data.targetArtist}
          releaseGroups={data.releaseGroups}
          reportId={report?.id}
          onRefreshed={reload}
        />
      </section>

      {report && (
        <section aria-label={t("report")} className="flex flex-col gap-1 rounded-lg border border-amber/60 p-4 font-body text-sm">
          <h2 className="font-display text-base text-paper">{t("report")}</h2>
          <p className="text-paper-muted">{report.fieldLabel}</p>
          {report.details && <p className="whitespace-pre-wrap break-words text-paper">{report.details}</p>}
          {report.sourceUrl && (
            <a href={report.sourceUrl} target="_blank" rel="noopener noreferrer nofollow ugc" className="break-all text-amber underline underline-offset-4">
              {sourceHost(report.sourceUrl)}
            </a>
          )}
        </section>
      )}

      {saved && (
        <p role="status" className="font-data text-sm text-amber">
          {t(saved)}
        </p>
      )}

      <ul className="flex flex-col gap-3">
        {data.fields.map((item) => (
          <li key={item.field}>
            <FieldCard
              target={data.target}
              item={item}
              report={report?.fields.includes(item.field) ? report : null}
              onSaved={onSaved}
              onChanged={async () => {
                setSaved(null);
                await reload();
              }}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}

function FieldCard({
  target,
  item,
  report,
  onSaved,
  onChanged,
}: {
  target: CorrectionTargetResponse["target"];
  item: Field;
  report: HandledReport | null;
  onSaved: (closedReport: boolean) => Promise<void>;
  onChanged: () => Promise<void>;
}) {
  const t = useTranslations("common.curationConsole.corrections");
  const format = useCorrectionFormat();
  const needsDecision = item.correction !== null && item.correction.state !== "active";
  const [open, setOpen] = useState(report !== null || needsDecision);
  const label = format.field(target.type, item.field);

  return (
    <details className="rounded-lg border border-ink-border bg-ink-surface p-4" open={open} onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary className="cursor-pointer font-body text-sm text-paper">
        <span className="text-paper-muted">{label}: </span>
        <span className="break-words">{format.value(item.field, item.value)}</span>
        {item.correction && !open && (
          <span className={`ml-2 font-data text-xs ${needsDecision ? "text-amber" : "text-paper-muted"}`}>
            {t(`states.${item.correction.state}`)}
          </span>
        )}
      </summary>
      <div className="mt-3 flex flex-col gap-4">
        {item.correction && <CorrectionDetail correction={item.correction} onChanged={onChanged} />}
        <CorrectionForm
          // Al guardar o quitar, el formulario vuelve a partir de lo guardado.
          key={`${item.correction?.id ?? ""}:${JSON.stringify(item.value)}`}
          target={target}
          item={item}
          label={label}
          report={report}
          onSaved={onSaved}
        />
      </div>
    </details>
  );
}

function CorrectionForm({
  target,
  item,
  label,
  report,
  onSaved,
}: {
  target: CorrectionTargetResponse["target"];
  item: Field;
  label: string;
  report: HandledReport | null;
  onSaved: (closedReport: boolean) => Promise<void>;
}) {
  const t = useTranslations("common.curationConsole.editor");
  const tErrors = useTranslations("errors");
  const [saving, setSaving] = useState(false);
  const [errorCode, setErrorCode] = useState<string | null>(null);

  async function submit(event: React.SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const text = String(data.get("value") ?? "").trim() || null;
    const value: CorrectionValue = item.field === "life_end" ? { date: text, ended: data.get("ended") === "on" } : text;
    const reportId = report && data.get("closeReport") === "on" ? report.id : undefined;
    setSaving(true);
    setErrorCode(null);
    try {
      await applyCorrection(target, item.field, {
        value,
        sourceUrl: String(data.get("sourceUrl") ?? "").trim(),
        note: String(data.get("note") ?? "").trim(),
        reportId,
      });
      await onSaved(reportId !== undefined);
    } catch (error) {
      setErrorCode(error instanceof ApiError ? error.code : "INTERNAL_ERROR");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form aria-label={label} onSubmit={(event) => void submit(event)} className="flex flex-col gap-3 border-t border-ink-border pt-3">
      <ValueInput field={item.field} value={item.value} disabled={saving} />
      <label className={labelClass}>
        {t("source")}
        <input
          className={fieldClass}
          type="url"
          name="sourceUrl"
          required
          maxLength={CATALOG_CORRECTION_URL_MAX}
          defaultValue={report?.sourceUrl ?? ""}
          disabled={saving}
        />
        <span>{t("sourceHelp")}</span>
      </label>
      <label className={labelClass}>
        {t("note")}
        <textarea className={`min-h-16 ${fieldClass}`} name="note" maxLength={CATALOG_CORRECTION_NOTE_MAX} disabled={saving} />
      </label>
      {report && (
        <label className="flex min-h-10 items-center gap-2 font-body text-sm text-paper">
          <input type="checkbox" name="closeReport" defaultChecked disabled={saving} />
          {t("closeReport")}
        </label>
      )}
      {errorCode && (
        <p role="alert" className="font-data text-xs text-danger">
          {tErrors(`${errorCode}.description`)}
        </p>
      )}
      <div>
        <Button type="submit" disabled={saving}>
          {saving ? t("saving") : t("save")}
        </Button>
      </div>
    </form>
  );
}

/** El control de cada dato; lo que admite cada uno lo comprueba el servidor (`src/lib/catalog-corrections.ts`). */
function ValueInput({ field, value, disabled }: { field: string; value: CorrectionValue; disabled: boolean }) {
  const locale = useLocale();
  const t = useTranslations("common.curationConsole.editor");
  const tTypes = useTranslations("catalog.report.release.types");
  const text = typeof value === "string" ? value : "";

  if (field === "life_end") {
    const end = typeof value === "object" && value !== null ? value : { date: null, ended: false };
    return (
      <div className="flex flex-col gap-2">
        <label className={labelClass}>
          {t("endDate")}
          <input className={fieldClass} name="value" defaultValue={end.date ?? ""} maxLength={10} disabled={disabled} />
          <span>{t("hints.partialDate")}</span>
        </label>
        <label className="flex min-h-10 items-center gap-2 font-body text-sm text-paper">
          <input type="checkbox" name="ended" defaultChecked={end.ended} disabled={disabled} />
          {t("ended")}
        </label>
      </div>
    );
  }

  if (field === "country") {
    const options = countryOptions(locale);
    return (
      <label className={labelClass}>
        {t("newValue")}
        <select className={fieldClass} name="value" defaultValue={text} disabled={disabled}>
          <option value="">{t("noCountry")}</option>
          {/* Un código guardado fuera de la lista se conserva a la vista en vez de saltar a "sin país". */}
          {text && !options.some((option) => option.code === text) ? <option value={text}>{countryName(text, locale)}</option> : null}
          {options.map((option) => (
            <option key={option.code} value={option.code}>
              {option.name}
            </option>
          ))}
        </select>
      </label>
    );
  }

  if (field === "type") {
    return (
      <label className={labelClass}>
        {t("newValue")}
        <select className={fieldClass} name="value" defaultValue={text} disabled={disabled}>
          {CATALOG_REPORT_RELEASE_TYPES.map((type) => (
            <option key={type} value={type}>
              {tTypes(type)}
            </option>
          ))}
        </select>
      </label>
    );
  }

  const required = field === "name" || field === "title";
  const hint =
    field === "date" ? t("hints.date") : field === "life_begin" ? t("hints.partialDate") : field === "duration" ? t("hints.duration") : required ? null : t("hints.optional");
  const maxLength = required ? CATALOG_CORRECTION_TITLE_MAX : field === "date" || field === "life_begin" ? 10 : field === "duration" ? 8 : CATALOG_CORRECTION_AREA_MAX;

  return (
    <label className={labelClass}>
      {t("newValue")}
      <input className={fieldClass} name="value" defaultValue={text} required={required} maxLength={maxLength} disabled={disabled} />
      {hint && <span>{hint}</span>}
    </label>
  );
}
