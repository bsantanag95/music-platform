"use client";

import { useId, useMemo, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { PhotoCredits } from "@/components/duels/PhotoCredits";
import { BracketFace } from "@/components/laminas/BracketFace";
import { useTargetSearch } from "@/components/quick-actions/use-target-search";
import type { DuelEntityType } from "@/lib/duels";
import { fromCandidate, fromDetails, PICKER, type Entrant } from "./entrants";
import { GAME_INPUT } from "./fields";
import { useEntrantDetails, useEntrantSuggestions } from "./use-entrants";

// Buscador de participantes de las altas de juegos (openspec: redesign-game-creation-forms): resultados con su imagen y, con el buscador
// vacío, sugerencias de lo que la persona valoró o marcó. Agregar deja el foco en el buscador para seguir con el próximo.

const SUGGESTED = 6;

export function EntrantPicker({
  entityType,
  label,
  picked,
  full,
  max,
  onPick,
  musicians = false,
  suggestions = true,
  children,
}: {
  entityType: DuelEntityType;
  label: string;
  /** Los elegidos (en una liga, los de todas las divisiones): no se vuelven a ofrecer. */
  picked: readonly Entrant[];
  full: boolean;
  max: number;
  onPick: (entrant: Entrant) => void;
  /** Sin grupos: un cuadro de músicos enfrenta personas. */
  musicians?: boolean;
  suggestions?: boolean;
  /** Los elegidos: van antes de los créditos de las fotos. */
  children?: ReactNode;
}) {
  const t = useTranslations("duels.gameForm");
  const [query, setQuery] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const listId = useId();
  const taken = new Set(picked.map((entrant) => entrant.id));
  const { candidates, searchable, pending, failed } = useTargetSearch(PICKER[entityType], full ? "" : query);
  const matches = useMemo(
    () => candidates.filter((candidate) => !musicians || (candidate.artistType !== "group" && candidate.artistType !== "various")).map(fromCandidate),
    [candidates, musicians],
  );
  // Las que ya traen su carátula no se piden de nuevo para mostrarlas.
  const found = useEntrantDetails(
    entityType,
    useMemo(() => matches.map((entrant) => (entrant.face.imageUrl ? { ...entrant, resolved: true } : entrant)), [matches]),
  );
  const results = searchable ? found.filter((entrant) => !taken.has(entrant.id)) : [];
  const offered = useEntrantSuggestions(entityType, suggestions);
  const suggested = searchable || full ? [] : offered.filter((entrant) => !taken.has(entrant.id)).slice(0, SUGGESTED);

  function pick(entrant: Entrant) {
    // Una carátula que vino con la búsqueda no trae la nota: se completa con el resto de los elegidos.
    const original = matches.find((match) => match.id === entrant.id);
    onPick(original?.face.imageUrl ? original : entrant);
    setQuery("");
    input.current?.focus();
  }

  return (
    <div className="flex flex-col gap-2.5">
      <div className="relative">
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="pointer-events-none absolute left-3 top-3 size-5 text-paper-muted">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-4-4" />
        </svg>
        <input
          ref={input}
          type="search"
          autoComplete="off"
          data-game-focus
          aria-label={label}
          placeholder={label}
          aria-describedby={full ? `${listId}-full` : undefined}
          value={query}
          readOnly={full}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            // Intro agrega el primer resultado; nunca envía el formulario desde el buscador.
            if (event.key !== "Enter") return;
            event.preventDefault();
            if (results[0]) pick(results[0]);
          }}
          className={`${GAME_INPUT} pl-10`}
        />
      </div>
      {full ? (
        <p id={`${listId}-full`} className="font-body text-sm text-paper-muted">
          {t("full", { max })}
        </p>
      ) : null}
      {searchable && !full ? (
        <div className="max-h-[19rem] overflow-y-auto rounded-lg border border-ink-border bg-ink-surface p-1">
          {results.length > 0 ? (
            <ul aria-label={label}>
              {results.map((entrant) => (
                <li key={entrant.id}>
                  <button
                    type="button"
                    onClick={() => pick(entrant)}
                    className="flex min-h-12 w-full items-center gap-3 rounded px-2 py-1.5 text-left transition-colors hover:bg-ink-border focus-visible:bg-ink-border"
                  >
                    <BracketFace face={entrant.face} className="size-9 text-xs" />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate font-display text-[15px] font-medium text-paper">{entrant.title}</span>
                      {entrant.subtitle ? <span className="truncate font-data text-xs text-paper-muted">{entrant.subtitle}</span> : null}
                    </span>
                    <span aria-hidden="true" className="pr-1 font-display text-xl text-amber">
                      +
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p role="status" className="p-3 font-body text-[15px] text-paper-muted">
              {pending ? t("searching") : failed ? t("searchFailed") : t("noResults", { query: query.trim() })}
            </p>
          )}
        </div>
      ) : null}
      {suggested.length > 0 ? (
        <div role="group" aria-labelledby={`${listId}-own`} className="flex flex-col gap-2" data-game-suggestions>
          <span id={`${listId}-own`} className="font-data text-[13px] text-paper-muted">
            {t("suggested")}
          </span>
          <div className="flex flex-wrap gap-2">
            {suggested.map((entrant) => (
              <button
                key={entrant.id}
                type="button"
                onClick={() => pick(fromDetails(entrant))}
                className="inline-flex min-h-10 max-w-full items-center gap-2 rounded-full border border-ink-border py-1 pl-1 pr-3.5 font-display text-sm font-medium text-paper transition-colors hover:border-amber [@media(pointer:coarse)]:min-h-11"
              >
                <BracketFace face={entrant.face} className="size-[30px] rounded-full text-[10px]" />
                <span className="truncate">{entrant.title}</span>
              </button>
            ))}
          </div>
        </div>
      ) : null}
      {children}
      <PhotoCredits collapsed sides={[...picked, ...results, ...suggested].map((entrant) => ({ id: entrant.id, name: entrant.title, imageCredit: entrant.face.imageCredit }))} />
    </div>
  );
}
