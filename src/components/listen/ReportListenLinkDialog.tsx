"use client";

import { useState, type SyntheticEvent } from "react";
import { useTranslations } from "next-intl";
import { Dialog } from "@/components/ui/Dialog";
import { ApiError } from "@/lib/api/client";
import { reportListenLink } from "@/lib/api/listen-links";

const BUTTON = "inline-flex min-h-11 items-center rounded px-4 font-display text-sm disabled:opacity-50";

/** Reportar el enlace «Escuchar» que puso quien creó el torneo. */
export function ReportListenLinkDialog({ linkId, name, onClose }: { linkId: string; name: string; onClose: () => void }) {
  const t = useTranslations("duels.listen");
  const tErrors = useTranslations("errors");
  const [reason, setReason] = useState("");
  const [state, setState] = useState<"editing" | "sending" | "sent">("editing");
  const [errorCode, setErrorCode] = useState<string | null>(null);
  // Estable: `Dialog` vuelve a mover el foco si cambia su `onClose`.
  const [close] = useState(() => onClose);

  async function submit(event: SyntheticEvent) {
    event.preventDefault();
    setState("sending");
    setErrorCode(null);
    try {
      await reportListenLink(linkId, reason.trim());
      setState("sent");
    } catch (error) {
      setErrorCode(error instanceof ApiError ? error.code : "INTERNAL_ERROR");
      setState("editing");
    }
  }

  return (
    <Dialog open title={t("reportTitle", { name })} onClose={close}>
      {state === "sent" ? (
        <div className="flex flex-col items-start gap-4">
          <p role="status" className="font-body text-sm text-paper">
            {t("reportSent")}
          </p>
          <button type="button" autoFocus onClick={close} className={`${BUTTON} bg-amber text-ink`}>
            {t("close")}
          </button>
        </div>
      ) : (
        <form onSubmit={(event) => void submit(event)} className="flex flex-col gap-4">
          <label className="flex flex-col gap-2 font-body text-sm text-paper-muted">
            {t("reportReason")}
            <textarea
              required
              rows={3}
              maxLength={1000}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              className="rounded border border-ink-border bg-ink px-3 py-2 font-body text-base text-paper outline-none focus:border-amber"
            />
          </label>
          {errorCode ? (
            <p role="alert" className="font-data text-sm text-danger">
              {tErrors(`${errorCode}.description`)}
            </p>
          ) : null}
          <div className="flex gap-2">
            <button type="submit" disabled={state === "sending" || !reason.trim()} className={`${BUTTON} bg-amber text-ink`}>
              {t("reportSubmit")}
            </button>
            <button type="button" onClick={close} className={`${BUTTON} border border-ink-border text-paper`}>
              {t("cancel")}
            </button>
          </div>
        </form>
      )}
    </Dialog>
  );
}
