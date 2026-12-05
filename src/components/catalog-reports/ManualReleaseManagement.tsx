"use client";

import { useState, type SyntheticEvent } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Link, useRouter } from "@/i18n/navigation";
import { ApiError } from "@/lib/api/errors";
import {
  deleteManualRelease,
  linkManualRelease,
  previewManualLink,
  setManualReleaseVisibility,
} from "@/lib/api/manual-releases";
import type { LinkPreviewResponse } from "@/lib/api/schemas/manual-releases";
import { albumHref, artistHref } from "@/lib/catalog-links";
import { CATALOG_REPORT_URL_MAX } from "@/lib/catalog-reports";
import { fieldClass, labelClass } from "./ReportDialog";

// Lo que se puede hacer con un disco manual además de editarlo (openspec: add-manual-releases): vincularlo con
// MusicBrainz viendo antes qué pasará, y ocultarlo o borrarlo.

const codeOf = (error: unknown) => (error instanceof ApiError ? error.code : "INTERNAL_ERROR");

interface ReleaseRef {
  releaseGroupId: string;
  title: string;
  artist: { id: string; name: string };
}

export function LinkPanel({ releaseGroupId, title, artist, initialSource }: ReleaseRef & { initialSource: string }) {
  const t = useTranslations("common.curationConsole.link");
  const tErrors = useTranslations("errors");
  const [source, setSource] = useState(initialSource);
  const [preview, setPreview] = useState<LinkPreviewResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [result, setResult] = useState<{ refreshed: boolean } | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);

  async function run(task: () => Promise<void>) {
    setBusy(true);
    setErrorCode(null);
    try {
      await task();
    } catch (error) {
      setErrorCode(codeOf(error));
    } finally {
      setBusy(false);
    }
  }

  function submit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    setPreview(null);
    void run(async () => setPreview(await previewManualLink(releaseGroupId, source.trim())));
  }

  function confirm(mbid: string) {
    setConfirming(false);
    void run(async () => setResult(await linkManualRelease(releaseGroupId, mbid)));
  }

  if (result) {
    return (
      <p role="status" className="font-body text-sm text-paper">
        {result.refreshed ? t("linked") : t("linkedNotRefreshed")}{" "}
        <Link href={albumHref(artist.name, preview?.title ?? title, releaseGroupId)} className="text-amber underline underline-offset-4">
          {t("seeRelease")}
        </Link>
      </p>
    );
  }

  const paired = new Set(preview?.manual.flatMap((item) => (item.pair === null ? [] : [item.pair])) ?? []);

  return (
    <div className="flex flex-col gap-3">
      <form onSubmit={submit} className="flex flex-col gap-2 sm:flex-row sm:items-end">
        <label className={`flex-1 ${labelClass}`}>
          {t("source")}
          <input value={source} onChange={(e) => setSource(e.target.value)} required maxLength={CATALOG_REPORT_URL_MAX} placeholder="https://musicbrainz.org/release-group/…" className={fieldClass} />
        </label>
        <Button type="submit" variant="secondary" disabled={busy}>
          {t("preview")}
        </Button>
      </form>
      {busy && (
        <p role="status" className="font-data text-xs text-paper-muted">
          {t("working")}
        </p>
      )}
      {errorCode && (
        <p role="alert" className="font-data text-sm text-danger">
          {tErrors(`${errorCode}.description`)}
        </p>
      )}
      {preview && (
        <section aria-label={t("previewTitle")} className="flex flex-col gap-3 rounded border border-ink-border bg-ink p-3 font-body text-sm text-paper">
          <p>
            <span className="font-display">{preview.title}</span>
            <span className="text-paper-muted">
              {" "}
              · {preview.artistCredit}
              {preview.year ? ` · ${preview.year}` : ""}
            </span>
          </p>
          {preview.blocked ? (
            <p role="alert" className="text-danger">
              {t("blocked")}
            </p>
          ) : (
            <>
              <ol className="flex list-decimal flex-col gap-1 pl-6">
                {preview.manual.map((item, index) => (
                  <li key={`${index}-${item.title}`}>
                    <span className="break-words">{item.title}</span>
                    <span className="block font-data text-xs text-paper-muted">
                      {item.pair === null
                        ? t("unpaired")
                        : item.conflict
                          ? t("conflict", { title: preview.tracks[item.pair]!.title })
                          : t("paired", { title: preview.tracks[item.pair]!.title })}
                    </span>
                  </li>
                ))}
              </ol>
              {preview.tracks.length > paired.size && (
                <p className="font-data text-xs text-paper-muted">
                  {t("added", {
                    titles: preview.tracks.filter((_, index) => !paired.has(index)).map((item) => item.title).join(", "),
                  })}
                </p>
              )}
              {preview.duplicate && <p className="font-data text-xs text-paper-muted">{t("duplicate", { title: preview.duplicate.title })}</p>}
              <div>
                <Button type="button" disabled={busy} onClick={() => setConfirming(true)}>
                  {t("confirm")}
                </Button>
              </div>
              <ConfirmDialog
                open={confirming}
                title={t("confirmTitle")}
                message={t("confirmMessage", { title: preview.title })}
                confirmLabel={t("confirm")}
                cancelLabel={t("cancel")}
                onConfirm={() => confirm(preview.mbid)}
                onCancel={() => setConfirming(false)}
              />
            </>
          )}
        </section>
      )}
    </div>
  );
}

export function RemovalActions({ releaseGroupId, title, artist, hidden }: ReleaseRef & { hidden: boolean }) {
  const t = useTranslations("common.curationConsole.removal");
  const tErrors = useTranslations("errors");
  const router = useRouter();
  const [isHidden, setHidden] = useState(hidden);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [errorCode, setErrorCode] = useState<string | null>(null);

  async function run(task: () => Promise<void>) {
    setBusy(true);
    setErrorCode(null);
    try {
      await task();
    } catch (error) {
      setErrorCode(codeOf(error));
    } finally {
      setBusy(false);
    }
  }

  const toggle = () =>
    run(async () => {
      await setManualReleaseVisibility(releaseGroupId, !isHidden);
      setHidden(!isHidden);
    });

  const remove = () => {
    setConfirming(false);
    void run(async () => {
      await deleteManualRelease(releaseGroupId);
      router.push(artistHref(artist.name, artist.id));
    });
  };

  return (
    <div className="flex flex-col gap-2">
      <p role="status" className="font-data text-xs text-paper-muted">
        {isHidden ? t("isHidden") : t("isListed")}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="secondary" disabled={busy} onClick={() => void toggle()}>
          {isHidden ? t("show") : t("hide")}
        </Button>
        <Button type="button" variant="ghost" disabled={busy} onClick={() => setConfirming(true)}>
          {t("delete")}
        </Button>
      </div>
      {errorCode && (
        <p role="alert" className="font-data text-sm text-danger">
          {tErrors(`${errorCode}.description`)}
        </p>
      )}
      <ConfirmDialog
        open={confirming}
        title={t("confirmTitle")}
        message={t("confirmMessage", { title })}
        confirmLabel={t("delete")}
        cancelLabel={t("cancel")}
        danger
        onConfirm={remove}
        onCancel={() => setConfirming(false)}
      />
    </div>
  );
}
