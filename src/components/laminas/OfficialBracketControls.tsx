"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Link } from "@/i18n/navigation";
import type { BracketDetail } from "@/lib/api/schemas/laminas";

// Estado de un torneo oficial y sus dos acciones: publicar y retirar (openspec: add-official-tournaments). Solo lo ve un admin: un cuadro
// oficial no se abre desde otra cuenta. No se juega desde acá; quien lo juega lo hace con «Arma la tuya» desde la página del torneo.

export function OfficialBracketControls({
  bracket,
  busy,
  disabled,
  onPublish,
  onWithdraw,
}: {
  bracket: BracketDetail;
  busy: boolean;
  /** Mientras se edita la siembra o los participantes, publicar espera. */
  disabled: boolean;
  onPublish: () => Promise<boolean>;
  onWithdraw: () => Promise<boolean>;
}) {
  const t = useTranslations("laminas.bracket.official");
  const tLaminas = useTranslations("laminas");
  const [confirming, setConfirming] = useState(false);
  const published = bracket.audience === "public";

  return (
    <div className="flex flex-col items-start gap-3">
      <p className="font-body text-sm text-paper-muted">{published ? t("published") : t("draft")}</p>
      <div className="flex flex-wrap items-center gap-3">
        {published ? (
          <>
            <button
              type="button"
              disabled={busy || disabled}
              onClick={() => setConfirming(true)}
              className="inline-flex min-h-12 items-center justify-center rounded border border-ink-border px-6 font-display text-base text-paper transition-colors hover:border-amber disabled:opacity-50"
            >
              {t("withdraw")}
            </button>
            <Link href={`/tournaments/${bracket.tournamentId}`} className="font-data text-sm text-amber underline-offset-4 hover:underline">
              {t("viewPage")}
            </Link>
          </>
        ) : (
          <button
            type="button"
            disabled={busy || disabled}
            onClick={() => void onPublish()}
            className="inline-flex min-h-12 items-center justify-center rounded bg-amber px-7 font-display text-base font-medium text-ink transition-colors hover:bg-amber-hover disabled:opacity-50"
          >
            {t("publish")}
          </button>
        )}
      </div>
      <ConfirmDialog
        open={confirming}
        title={t("withdrawTitle")}
        message={t("withdrawMessage")}
        confirmLabel={t("withdraw")}
        cancelLabel={tLaminas("cancel")}
        danger
        onConfirm={() => {
          setConfirming(false);
          void onWithdraw();
        }}
        onCancel={() => setConfirming(false)}
      />
    </div>
  );
}
