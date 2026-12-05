"use client";

import { useEffect, useRef, useState, type SyntheticEvent } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { Link } from "@/i18n/navigation";
import { updateCurationReport } from "@/lib/api/catalog-reports";
import { ApiError } from "@/lib/api/errors";
import { createManualRelease, updateManualRelease } from "@/lib/api/manual-releases";
import { albumHref } from "@/lib/catalog-links";
import {
  CATALOG_REPORT_RELEASE_TYPES,
  CATALOG_REPORT_URL_MAX,
  type CatalogReportReleaseType,
} from "@/lib/catalog-reports";
import {
  formatTrackDuration,
  formatTrackList,
  isValidReleaseDate,
  MANUAL_RELEASE_TITLE_MAX,
  MANUAL_TRACKS_MAX,
  parseTrackList,
  type ManualTrack,
} from "@/lib/manual-releases";
import { fieldClass, labelClass } from "./ReportDialog";

// Alta y edición de un disco cargado a mano (openspec: add-manual-releases, capability `manual-releases`). La lista se
// escribe o se pega, una canción por línea, y se ve cómo se leyó antes de guardar.

export interface ManualReleaseDraft {
  title: string;
  releaseType: CatalogReportReleaseType;
  date: string;
  sourceUrl: string;
  tracks: ManualTrack[];
}

export type ManualReleaseFormProps = {
  artist: { id: string; name: string };
  initial: ManualReleaseDraft;
} & (
  | { mode: "create"; reportId: string | null }
  | { mode: "edit"; releaseGroupId: string }
);

type Saved = { id: string; title: string };

const codeOf = (error: unknown) => (error instanceof ApiError ? error.code : "INTERNAL_ERROR");

export function ManualReleaseForm(props: ManualReleaseFormProps) {
  const { artist, initial } = props;
  const t = useTranslations("common.curationConsole.manual");
  const tTypes = useTranslations("catalog.report.release.types");
  const tErrors = useTranslations("errors");
  const [title, setTitle] = useState(initial.title);
  const [releaseType, setReleaseType] = useState(initial.releaseType);
  const [date, setDate] = useState(initial.date);
  const [sourceUrl, setSourceUrl] = useState(initial.sourceUrl);
  const [list, setList] = useState(() => formatTrackList(initial.tracks));
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState<Saved | null>(null);
  const [duplicate, setDuplicate] = useState<Saved | null>(null);
  const [error, setError] = useState<string | null>(null);

  const tracks = parseTrackList(list);
  const dateValid = date.trim() === "" || isValidReleaseDate(date.trim());

  async function save(confirmDuplicate: boolean) {
    if (tracks.length === 0) return setError(t("needsTracks"));
    if (tracks.length > MANUAL_TRACKS_MAX) return setError(t("tooManyTracks", { max: MANUAL_TRACKS_MAX }));
    if (!dateValid) return setError(t("badDate"));
    setSaving(true);
    setError(null);
    setDuplicate(null);
    const fields = { title: title.trim(), releaseType, date: date.trim() || null, sourceUrl: sourceUrl.trim(), tracks };
    try {
      if (props.mode === "edit") {
        await updateManualRelease(props.releaseGroupId, fields);
        setSaved({ id: props.releaseGroupId, title: fields.title });
      } else {
        const result = await createManualRelease({
          ...fields,
          artistId: artist.id,
          reportId: props.reportId ?? undefined,
          confirmDuplicate,
        });
        if (result.created) setSaved({ id: result.id, title: fields.title });
        else setDuplicate(result.duplicate);
      }
    } catch (caught) {
      setError(tErrors(`${codeOf(caught)}.description`));
    } finally {
      setSaving(false);
    }
  }

  function submit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    void save(false);
  }

  if (saved && props.mode === "create") {
    return <Created artist={artist} saved={saved} reportId={props.reportId} />;
  }

  return (
    <form onSubmit={submit} className="flex w-full flex-col gap-4">
      <fieldset disabled={saving} className="flex flex-col gap-4">
        <label className={labelClass}>
          {t("title")}
          <input value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={MANUAL_RELEASE_TITLE_MAX} className={fieldClass} />
        </label>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className={labelClass}>
            {t("type")}
            <select value={releaseType} onChange={(e) => setReleaseType(e.target.value as CatalogReportReleaseType)} className={fieldClass}>
              {CATALOG_REPORT_RELEASE_TYPES.map((value) => (
                <option key={value} value={value}>
                  {tTypes(value)}
                </option>
              ))}
            </select>
          </label>
          <label className={labelClass}>
            {t("date")}
            <input value={date} onChange={(e) => setDate(e.target.value)} placeholder="2021 · 2021-05-04" aria-invalid={!dateValid} className={fieldClass} />
          </label>
        </div>
        <label className={labelClass}>
          {t("source")}
          <input type="url" value={sourceUrl} onChange={(e) => setSourceUrl(e.target.value)} required maxLength={CATALOG_REPORT_URL_MAX} placeholder="https://" className={fieldClass} />
        </label>
        <label className={labelClass}>
          {t("tracks")}
          <textarea value={list} onChange={(e) => setList(e.target.value)} placeholder={t("tracksPlaceholder")} className={`min-h-40 ${fieldClass}`} />
        </label>
        <p className="font-data text-xs text-paper-muted">{t("tracksHelp")}</p>
        {tracks.length > 0 && (
          <div className="flex flex-col gap-1">
            <p className="font-data text-xs text-paper-muted">{t("trackCount", { count: tracks.length })}</p>
            <ol aria-label={t("trackPreview")} className="flex list-decimal flex-col gap-0.5 pl-6 font-body text-sm text-paper">
              {tracks.map((item, index) => (
                <li key={`${index}-${item.title}`}>
                  <span className="break-words">{item.title}</span>
                  <span className="ml-2 font-data text-xs text-paper-muted">{formatTrackDuration(item.durationSec)}</span>
                </li>
              ))}
            </ol>
          </div>
        )}
      </fieldset>

      {duplicate && (
        <div role="alert" className="flex flex-col gap-2 rounded border border-amber p-3 font-body text-sm text-paper">
          <p>{t("duplicate", { title: duplicate.title })}</p>
          <Link href={albumHref(artist.name, duplicate.title, duplicate.id)} className="text-amber underline underline-offset-4">
            {t("seeExisting")}
          </Link>
          <div>
            <Button type="button" variant="secondary" disabled={saving} onClick={() => void save(true)}>
              {t("createAnyway")}
            </Button>
          </div>
        </div>
      )}
      {error && (
        <p role="alert" className="font-data text-sm text-danger">
          {error}
        </p>
      )}
      {saved && (
        <p role="status" className="font-body text-sm text-paper">
          {t("saved")}{" "}
          <Link href={albumHref(artist.name, saved.title, saved.id)} className="text-amber underline underline-offset-4">
            {t("seeRelease")}
          </Link>
        </p>
      )}
      <div className="flex justify-end">
        <Button type="submit" disabled={saving}>
          {saving ? t("saving") : props.mode === "create" ? t("create") : t("save")}
        </Button>
      </div>
    </form>
  );
}

/** Tras el alta: el enlace al disco y, si se cargó desde un reporte, cerrarlo como agregado a mano. */
function Created({ artist, saved, reportId }: { artist: { id: string; name: string }; saved: Saved; reportId: string | null }) {
  const t = useTranslations("common.curationConsole.manual");
  const tErrors = useTranslations("errors");
  const [state, setState] = useState<"idle" | "closing" | "closed">("idle");
  const [errorCode, setErrorCode] = useState<string | null>(null);
  // El formulario largo desaparece: sin llevar el foco aquí, la pantalla queda al pie y la confirmación no se ve.
  const message = useRef<HTMLParagraphElement>(null);
  useEffect(() => message.current?.focus(), []);

  async function close(report: string) {
    setState("closing");
    setErrorCode(null);
    try {
      await updateCurationReport(report, { status: "resolved", code: "added_manually", resultReleaseGroupId: saved.id });
      setState("closed");
    } catch (error) {
      setErrorCode(codeOf(error));
      setState("idle");
    }
  }

  return (
    <div className="flex w-full flex-col gap-4">
      <p ref={message} tabIndex={-1} role="status" className="scroll-mt-24 font-body text-sm text-paper outline-none">
        {t("created", { title: saved.title })}
      </p>
      <Link href={albumHref(artist.name, saved.title, saved.id)} className="font-body text-sm text-amber underline underline-offset-4">
        {t("seeRelease")}
      </Link>
      {reportId &&
        (state === "closed" ? (
          <p role="status" className="font-data text-xs text-paper-muted">
            {t("reportClosed")}
          </p>
        ) : (
          <div>
            <Button type="button" disabled={state === "closing"} onClick={() => void close(reportId)}>
              {t("closeReport")}
            </Button>
          </div>
        ))}
      {errorCode && (
        <p role="alert" className="font-data text-xs text-danger">
          {tErrors(`${errorCode}.description`)}
        </p>
      )}
      <Link href="/curation" className="font-data text-xs text-paper-muted underline underline-offset-4">
        {t("backToQueue")}
      </Link>
    </div>
  );
}
