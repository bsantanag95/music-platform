"use client";

import { useState, type SyntheticEvent } from "react";
import { useTranslations } from "next-intl";
import { Dialog } from "@/components/ui/Dialog";
import { ApiError } from "@/lib/api/client";
import { reportTierItem } from "@/lib/api/laminas";
import type { TierListItem } from "@/lib/api/schemas/laminas";
import { CoverHoverLabel, HOVER_LABEL_GROUP } from "./CoverHoverLabel";
import { TierTile } from "./TierTile";

// Un elemento propio en la vista pública (openspec: add-tier-list-kinds): no lleva a ninguna página del catálogo, así que tocarlo abre su
// ficha, con la imagen en grande y, para quien inició sesión y no es su dueño, «Reportar» (imagen o texto ajenos, spec tier-list-custom-items).

const BUTTON = "inline-flex min-h-11 items-center rounded px-4 font-display text-sm disabled:opacity-50";

export function TierCustomItemDetail({ item, canReport }: { item: TierListItem; canReport: boolean }) {
  const t = useTranslations("laminas.tier.custom");
  const tErrors = useTranslations("errors");
  const [open, setOpen] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [reason, setReason] = useState("");
  const [state, setState] = useState<"editing" | "sending" | "sent">("editing");
  const [errorCode, setErrorCode] = useState<string | null>(null);

  function close() {
    setOpen(false);
    setReporting(false);
    setReason("");
    setState("editing");
    setErrorCode(null);
  }

  async function submit(event: SyntheticEvent) {
    event.preventDefault();
    setState("sending");
    setErrorCode(null);
    try {
      await reportTierItem(item.target.id, reason.trim());
      setState("sent");
    } catch (error) {
      setErrorCode(error instanceof ApiError ? error.code : "INTERNAL_ERROR");
      setState("editing");
    }
  }

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label={item.target.title} className={`${HOVER_LABEL_GROUP} relative block size-14 rounded sm:size-16`}>
        <TierTile item={item} className="size-14 transition-opacity group-hover/tile:opacity-80 sm:size-16" />
        <CoverHoverLabel title={item.target.title} detail={null} />
      </button>
      <Dialog open={open} title={item.target.title} onClose={close}>
        <div className="flex flex-col items-start gap-4">
          {item.target.coverThumbUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- imagen propia, ya en el tamaño de la tier list
            <img src={item.target.coverThumbUrl} alt="" className="size-40 rounded object-cover" />
          ) : null}
          {item.custom?.imageTitle && item.custom.imageTitle !== item.target.title ? (
            <p className="font-data text-xs text-paper-muted">{t("imageTitleShown", { title: item.custom.imageTitle })}</p>
          ) : null}
          {!canReport ? null : state === "sent" ? (
            <p role="status" className="font-body text-sm text-paper">
              {t("reportSent")}
            </p>
          ) : reporting ? (
            <form onSubmit={(event) => void submit(event)} className="flex w-full flex-col gap-4">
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
              <button type="submit" disabled={state === "sending" || !reason.trim()} className={`${BUTTON} self-start bg-amber text-ink`}>
                {t("reportSubmit")}
              </button>
            </form>
          ) : (
            <button type="button" onClick={() => setReporting(true)} className="font-data text-xs text-paper-muted underline-offset-2 transition-colors hover:text-danger hover:underline">
              {t("report")}
            </button>
          )}
          <button type="button" onClick={close} className={`${BUTTON} border border-ink-border text-paper`}>
            {t("close")}
          </button>
        </div>
      </Dialog>
    </>
  );
}
