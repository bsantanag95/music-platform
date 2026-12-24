"use client";

import { useCallback, useEffect, useRef, useState, type SyntheticEvent } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { HelpTip } from "@/components/games/HelpTip";
import { Dialog } from "@/components/ui/Dialog";
import { createCatalogReport, previewPhoto } from "@/lib/api/catalog-reports";
import { ApiError } from "@/lib/api/errors";
import type { CommonsPhoto } from "@/lib/api/schemas/catalog-reports";
import { CATALOG_REPORT_DETAILS_MAX, PHOTO_SUGGESTION_LINK_MAX } from "@/lib/catalog-reports";
import { CommonsPhotoFigure } from "./CommonsPhotoFigure";
import { fieldClass, labelClass } from "./ReportDialog";

// "Sugerir una foto" de un artista con un enlace a Wikimedia Commons (openspec: add-artist-photo-suggestions, capability
// `artist-photo-suggestions`). Primero se muestra lo que Commons dice del archivo; recién entonces se confirma y envía.
// Si algo falla, el diálogo conserva lo escrito. Solo con sesión (lo decide quien lo usa).

export const COMMONS_UPLOAD_URL = "https://commons.wikimedia.org/wiki/Special:UploadWizard";
export const commonsSearchUrl = (name: string) =>
  `https://commons.wikimedia.org/w/index.php?${new URLSearchParams({ search: name, title: "Special:MediaSearch", type: "image" })}`;

const codeOf = (error: unknown) => (error instanceof ApiError ? error.code : "INTERNAL_ERROR");
const external = "text-amber underline underline-offset-4";

export function PhotoSuggestionDialog({ artistId, name, onClose }: { artistId: string; name: string; onClose: () => void }) {
  const t = useTranslations("catalog.report.photo");
  const tReport = useTranslations("catalog.report");
  const tErrors = useTranslations("errors");
  const [link, setLink] = useState("");
  const [photo, setPhoto] = useState<CommonsPhoto | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState<"preview" | "send" | null>(null);
  const [sent, setSent] = useState<{ created: boolean } | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const done = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (sent) done.current?.focus();
  }, [sent]);

  async function submit(event: SyntheticEvent) {
    event.preventDefault();
    const fileUrl = link.trim();
    setErrorCode(null);
    setBusy(photo ? "send" : "preview");
    try {
      if (!photo) setPhoto((await previewPhoto({ artistId, fileUrl })).photo);
      else setSent(await createCatalogReport({ kind: "photo_suggestion", artistId, fileUrl, confirmed: true, details: details.trim() }));
    } catch (error) {
      setErrorCode(codeOf(error));
    } finally {
      setBusy(null);
    }
  }

  return (
    <Dialog open onClose={onClose} title={t("title", { name })}>
      {sent ? (
        <div className="flex flex-col gap-4">
          <p ref={done} tabIndex={-1} role="status" className="font-body text-sm text-paper">
            {sent.created ? t("sent") : t("alreadyOpen")}
          </p>
          <div className="flex justify-end">
            <Button type="button" onClick={onClose}>
              {tReport("close")}
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={(event) => void submit(event)} className="flex flex-col gap-4">
          <p className="font-body text-sm text-paper-muted">{t("intro")}</p>
          <p className="flex flex-wrap gap-x-4 gap-y-1 font-data text-xs">
            <a href={commonsSearchUrl(name)} target="_blank" rel="noopener noreferrer" className={external}>
              {t("search")}
            </a>
            <span className="inline-flex items-center gap-2">
              <a href={COMMONS_UPLOAD_URL} target="_blank" rel="noopener noreferrer" className={external}>
                {t("upload")}
              </a>
              {/* La foto propia se sube a Commons, no aquí (catalog-reports.md, fase 3b): los pasos, detrás del «?». */}
              <HelpTip field={t("upload")}>{t("uploadSteps")}</HelpTip>
            </span>
          </p>
          <label className={labelClass}>
            {t("link")}
            <input
              type="url"
              value={link}
              required
              maxLength={PHOTO_SUGGESTION_LINK_MAX}
              placeholder="https://commons.wikimedia.org/wiki/File:…"
              className={fieldClass}
              disabled={busy !== null}
              onChange={(event) => {
                setLink(event.target.value);
                // Otro enlace es otra foto: hay que volver a verla y confirmarla.
                setPhoto(null);
                setConfirmed(false);
                setErrorCode(null);
              }}
            />
          </label>
          {photo && (
            <>
              <CommonsPhotoFigure photo={photo} alt={t("previewAlt", { name })} />
              <label className="flex items-start gap-2 font-body text-sm text-paper">
                <input type="checkbox" className="mt-1" checked={confirmed} disabled={busy !== null} onChange={(e) => setConfirmed(e.target.checked)} />
                {t("confirm", { name })}
              </label>
              <label className={labelClass}>
                {tReport("detailsOptional")}
                <textarea value={details} maxLength={CATALOG_REPORT_DETAILS_MAX} className={`min-h-16 ${fieldClass}`} disabled={busy !== null} onChange={(e) => setDetails(e.target.value)} />
              </label>
            </>
          )}
          {busy === "preview" && (
            <p role="status" className="font-data text-xs text-paper-muted">
              {t("previewing")}
            </p>
          )}
          {errorCode && (
            <p role="alert" className="font-data text-xs text-danger">
              {errorCode === "EMAIL_NOT_VERIFIED" ? tReport("verifyEmail") : tErrors(`${errorCode}.description`)}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={onClose} disabled={busy !== null}>
              {tReport("cancel")}
            </Button>
            <Button type="submit" disabled={busy !== null || (photo !== null && !confirmed)}>
              {!photo ? t("preview") : busy === "send" ? tReport("sending") : t("submit")}
            </Button>
          </div>
        </form>
      )}
    </Dialog>
  );
}

export function SuggestPhotoButton({ artistId, artistName }: { artistId: string; artistName: string }) {
  const t = useTranslations("catalog.report.photo");
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex min-h-10 items-center font-data text-xs text-paper-muted underline underline-offset-4 hover:text-amber"
      >
        {t("open")}
      </button>
      {open && <PhotoSuggestionDialog artistId={artistId} name={artistName} onClose={close} />}
    </>
  );
}
