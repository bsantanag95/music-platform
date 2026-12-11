"use client";

import { useState, type SubmitEventHandler } from "react";
import { useTranslations } from "next-intl";
import { FIELD as field, SEGMENT_ROW, segmentOption as segment } from "@/components/laminas/form-parts";
import { useTargetSearch } from "@/components/quick-actions/use-target-search";
import { useRouter } from "@/i18n/navigation";
import { ApiError } from "@/lib/api/client";
import { createLeague } from "@/lib/api/leagues";
import { LEAGUE_LIMITS, matchdayCount, validateLeagueShape, type LeagueCadence } from "@/lib/leagues/rules";

// Alta de una liga (openspec: add-tournaments-phase5): tipo, cadencia de las jornadas, divisiones y plazas de ascenso, y los
// participantes de cada división con el buscador. La temporada 1 empieza al crearla.

type EntityType = "artist" | "release-group" | "recording";
const PICKER: Record<EntityType, "artist" | "album" | "song"> = { artist: "artist", "release-group": "album", recording: "song" };
type Picked = { id: string; title: string };

export function LeagueCreateForm() {
  const t = useTranslations("duels.leagues.create");
  const tLeague = useTranslations("duels.leagues");
  const tErrors = useTranslations("errors");
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [entityType, setEntityType] = useState<EntityType>("artist");
  const [cadence, setCadence] = useState<LeagueCadence>("weekly");
  const [divisions, setDivisions] = useState<Picked[][]>([[]]);
  const [active, setActive] = useState(0);
  const [spots, setSpots] = useState(1);
  const [query, setQuery] = useState("");
  const [pending, setPending] = useState(false);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const current = divisions[active] ?? [];
  const full = current.length >= LEAGUE_LIMITS.maxDivisionSize;
  const { candidates, searchable } = useTargetSearch(PICKER[entityType], full ? "" : query);
  const pickedIds = new Set(divisions.flat().map((item) => item.id));

  const problem = validateLeagueShape({ title, divisions: divisions.map((d) => d.map((item) => item.id)), promotionSpots: spots });
  const longest = Math.max(...divisions.map((d) => matchdayCount(Math.max(d.length, LEAGUE_LIMITS.minDivisionSize))));

  function chooseType(next: EntityType) {
    if (next === entityType) return;
    setEntityType(next);
    setDivisions(divisions.map(() => []));
    setQuery("");
  }

  function setDivisionCount(count: number) {
    const next = Array.from({ length: count }, (_, index) => divisions[index] ?? []);
    setDivisions(next);
    setActive(Math.min(active, count - 1));
    if (count === 1) setSpots(1);
  }

  function updateDivision(index: number, items: Picked[]) {
    setDivisions(divisions.map((d, i) => (i === index ? items : d)));
  }

  const submit: SubmitEventHandler<HTMLFormElement> = async (event) => {
    event.preventDefault();
    if (problem) return;
    setPending(true);
    setErrorCode(null);
    try {
      const created = await createLeague({
        title: title.trim(),
        entityType,
        cadence,
        promotionSpots: spots,
        divisions: divisions.map((d) => d.map((item) => item.id)),
      });
      router.push(`/leagues/${created.id}`);
    } catch (error) {
      setErrorCode(error instanceof ApiError ? error.code : "INTERNAL_ERROR");
      setPending(false);
    }
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-4 rounded border border-ink-border bg-ink-surface p-4" data-league-create>
      <label className="flex flex-col gap-1 font-data text-xs text-paper-muted">
        {t("title")}
        <input value={title} maxLength={LEAGUE_LIMITS.titleMax} onChange={(event) => setTitle(event.target.value)} placeholder={t("titlePlaceholder")} className={field} />
      </label>

      <fieldset className="flex flex-col gap-1">
        <legend className="font-data text-xs text-paper-muted">{t("type")}</legend>
        <div className={SEGMENT_ROW}>
          {(["artist", "release-group", "recording"] as const).map((option) => (
            <button key={option} type="button" aria-pressed={entityType === option} onClick={() => chooseType(option)} className={segment(entityType === option)}>
              {tLeague(`kind.${option}`)}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-1">
        <legend className="font-data text-xs text-paper-muted">{t("cadence")}</legend>
        <div className={SEGMENT_ROW}>
          {(["daily", "weekly"] as const).map((option) => (
            <button key={option} type="button" aria-pressed={cadence === option} onClick={() => setCadence(option)} className={segment(cadence === option)}>
              {tLeague(`cadence.${option}`)}
            </button>
          ))}
        </div>
        <p className="font-data text-xs text-paper-muted">{t("cadenceHint", { matchdays: longest, cadence })}</p>
      </fieldset>

      <fieldset className="flex flex-col gap-1">
        <legend className="font-data text-xs text-paper-muted">{t("divisions")}</legend>
        <div className={SEGMENT_ROW}>
          {[1, 2, 3, 4].map((count) => (
            <button key={count} type="button" aria-pressed={divisions.length === count} onClick={() => setDivisionCount(count)} className={segment(divisions.length === count)}>
              {count}
            </button>
          ))}
        </div>
      </fieldset>

      {divisions.length > 1 ? (
        <fieldset className="flex flex-col gap-1">
          <legend className="font-data text-xs text-paper-muted">{t("spots")}</legend>
          <div className={SEGMENT_ROW}>
            {[1, 2, 3].map((count) => (
              <button key={count} type="button" aria-pressed={spots === count} onClick={() => setSpots(count)} className={segment(spots === count)}>
                {count}
              </button>
            ))}
          </div>
          <p className="font-data text-xs text-paper-muted">{t("spotsHint", { count: spots })}</p>
        </fieldset>
      ) : null}

      <fieldset className="flex flex-col gap-3">
        <legend className="font-data text-xs text-paper-muted">{t("entries", { min: LEAGUE_LIMITS.minDivisionSize, max: LEAGUE_LIMITS.maxDivisionSize })}</legend>
        {divisions.length > 1 ? (
          <div className={SEGMENT_ROW} role="group" aria-label={t("addTo")}>
            {divisions.map((d, index) => (
              <button key={index} type="button" aria-pressed={active === index} onClick={() => setActive(index)} className={segment(active === index)}>
                {tLeague(`division.${(index + 1) as 1 | 2 | 3 | 4}`)} ({d.length})
              </button>
            ))}
          </div>
        ) : null}
        {divisions.map((items, index) =>
          items.length > 0 ? (
            <div key={index} className="flex flex-col gap-1">
              {divisions.length > 1 ? <p className="font-data text-xs text-paper-muted">{tLeague(`division.${(index + 1) as 1 | 2 | 3 | 4}`)}</p> : null}
              <ol className="flex flex-wrap gap-1.5">
                {items.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => updateDivision(index, items.filter((other) => other.id !== item.id))}
                      aria-label={t("remove", { name: item.title })}
                      className="flex min-h-9 items-center gap-1 rounded-full border border-ink-border px-3 font-data text-xs text-paper hover:border-danger"
                    >
                      {item.title}
                      <span aria-hidden>×</span>
                    </button>
                  </li>
                ))}
              </ol>
            </div>
          ) : null,
        )}
        {full ? (
          <p className="font-data text-xs text-paper-muted">{t("full", { max: LEAGUE_LIMITS.maxDivisionSize })}</p>
        ) : (
          <label className="flex flex-col gap-1 font-data text-xs text-paper-muted">
            {divisions.length > 1 ? t("searchInto", { division: tLeague(`division.${(active + 1) as 1 | 2 | 3 | 4}`) }) : t(`search.${entityType}`)}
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
                      updateDivision(active, [...current, { id: candidate.id, title: candidate.title }]);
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
      </fieldset>

      {problem && problem !== "title" && divisions.some((d) => d.length > 0) ? (
        <p className="font-data text-xs text-paper-muted">{t(`problems.${problem}`, { min: LEAGUE_LIMITS.minDivisionSize, spots })}</p>
      ) : null}
      <p className="font-data text-xs text-paper-muted">{t("publicNote")}</p>
      {errorCode ? (
        <p role="alert" className="font-data text-xs text-danger">
          {tErrors(`${errorCode}.description`)}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={problem !== null || pending}
        className="self-start rounded bg-amber px-4 py-2 font-display text-sm font-medium text-ink transition-colors hover:bg-amber-hover disabled:opacity-50 [@media(pointer:coarse)]:min-h-11"
      >
        {pending ? t("pending") : t("submit")}
      </button>
    </form>
  );
}
