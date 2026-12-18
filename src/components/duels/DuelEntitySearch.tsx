"use client";

import { useEffect, useId, useState } from "react";
import { useTranslations } from "next-intl";
import { getSearchSuggestions } from "@/lib/api/catalog";
import type { DuelEntityType } from "@/lib/duels";

// Buscador de un lado de un duelo (openspec: add-tournaments-phase1, spec duel-page; separate-game-editors): lo usan la creación con un lado
// fijado (`DuelCreator`) y el primer paso sin lado (`DuelStarter`). Solo sugerencias locales: el duelo exige que las dos entidades ya estén en
// el catálogo propio.

const SUGGEST_TYPE = { artist: "artist", "release-group": "album", recording: "song" } as const;
const TAP = "[@media(pointer:coarse)]:min-h-11";

interface Option {
  id: string;
  label: string;
  detail: string | null;
}

interface DuelEntitySearchProps {
  entityType: DuelEntityType;
  /** Se llama con el id de la opción tocada. */
  onPick: (id: string) => void;
  /** Texto de la acción de cada opción. */
  confirmLabel: string;
  /** Deshabilita el campo y las opciones mientras se resuelve la elección. */
  pending: boolean;
  /** Texto del estado mientras `pending` (se anuncia a lectores de pantalla). */
  pendingLabel: string;
}

export function DuelEntitySearch({ entityType, onPick, confirmLabel, pending, pendingLabel }: DuelEntitySearchProps) {
  const t = useTranslations("duels.create");
  const inputId = useId();
  const [query, setQuery] = useState("");
  const [options, setOptions] = useState<Option[] | null>(null);
  const [searching, setSearching] = useState(false);

  // Al cambiar de tipo, lo escrito ya no corresponde.
  useEffect(() => {
    setQuery("");
    setOptions(null);
  }, [entityType]);

  useEffect(() => {
    const value = query.trim();
    if (value.length < 2) {
      setOptions(null);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setSearching(true);
      getSearchSuggestions(SUGGEST_TYPE[entityType], value, controller.signal)
        .then(({ suggestions }) => {
          setOptions(
            suggestions.flatMap((item): Option[] => {
              if (item.kind === "artist") return [{ id: item.id, label: item.name, detail: item.disambiguation }];
              if (item.kind === "album" || item.kind === "song") return [{ id: item.id, label: item.title, detail: item.artistName }];
              return [];
            }),
          );
        })
        .catch(() => {
          if (!controller.signal.aborted) setOptions([]);
        })
        .finally(() => {
          if (!controller.signal.aborted) setSearching(false);
        });
    }, 200);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, entityType]);

  return (
    <div className="flex flex-col gap-3">
      <label htmlFor={inputId} className="font-display text-sm text-paper">{t(`searchLabel.${entityType}`)}</label>
      <input
        id={inputId}
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder={t(`searchPlaceholder.${entityType}`)}
        autoComplete="off"
        disabled={pending}
        className="w-full rounded-md border border-ink-border bg-ink-surface px-3 py-2 font-body text-paper placeholder:text-paper-muted/70 focus:border-amber focus:outline-none"
      />
      <p aria-live="polite" className="font-data text-xs text-paper-muted">
        {pending ? pendingLabel : searching ? t("searching") : options && options.length === 0 ? t("noResults") : ""}
      </p>
      {options && options.length > 0 ? (
        <ul className="flex flex-col divide-y divide-ink-border rounded-md border border-ink-border">
          {options.map((option) => (
            <li key={option.id}>
              <button
                type="button"
                disabled={pending}
                onClick={() => onPick(option.id)}
                className={`flex w-full items-baseline justify-between gap-3 px-3 py-2 text-left hover:bg-ink-surface disabled:opacity-50 ${TAP}`}
              >
                <span className="min-w-0 truncate font-display text-paper">{option.label}</span>
                <span className="flex shrink-0 items-baseline gap-3">
                  {option.detail ? <span className="truncate font-data text-xs text-paper-muted">{option.detail}</span> : null}
                  <span className="font-data text-xs text-amber">{confirmLabel}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
