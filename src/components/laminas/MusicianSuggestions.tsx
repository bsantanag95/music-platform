"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { HelpTip } from "@/components/games/HelpTip";
import { getMusicianSuggestions } from "@/lib/api/laminas";
import type { MusicianSuggestions as Page } from "@/lib/api/schemas/laminas";
import type { Instrument } from "@/lib/musicians";

// Sugerencias de músicos al armar un cuadro (openspec: add-musician-tournaments): quién toca el instrumento según las formaciones del
// catálogo, con sus bandas. Son una ayuda: el catálogo no tiene el dato de todos, así que el buscador queda siempre encima.

interface MusicianSuggestionsProps {
  instrument: Instrument;
  picked: ReadonlySet<string>;
  /** Ya no caben más. */
  full: boolean;
  onPick: (musician: { id: string; title: string; bands: string[] }) => void;
}

/** Cada instrumento se monta de nuevo (`key`): lo cargado de otro no se mezcla. */
export function MusicianSuggestions({ instrument, picked, full, onPick }: MusicianSuggestionsProps) {
  const t = useTranslations("laminas.bracket.create.musicians");
  const [page, setPage] = useState(1);
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<Page>({ musicians: [], hasMore: false });
  const [status, setStatus] = useState<"loading" | "done" | "error">("loading");

  useEffect(() => {
    const controller = new AbortController();
    getMusicianSuggestions(instrument, page, controller.signal)
      .then((next) => {
        if (controller.signal.aborted) return;
        // Entre una página y otra el orden puede haber cambiado: nadie aparece dos veces.
        setLoaded((current) => {
          const known = new Set(current.musicians.map((musician) => musician.id));
          return { musicians: [...current.musicians, ...next.musicians.filter((musician) => !known.has(musician.id))], hasMore: next.hasMore };
        });
        setStatus("done");
      })
      .catch(() => {
        if (!controller.signal.aborted) setStatus("error");
      });
    return () => controller.abort();
  }, [instrument, page, attempt]);

  const shown = loaded.musicians.filter((musician) => !picked.has(musician.id));

  return (
    <section aria-labelledby="musician-suggestions" className="flex flex-col gap-2">
      <header className="flex min-h-7 items-center gap-2">
        <h3 id="musician-suggestions" className="font-data text-[13px] text-paper-muted">
          {t(`heading.${instrument}`)}
        </h3>
        <HelpTip field={t(`heading.${instrument}`)}>{t("hint")}</HelpTip>
      </header>
      {status === "done" && loaded.musicians.length === 0 ? <p className="font-body text-[15px] text-paper-muted">{t("empty")}</p> : null}
      {shown.length > 0 ? (
        <ul className="grid max-h-80 gap-1 overflow-y-auto sm:grid-cols-2 md:grid-cols-3">
          {shown.map((musician) => (
            <li key={musician.id} className="min-w-0">
              <button
                type="button"
                disabled={full}
                onClick={() => onPick({ id: musician.id, title: musician.name, bands: musician.bands })}
                className="flex min-h-11 w-full flex-col justify-center rounded border border-ink-border px-3 py-1.5 text-left transition-colors hover:border-amber disabled:opacity-50 disabled:hover:border-ink-border"
              >
                <span className="truncate font-display text-sm text-paper">{musician.name}</span>
                {musician.bands.length > 0 ? <span className="truncate font-data text-xs text-paper-muted">{musician.bands.join(" · ")}</span> : null}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {status === "loading" ? (
        <p role="status" className="font-data text-xs text-paper-muted">
          {t("loading")}
        </p>
      ) : null}
      {status === "error" ? (
        <p role="alert" className="font-data text-xs text-danger">
          {t("failed")}{" "}
          <button
            type="button"
            onClick={() => {
              setStatus("loading");
              setAttempt(attempt + 1);
            }}
            className="underline underline-offset-4"
          >
            {t("retry")}
          </button>
        </p>
      ) : null}
      {status === "done" && loaded.hasMore ? (
        <button
          type="button"
          onClick={() => {
            setStatus("loading");
            setPage(page + 1);
          }}
          className="min-h-9 self-start font-data text-xs text-paper-muted underline-offset-4 transition-colors hover:text-paper hover:underline"
        >
          {t("more")}
        </button>
      ) : null}
    </section>
  );
}
