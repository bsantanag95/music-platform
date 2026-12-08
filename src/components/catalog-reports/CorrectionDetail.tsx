"use client";

import { useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { keepCorrection, removeCorrection } from "@/lib/api/catalog-corrections";
import { ApiError } from "@/lib/api/errors";
import type { Correction } from "@/lib/api/schemas/catalog-corrections";
import { sourceHost } from "@/lib/source-host";
import { useCorrectionFormat } from "./correction-format";

// Una corrección vigente tal como la revisa quien cura (openspec: add-protected-catalog-corrections): lo corregido, lo que
// decía la fuente, lo último visto en ella y su respaldo, con "Mantener" y "Quitar". Nada cambia solo.

export function CorrectionDetail({ correction, onChanged }: { correction: Correction; onChanged: () => Promise<void> }) {
  const t = useTranslations("common.curationConsole.corrections");
  const tErrors = useTranslations("errors");
  const format = useCorrectionFormat();
  const dates = useFormatter();
  const [confirming, setConfirming] = useState(false);
  const [running, setRunning] = useState(false);
  const [errorCode, setErrorCode] = useState<string | null>(null);

  const shown = (value: Correction["value"]) => format.value(correction.field, value);
  // Fecha escrita y no relativa: lo guardado o visto en esta misma pantalla es posterior a la hora con la que se cargó.
  const day = (iso: string) => <time dateTime={iso}>{dates.dateTime(new Date(iso), { dateStyle: "medium", timeStyle: "short" })}</time>;
  const restored = correction.source ? correction.source.value : correction.replacedValue;

  async function run(action: (id: string) => Promise<unknown>) {
    setConfirming(false);
    setRunning(true);
    setErrorCode(null);
    try {
      await action(correction.id);
      await onChanged();
    } catch (error) {
      setErrorCode(error instanceof ApiError ? error.code : "INTERNAL_ERROR");
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <p className={`font-data text-xs ${correction.state === "active" ? "text-paper-muted" : "text-amber"}`}>
        {t(`states.${correction.state}`)}
      </p>
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 font-body text-sm">
        <dt className="text-paper-muted">{t("value")}</dt>
        <dd className="break-words text-paper">{shown(correction.value)}</dd>
        <dt className="text-paper-muted">{t("replaced")}</dt>
        <dd className="break-words text-paper">{shown(correction.replacedValue)}</dd>
        {correction.source && (
          <>
            <dt className="text-paper-muted">{t("seen")}</dt>
            <dd className="break-words text-paper">
              {shown(correction.source.value)}{" "}
              <span className="font-data text-xs text-paper-muted">
                {day(correction.source.seenAt)}
              </span>
            </dd>
          </>
        )}
        <dt className="text-paper-muted">{t("support")}</dt>
        <dd className="min-w-0">
          <a href={correction.sourceUrl} target="_blank" rel="noopener noreferrer nofollow" className="break-all text-amber underline underline-offset-4">
            {sourceHost(correction.sourceUrl)}
          </a>
        </dd>
        {correction.note && (
          <>
            <dt className="text-paper-muted">{t("note")}</dt>
            <dd className="whitespace-pre-wrap break-words text-paper">{correction.note}</dd>
          </>
        )}
      </dl>
      <p className="font-data text-xs text-paper-muted">
        {correction.createdBy ? `@${correction.createdBy} · ` : ""}
        {day(correction.createdAt)}
      </p>
      <div className="flex flex-wrap gap-2">
        {correction.state !== "active" && (
          <Button type="button" variant="secondary" disabled={running} onClick={() => void run(keepCorrection)}>
            {t("keep")}
          </Button>
        )}
        <Button type="button" variant="secondary" disabled={running} onClick={() => setConfirming(true)}>
          {t("remove")}
        </Button>
      </div>
      {running && (
        <p role="status" className="font-data text-xs text-paper-muted">
          {t("working")}
        </p>
      )}
      {errorCode && (
        <p role="alert" className="font-data text-xs text-danger">
          {tErrors(`${errorCode}.description`)}
        </p>
      )}
      <ConfirmDialog
        open={confirming}
        title={t("removeTitle")}
        message={t("removeMessage", { value: shown(restored) })}
        confirmLabel={t("remove")}
        cancelLabel={t("cancel")}
        onConfirm={() => void run(removeCorrection)}
        onCancel={() => setConfirming(false)}
      />
    </div>
  );
}
