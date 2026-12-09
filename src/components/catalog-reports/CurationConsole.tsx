"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { RelativeDate } from "@/components/feed/feed-row-parts";
import { Button } from "@/components/ui/Button";
import { Link } from "@/i18n/navigation";
import { listCurationReports, publishPhotoSuggestion, publishWatchLinkSuggestion, updateCurationReport } from "@/lib/api/catalog-reports";
import { ApiError } from "@/lib/api/errors";
import type { CurationReport, CurationReportsResponse, UpdateCurationReportRequest } from "@/lib/api/schemas/catalog-reports";
import {
  CATALOG_REPORT_KINDS,
  CATALOG_REPORT_NOTE_MAX,
  CATALOG_REPORT_STATUSES,
  type CatalogReportKind,
  type CatalogReportStatus,
} from "@/lib/catalog-reports";
import { albumHref, artistHref, songHref } from "@/lib/catalog-links";
import { WATCH_OFFER_KINDS, type WatchOfferKind } from "@/lib/watch-links";
import { CommonsPhotoFigure } from "./CommonsPhotoFigure";
import { fieldClass, labelClass } from "./ReportDialog";
import { SourceRefresh } from "./SourceRefresh";

// Cola de curación (openspec: add-catalog-data-reports, capability `catalog-report-review`). Cada reporte se atiende en
// su tarjeta: mirar la fuente, actualizar desde MusicBrainz y cerrar son acciones separadas. El texto de la persona se
// muestra como texto plano y el enlace de fuente con su dominio a la vista.

const DECISIONS = [
  "resolved:corrected",
  "resolved:already_available",
  "resolved:added_manually",
  "rejected:no_evidence",
  "rejected:not_an_error",
  "rejected:not_supported",
  "rejected:not_an_official_source",
  "on_hold",
  "pending",
  "duplicate",
] as const;
type Decision = (typeof DECISIONS)[number];

/** Qué cierres ofrece un reporte: una sugerencia de foto se publica con su botón y no se "corrige desde la fuente". */
function decisionsOf(report: CurationReport): Decision[] {
  return DECISIONS.filter(
    (value) =>
      value !== report.status &&
      (value !== "resolved:added_manually" || report.manualReleases.length > 0) &&
      (value !== "resolved:corrected" || (report.kind !== "photo_suggestion" && report.kind !== "watch_link_suggestion")) &&
      (value !== "rejected:not_an_official_source" || report.kind === "watch_link_suggestion"),
  );
}

type Query = { status: CatalogReportStatus; kind?: CatalogReportKind; page: number };

const isOpen = (status: CatalogReportStatus) => status === "pending" || status === "on_hold";
const codeOf = (error: unknown) => (error instanceof ApiError ? error.code : "INTERNAL_ERROR");

function hostOf(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
}

export function CurationConsole({ initial }: { initial: CurationReportsResponse }) {
  const t = useTranslations("common.curationConsole");
  const tErrors = useTranslations("errors");
  const [data, setData] = useState(initial);
  const [loading, setLoading] = useState(false);
  const [errorCode, setErrorCode] = useState<string | null>(null);

  async function load(next: Query) {
    setLoading(true);
    setErrorCode(null);
    try {
      setData(await listCurationReports(next));
    } catch (error) {
      setErrorCode(codeOf(error));
    } finally {
      setLoading(false);
    }
  }

  const current: Query = { status: data.status, kind: data.kind ?? undefined, page: data.page };
  const pages = Math.max(1, Math.ceil(data.total / data.pageSize));

  return (
    <div className="flex w-full max-w-4xl flex-col gap-5">
      <p className="font-data text-sm text-paper-muted">{t("pendingTotal", { count: data.pendingTotal })}</p>
      <div className="flex flex-wrap gap-3">
        <label className={labelClass}>
          {t("status")}
          <select
            className={fieldClass}
            value={data.status}
            disabled={loading}
            onChange={(e) => void load({ ...current, status: e.target.value as CatalogReportStatus, page: 1 })}
          >
            {CATALOG_REPORT_STATUSES.map((value) => (
              <option key={value} value={value}>
                {t(`statuses.${value}`)}
              </option>
            ))}
          </select>
        </label>
        <label className={labelClass}>
          {t("kind")}
          <select
            className={fieldClass}
            value={data.kind ?? ""}
            disabled={loading}
            onChange={(e) => void load({ ...current, kind: (e.target.value || undefined) as CatalogReportKind | undefined, page: 1 })}
          >
            <option value="">{t("allKinds")}</option>
            {CATALOG_REPORT_KINDS.map((value) => (
              <option key={value} value={value}>
                {t(`kinds.${value}`)}
              </option>
            ))}
          </select>
        </label>
      </div>

      {errorCode && (
        <p role="alert" className="font-data text-sm text-danger">
          {tErrors(`${errorCode}.description`)}
        </p>
      )}

      {data.reports.length === 0 ? (
        <p className="font-body text-sm text-paper-muted">{t("empty")}</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {data.reports.map((report) => (
            <li key={report.id}>
              <ReportCard report={report} onChanged={() => load(current)} />
            </li>
          ))}
        </ul>
      )}

      {pages > 1 && (
        <div className="flex items-center justify-between gap-3">
          <Button type="button" variant="secondary" disabled={loading || data.page <= 1} onClick={() => void load({ ...current, page: data.page - 1 })}>
            {t("previous")}
          </Button>
          <span className="font-data text-xs text-paper-muted">{t("page", { page: data.page, pages })}</span>
          <Button type="button" variant="secondary" disabled={loading || data.page >= pages} onClick={() => void load({ ...current, page: data.page + 1 })}>
            {t("next")}
          </Button>
        </div>
      )}
    </div>
  );
}

function TargetLink({ report }: { report: CurationReport }) {
  const { target, targetArtist } = report;
  if (!target) return null;
  const href =
    target.type === "artist"
      ? artistHref(target.name, target.id)
      : target.type === "release_group"
        ? albumHref(targetArtist?.name ?? null, target.name, target.id)
        : songHref(targetArtist?.name ?? null, target.name, target.id);
  return (
    <p className="font-body text-sm text-paper">
      <Link href={href} className="text-amber underline underline-offset-4">
        {target.name}
      </Link>
      {targetArtist ? <span className="text-paper-muted"> · {targetArtist.name}</span> : null}
    </p>
  );
}

function ReportCard({ report, onChanged }: { report: CurationReport; onChanged: () => Promise<void> }) {
  const t = useTranslations("common.curationConsole");
  const tReport = useTranslations("catalog.report");
  const titleName = report.proposedName ?? report.target?.name ?? "";

  return (
    <article aria-label={`${t(`kinds.${report.kind}`)}: ${titleName}`} className="flex flex-col gap-3 rounded-lg border border-ink-border bg-ink-surface p-4">
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-base text-paper">{t(`kinds.${report.kind}`)}</h2>
        <span className="flex items-center gap-2 font-data text-xs text-paper-muted">
          <Link href={`/users/${encodeURIComponent(report.reporter.username)}`} className="hover:text-amber">
            @{report.reporter.username}
          </Link>
          <RelativeDate iso={report.createdAt} />
        </span>
      </header>

      <TargetLink report={report} />

      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 font-body text-sm">
        {report.field && report.target && (
          <>
            <dt className="text-paper-muted">{t("field")}</dt>
            <dd className="text-paper">{tReport(`fields.${report.target.type}.${report.field}`)}</dd>
          </>
        )}
        {report.proposedName && (
          <>
            <dt className="text-paper-muted">{t("proposed")}</dt>
            <dd className="break-words text-paper">
              {report.proposedName}
              {report.proposedReleaseType ? ` · ${tReport(`release.types.${report.proposedReleaseType}`)}` : ""}
              {report.proposedYear ? ` · ${report.proposedYear}` : ""}
            </dd>
          </>
        )}
        {report.details && (
          <>
            <dt className="text-paper-muted">{t("details")}</dt>
            <dd className="whitespace-pre-wrap break-words text-paper">{report.details}</dd>
          </>
        )}
        {report.sourceUrl && (
          <>
            <dt className="text-paper-muted">{t("source")}</dt>
            <dd className="min-w-0">
              <a href={report.sourceUrl} target="_blank" rel="noopener noreferrer nofollow ugc" className="break-all text-amber underline underline-offset-4">
                {report.sourceUrl}
              </a>
              <span className="block font-data text-xs text-paper-muted">{hostOf(report.sourceUrl)}</span>
            </dd>
          </>
        )}
        {report.curatorNote && (
          <>
            <dt className="text-paper-muted">{t("note")}</dt>
            <dd className="whitespace-pre-wrap break-words text-paper">{report.curatorNote}</dd>
          </>
        )}
      </dl>

      {report.otherOpen > 0 && <p className="font-data text-xs text-paper-muted">{t("otherOpen", { count: report.otherOpen })}</p>}

      {isOpen(report.status) && report.kind === "missing_release" && report.target ? (
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href={`/curation/releases/new?artist=${report.target.id}&report=${report.id}`}
            className="inline-flex min-h-10 items-center rounded border border-ink-border px-3 font-display text-sm text-paper hover:border-amber"
          >
            {t("addManually")}
          </Link>
          {report.manualReleases.map((item) => (
            <Link key={item.id} href={`/curation/releases/${item.id}`} className="font-data text-xs text-paper-muted underline underline-offset-4 hover:text-amber">
              {t("editManual", { title: item.name })}
            </Link>
          ))}
        </div>
      ) : null}

      {report.kind === "watch_link_suggestion" ? <WatchLinkReview report={report} onChanged={onChanged} /> : null}

      {report.kind === "photo_suggestion" && report.target ? <PhotoReview report={report} name={report.target.name} onChanged={onChanged} /> : null}

      {isOpen(report.status) ? (
        <>
          {report.correctable && report.target ? <CorrectHere report={report} target={report.target} /> : null}
          {report.kind !== "photo_suggestion" && report.kind !== "watch_link_suggestion" && <RefreshActions report={report} />}
          <CloseForm report={report} onChanged={onChanged} />
        </>
      ) : (
        <p className="font-data text-xs text-paper-muted">
          {t(`statuses.${report.status}`)}
          {report.resolutionCode ? ` · ${t(`decisions.${report.status}:${report.resolutionCode}`)}` : ""}
        </p>
      )}
    </article>
  );
}

/** El enlace sugerido, su proveedor y su publicación (openspec: add-concert-videos-phase1). */
function WatchLinkReview({ report, onChanged }: { report: CurationReport; onChanged: () => Promise<void> }) {
  const t = useTranslations("common.curationConsole.watchLink");
  const tKinds = useTranslations("catalog.album.watch");
  const tErrors = useTranslations("errors");
  const [offerKind, setOfferKind] = useState<WatchOfferKind | "">("");
  const [publishing, setPublishing] = useState(false);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const proposed = report.proposedLink;

  async function publish() {
    setPublishing(true);
    setErrorCode(null);
    try {
      await publishWatchLinkSuggestion(report.id, offerKind ? { offerKind } : {});
      await onChanged();
    } catch (error) {
      setErrorCode(codeOf(error));
    } finally {
      setPublishing(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <p className="font-data text-xs text-paper-muted">
        {t("provider")}:{" "}
        <span className={proposed ? "text-paper" : "text-danger"}>
          {proposed ? tKinds(`providers.${proposed.provider as "youtube"}`) : t("notRecognized")}
        </span>
      </p>
      {report.sourceUrl ? (
        <a href={report.sourceUrl} target="_blank" rel="noopener noreferrer nofollow" className="break-all font-data text-xs text-amber underline underline-offset-4">
          {t("open")} · {hostOf(report.sourceUrl)}
        </a>
      ) : null}
      {isOpen(report.status) && proposed ? (
        <div className="flex flex-wrap items-end gap-3">
          <label className={labelClass}>
            {t("offerKind")}
            <select className={fieldClass} value={offerKind} onChange={(e) => setOfferKind(e.target.value as WatchOfferKind | "")} disabled={publishing}>
              <option value="">{tKinds(`offerKinds.${proposed.offerKind}`)}</option>
              {WATCH_OFFER_KINDS.filter((kind) => kind !== proposed.offerKind).map((kind) => (
                <option key={kind} value={kind}>
                  {tKinds(`offerKinds.${kind}`)}
                </option>
              ))}
            </select>
          </label>
          <Button type="button" disabled={publishing} onClick={() => void publish()}>
            {publishing ? t("publishing") : t("publish")}
          </Button>
        </div>
      ) : null}
      {errorCode && (
        <p role="alert" className="font-data text-xs text-danger">
          {tErrors(`${errorCode}.description`)}
        </p>
      )}
    </div>
  );
}

/** La foto propuesta junto a la que el artista muestra hoy, y su publicación (openspec: add-artist-photo-suggestions). */
function PhotoReview({ report, name, onChanged }: { report: CurationReport; name: string; onChanged: () => Promise<void> }) {
  const t = useTranslations("common.curationConsole.photo");
  const tErrors = useTranslations("errors");
  const [publishing, setPublishing] = useState(false);
  const [errorCode, setErrorCode] = useState<string | null>(null);

  async function publish() {
    setPublishing(true);
    setErrorCode(null);
    try {
      await publishPhotoSuggestion(report.id);
      await onChanged();
    } catch (error) {
      setErrorCode(codeOf(error));
    } finally {
      setPublishing(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-2">
        {report.proposedPhoto ? (
          <CommonsPhotoFigure photo={report.proposedPhoto} alt={t("proposedAlt", { name })} label={t("proposed")} />
        ) : (
          <p className="font-body text-sm text-danger">{t("unreadable")}</p>
        )}
        {report.currentPhoto ? (
          <CommonsPhotoFigure photo={report.currentPhoto} alt={t("currentAlt", { name })} label={t("current")} />
        ) : (
          <p className="font-data text-xs text-paper-muted">{t("none")}</p>
        )}
      </div>
      {isOpen(report.status) && (
        <div>
          <Button type="button" disabled={publishing} onClick={() => void publish()}>
            {publishing ? t("publishing") : t("publish")}
          </Button>
        </div>
      )}
      {errorCode && (
        <p role="alert" className="font-data text-xs text-danger">
          {tErrors(`${errorCode}.description`)}
        </p>
      )}
    </div>
  );
}

/** Corregir el dato en la aplicación, con este reporte asociado (openspec: add-protected-catalog-corrections). */
function CorrectHere({ report, target }: { report: CurationReport; target: NonNullable<CurationReport["target"]> }) {
  const t = useTranslations("common.curationConsole");
  return (
    <div>
      <Link
        href={`/curation/corrections/${target.type}/${target.id}?report=${report.id}`}
        className="inline-flex min-h-10 items-center rounded border border-ink-border px-3 font-display text-sm text-paper hover:border-amber"
      >
        {t("correctHere")}
      </Link>
    </div>
  );
}

function RefreshActions({ report }: { report: CurationReport }) {
  const t = useTranslations("common.curationConsole");

  if (report.kind === "missing_artist") {
    return (
      <p className="font-body text-sm">
        <Link href={`/search?type=artist&q=${encodeURIComponent(report.proposedName ?? "")}`} className="text-amber underline underline-offset-4">
          {t("searchArtist")}
        </Link>
      </p>
    );
  }

  return (
    <div className="border-t border-ink-border pt-3">
      <SourceRefresh target={report.target} targetArtist={report.targetArtist} releaseGroups={report.releaseGroups} reportId={report.id} />
    </div>
  );
}

function requestOf(decision: Decision, note: string, duplicateOfId: string, resultId: string): UpdateCurationReportRequest {
  if (decision === "resolved:added_manually") return { status: "resolved", code: "added_manually", note, resultReleaseGroupId: resultId };
  if (decision === "pending" || decision === "on_hold") return { status: decision, note };
  if (decision === "duplicate") return { status: "duplicate", duplicateOfId, note };
  const [status, code] = decision.split(":") as ["resolved" | "rejected", string];
  return { status, code, note } as UpdateCurationReportRequest;
}

function CloseForm({ report, onChanged }: { report: CurationReport; onChanged: () => Promise<void> }) {
  const t = useTranslations("common.curationConsole");
  const tErrors = useTranslations("errors");
  const options = decisionsOf(report);
  const [decision, setDecision] = useState<Decision>(report.kind === "photo_suggestion" || report.kind === "watch_link_suggestion" ? options[0]! : "resolved:corrected");
  const [note, setNote] = useState(report.curatorNote ?? "");
  const [duplicateOfId, setDuplicateOfId] = useState("");
  const [resultId, setResultId] = useState(report.manualReleases[0]?.id ?? "");
  const [saving, setSaving] = useState(false);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const noteRequired = decision.startsWith("rejected");

  async function submit(event: React.SyntheticEvent) {
    event.preventDefault();
    setSaving(true);
    setErrorCode(null);
    try {
      await updateCurationReport(report.id, requestOf(decision, note.trim(), duplicateOfId.trim(), resultId));
      await onChanged();
    } catch (error) {
      setErrorCode(codeOf(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={(event) => void submit(event)} className="flex flex-col gap-2 border-t border-ink-border pt-3">
      <label className={labelClass}>
        {t("decision")}
        <select className={fieldClass} value={decision} onChange={(e) => setDecision(e.target.value as Decision)} disabled={saving}>
          {options.map((value) => (
            <option key={value} value={value}>
              {t(`decisions.${value}`)}
            </option>
          ))}
        </select>
      </label>
      {decision === "resolved:added_manually" && (
        <label className={labelClass}>
          {t("addedRelease")}
          <select className={fieldClass} value={resultId} onChange={(e) => setResultId(e.target.value)} disabled={saving}>
            {report.manualReleases.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
      )}
      {decision === "duplicate" && (
        <label className={labelClass}>
          {t("duplicateOf")}
          <input className={fieldClass} value={duplicateOfId} onChange={(e) => setDuplicateOfId(e.target.value)} required disabled={saving} />
        </label>
      )}
      <label className={labelClass}>
        {noteRequired ? t("noteRequired") : t("noteOptional")}
        <textarea
          className={`min-h-16 ${fieldClass}`}
          value={note}
          maxLength={CATALOG_REPORT_NOTE_MAX}
          required={noteRequired}
          onChange={(e) => setNote(e.target.value)}
          disabled={saving}
        />
      </label>
      {errorCode && (
        <p role="alert" className="font-data text-xs text-danger">
          {tErrors(`${errorCode}.description`)}
        </p>
      )}
      <div className="flex items-center justify-between gap-3">
        <code className="break-all font-data text-[0.65rem] text-paper-muted">{report.id}</code>
        <Button type="submit" disabled={saving}>
          {saving ? t("saving") : t("apply")}
        </Button>
      </div>
    </form>
  );
}
