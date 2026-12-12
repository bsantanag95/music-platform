"use client";

import { useState, type SubmitEventHandler } from "react";
import { useTranslations } from "next-intl";
import { FIELD as field, SEGMENT_ROW, segmentOption as segment } from "@/components/laminas/form-parts";
import { useTargetSearch } from "@/components/quick-actions/use-target-search";
import { useRouter } from "@/i18n/navigation";
import { ApiError } from "@/lib/api/client";
import { createLive } from "@/lib/api/live";
import { BRACKET_MAX_SIZE, BRACKET_SIZES, roundCount } from "@/lib/brackets/seed";
import { LIVE_LIMITS, LIVE_ROUND_LENGTHS, validateLiveShape, type LiveRoundLength } from "@/lib/live/rules";

// Alta de un torneo en vivo (openspec: add-tournaments-phase6): tipo, duración de las rondas, inicio (ya o programado) y participantes en
// orden de siembra con el buscador. Empieza solo; no se edita después de creado.

type EntityType = "artist" | "release-group" | "recording";
const PICKER: Record<EntityType, "artist" | "album" | "song"> = { artist: "artist", "release-group": "album", recording: "song" };
type Picked = { id: string; title: string };

export function LiveCreateForm() {
  const t = useTranslations("duels.live.create");
  const tLive = useTranslations("duels.live");
  const tSearch = useTranslations("duels.leagues.create");
  const tErrors = useTranslations("errors");
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [entityType, setEntityType] = useState<EntityType>("artist");
  const [roundLength, setRoundLength] = useState<LiveRoundLength>("day");
  const [scheduled, setScheduled] = useState(false);
  // Hora local del navegador (`datetime-local`); se envía en UTC.
  const [startsAt, setStartsAt] = useState("");
  const [entries, setEntries] = useState<Picked[]>([]);
  const [query, setQuery] = useState("");
  const [pending, setPending] = useState(false);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const full = entries.length >= BRACKET_MAX_SIZE;
  const { candidates, searchable } = useTargetSearch(PICKER[entityType], full ? "" : query);
  const pickedIds = new Set(entries.map((item) => item.id));
  const problem = validateLiveShape({ title, entries: entries.map((item) => item.id) });
  const nextSize = BRACKET_SIZES.find((size) => size >= entries.length) ?? BRACKET_MAX_SIZE;
  const ready = problem === null && (!scheduled || startsAt !== "");

  function chooseType(next: EntityType) {
    if (next === entityType) return;
    setEntityType(next);
    setEntries([]);
    setQuery("");
  }

  const submit: SubmitEventHandler<HTMLFormElement> = async (event) => {
    event.preventDefault();
    if (!ready) return;
    setPending(true);
    setErrorCode(null);
    try {
      const created = await createLive({
        title: title.trim(),
        entityType,
        roundLength,
        startsAt: scheduled ? new Date(startsAt).toISOString() : null,
        entries: entries.map((item) => item.id),
      });
      router.push(`/live/${created.id}`);
    } catch (error) {
      setErrorCode(error instanceof ApiError ? error.code : "INTERNAL_ERROR");
      setPending(false);
    }
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-4 rounded border border-ink-border bg-ink-surface p-4" data-live-create>
      <label className="flex flex-col gap-1 font-data text-xs text-paper-muted">
        {t("title")}
        <input value={title} maxLength={LIVE_LIMITS.titleMax} onChange={(event) => setTitle(event.target.value)} placeholder={t("titlePlaceholder")} className={field} />
      </label>

      <fieldset className="flex flex-col gap-1">
        <legend className="font-data text-xs text-paper-muted">{t("type")}</legend>
        <div className={SEGMENT_ROW}>
          {(["artist", "release-group", "recording"] as const).map((option) => (
            <button key={option} type="button" aria-pressed={entityType === option} onClick={() => chooseType(option)} className={segment(entityType === option)}>
              {t(`types.${option}`)}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-1">
        <legend className="font-data text-xs text-paper-muted">{t("roundLength")}</legend>
        <div className={SEGMENT_ROW}>
          {LIVE_ROUND_LENGTHS.map((option) => (
            <button key={option} type="button" aria-pressed={roundLength === option} onClick={() => setRoundLength(option)} className={segment(roundLength === option)}>
              {tLive(`roundLength.${option}`)}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-1">
        <legend className="font-data text-xs text-paper-muted">{t("start")}</legend>
        <div className={SEGMENT_ROW}>
          <button type="button" aria-pressed={!scheduled} onClick={() => setScheduled(false)} className={segment(!scheduled)}>
            {t("startNow")}
          </button>
          <button type="button" aria-pressed={scheduled} onClick={() => setScheduled(true)} className={segment(scheduled)}>
            {t("startLater")}
          </button>
        </div>
        {scheduled ? (
          <label className="flex flex-col gap-1 pt-1 font-data text-xs text-paper-muted">
            {t("startDate", { days: LIVE_LIMITS.maxStartDays })}
            <input type="datetime-local" value={startsAt} onChange={(event) => setStartsAt(event.target.value)} className={field} />
          </label>
        ) : null}
      </fieldset>

      <fieldset className="flex flex-col gap-3">
        <legend className="font-data text-xs text-paper-muted">{t("entries")}</legend>
        <p className="font-data text-xs text-paper-muted">{t("seedHint")}</p>
        {entries.length > 0 ? (
          <ol className="flex flex-wrap gap-1.5">
            {entries.map((item, index) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => setEntries(entries.filter((other) => other.id !== item.id))}
                  aria-label={tSearch("remove", { name: item.title })}
                  className="flex min-h-9 items-center gap-1.5 rounded-full border border-ink-border px-3 font-data text-xs text-paper hover:border-danger"
                >
                  <span className="text-paper-muted">{index + 1}</span>
                  {item.title}
                  <span aria-hidden>×</span>
                </button>
              </li>
            ))}
          </ol>
        ) : null}
        {full ? null : (
          <label className="flex flex-col gap-1 font-data text-xs text-paper-muted">
            {tSearch(`search.${entityType}`)}
            <input type="search" autoComplete="off" value={query} onChange={(event) => setQuery(event.target.value)} className={field} />
          </label>
        )}
        {searchable && candidates.length > 0 && !full ? (
          <ul className="flex max-h-64 flex-col gap-0.5 overflow-y-auto">
            {candidates
              .filter((candidate) => !pickedIds.has(candidate.id))
              .map((candidate) => (
                <li key={candidate.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setEntries([...entries, { id: candidate.id, title: candidate.title }]);
                      setQuery("");
                    }}
                    className="flex min-h-11 w-full flex-col justify-center rounded px-2 py-1.5 text-left transition-colors hover:bg-ink"
                  >
                    <span className="truncate font-display text-sm text-paper">{candidate.title}</span>
                    {candidate.subtitle || candidate.year ? (
                      <span className="truncate font-data text-xs text-paper-muted">{[candidate.subtitle, candidate.year].filter(Boolean).join(" · ")}</span>
                    ) : null}
                  </button>
                </li>
              ))}
          </ul>
        ) : null}
        <p className="font-data text-xs text-paper-muted" aria-live="polite">
          {nextSize === entries.length
            ? t("sizeReady", { count: entries.length, rounds: roundCount(entries.length), length: roundLength })
            : t("sizeMissing", { count: entries.length, missing: nextSize - entries.length, size: nextSize })}
        </p>
      </fieldset>

      <p className="font-data text-xs text-paper-muted">{t("publicNote")}</p>
      {errorCode ? (
        <p role="alert" className="font-data text-xs text-danger">
          {errorCode === "VALIDATION_ERROR" ? t("invalid", { days: LIVE_LIMITS.maxStartDays }) : tErrors(`${errorCode}.description`)}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={!ready || pending}
        className="self-start rounded bg-amber px-4 py-2 font-display text-sm font-medium text-ink transition-colors hover:bg-amber-hover disabled:opacity-50 [@media(pointer:coarse)]:min-h-11"
      >
        {pending ? t("pending") : t("submit")}
      </button>
    </form>
  );
}
