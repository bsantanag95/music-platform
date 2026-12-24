"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Link, useRouter } from "@/i18n/navigation";
import { ApiError } from "@/lib/api/errors";
import { deleteOfficialBracket } from "@/lib/api/laminas";
import type { BracketDetail } from "@/lib/api/schemas/laminas";

// Estado de un torneo oficial y sus acciones: publicar, retirar (openspec: add-official-tournaments) y, sin publicar, borrar (add-official-tournament-delete). Solo lo ve un admin: un cuadro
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
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleteError, setDeleteError] = useState<"played" | "failed" | null>(null);
  const published = bracket.audience === "public";

  return (
    <div className="flex flex-col items-start gap-3">
      <p className="font-body text-sm text-paper-muted">{published ? t("published") : bracket.withdrawn ? t("withdrawn") : t("draft")}</p>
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
          <>
            <button
              type="button"
              disabled={busy || disabled}
              onClick={() => void onPublish()}
              className="inline-flex min-h-12 items-center justify-center rounded bg-amber px-7 font-display text-base font-medium text-ink transition-colors hover:bg-amber-hover disabled:opacity-50"
            >
              {t("publish")}
            </button>
            <button
              type="button"
              disabled={busy || disabled}
              onClick={() => {
                setDeleteError(null);
                setConfirmingDelete(true);
              }}
              className="inline-flex min-h-12 items-center justify-center rounded border border-ink-border px-6 font-display text-base text-paper-muted transition-colors hover:border-red-400 hover:text-red-300 disabled:opacity-50"
            >
              {t("delete")}
            </button>
          </>
        )}
      </div>
      {!published ? <p className="max-w-prose font-body text-xs text-paper-muted">{t("deleteHint")}</p> : null}
      {deleteError ? (
        <p role="alert" className="max-w-prose font-body text-sm text-red-300">
          {t(deleteError === "played" ? "deletePlayed" : "deleteFailed")}
        </p>
      ) : null}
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
      <ConfirmDialog
        open={confirmingDelete}
        title={t("deleteTitle")}
        message={t("deleteMessage")}
        confirmLabel={t("delete")}
        cancelLabel={tLaminas("cancel")}
        danger
        onConfirm={() => {
          setConfirmingDelete(false);
          deleteOfficialBracket(bracket.id).then(
            () => router.push("/admin"),
            (error: unknown) => setDeleteError(error instanceof ApiError && error.code === "OFFICIAL_TOURNAMENT_PLAYED" ? "played" : "failed"),
          );
        }}
        onCancel={() => setConfirmingDelete(false)}
      />
    </div>
  );
}
