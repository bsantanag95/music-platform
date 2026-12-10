"use client";

import { useEffect, useId, useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { ApiError } from "@/lib/api/client";
import { getSearchSuggestions } from "@/lib/api/catalog";
import { createDuel } from "@/lib/api/duels";
import type { DuelEntityType } from "@/lib/duels";

// Creación de un duelo (openspec: add-tournaments-phase1, spec duel-page): un lado fijado y un buscador del mismo tipo para el otro.
// Solo sugerencias locales: el duelo exige que las dos entidades ya estén en el catálogo propio.

const SUGGEST_TYPE = { artist: "artist", "release-group": "album", recording: "song" } as const;
const TAP = "[@media(pointer:coarse)]:min-h-11";

interface Option {
  id: string;
  label: string;
  detail: string | null;
}

export function DuelCreator({ entityType, fixedId }: { entityType: DuelEntityType; fixedId: string }) {
  const t = useTranslations("duels.create");
  const tErrors = useTranslations("errors");
  const router = useRouter();
  const inputId = useId();
  const [query, setQuery] = useState("");
  const [options, setOptions] = useState<Option[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

  async function choose(otherId: string) {
    if (otherId === fixedId) {
      setError(t("sameEntity"));
      return;
    }
    setPending(true);
    setError(null);
    try {
      const { id } = await createDuel({ entityType, first: fixedId, second: otherId });
      router.push(`/duels/${id}`);
    } catch (caught) {
      setError(tErrors(`${caught instanceof ApiError ? caught.code : "INTERNAL_ERROR"}.description`));
      setPending(false);
    }
  }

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
        {pending ? t("pending") : searching ? t("searching") : options && options.length === 0 ? t("noResults") : ""}
      </p>
      {options && options.length > 0 ? (
        <ul className="flex flex-col divide-y divide-ink-border rounded-md border border-ink-border">
          {options.map((option) => (
            <li key={option.id}>
              <button
                type="button"
                disabled={pending}
                onClick={() => void choose(option.id)}
                className={`flex w-full items-baseline justify-between gap-3 px-3 py-2 text-left hover:bg-ink-surface disabled:opacity-50 ${TAP}`}
              >
                <span className="min-w-0 truncate font-display text-paper">{option.label}</span>
                <span className="flex shrink-0 items-baseline gap-3">
                  {option.detail ? <span className="truncate font-data text-xs text-paper-muted">{option.detail}</span> : null}
                  <span className="font-data text-xs text-amber">{t("confirm")}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {error ? <p role="alert" className="font-data text-sm text-danger">{error}</p> : null}
    </div>
  );
}
