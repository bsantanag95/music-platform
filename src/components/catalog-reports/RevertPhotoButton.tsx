"use client";

import { useCallback, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Dialog } from "@/components/ui/Dialog";
import { useRouter } from "@/i18n/navigation";
import { revertArtistPhoto } from "@/lib/api/catalog-reports";
import { ApiError } from "@/lib/api/errors";

// "Volver a la foto automática" en un artista con foto elegida (openspec: add-artist-photo-suggestions). Solo para quien
// cura el catálogo (lo decide quien lo usa; la API lo vuelve a exigir).

export function RevertPhotoButton({ artistId, artistName }: { artistId: string; artistName: string }) {
  const t = useTranslations("catalog.report.photo");
  const tReport = useTranslations("catalog.report");
  const tErrors = useTranslations("errors");
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [running, setRunning] = useState(false);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const clearError = useCallback(() => setErrorCode(null), []);

  async function revert() {
    setConfirming(false);
    setRunning(true);
    setErrorCode(null);
    try {
      await revertArtistPhoto(artistId);
      router.refresh();
    } catch (error) {
      setErrorCode(error instanceof ApiError ? error.code : "INTERNAL_ERROR");
    } finally {
      setRunning(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setConfirming(true)}
        disabled={running}
        className="inline-flex min-h-10 items-center font-data text-xs text-paper-muted underline underline-offset-4 hover:text-amber disabled:opacity-60"
      >
        {running ? t("reverting") : t("revert")}
      </button>
      {/* En un diálogo: el botón vive en un menú que ya está cerrado cuando llega el error. */}
      <Dialog open={errorCode !== null} onClose={clearError} title={t("revert")}>
        <p role="alert" className="font-body text-sm text-danger">
          {errorCode ? tErrors(`${errorCode}.description`) : null}
        </p>
        <div className="flex justify-end">
          <Button type="button" onClick={clearError}>
            {tReport("close")}
          </Button>
        </div>
      </Dialog>
      <ConfirmDialog
        open={confirming}
        title={t("revert")}
        message={t("revertMessage", { name: artistName })}
        confirmLabel={t("revert")}
        cancelLabel={tReport("cancel")}
        onConfirm={() => void revert()}
        onCancel={() => setConfirming(false)}
      />
    </>
  );
}
