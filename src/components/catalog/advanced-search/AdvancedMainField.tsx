"use client";

import { useTranslations } from "next-intl";
import { useAdvancedSearchTransition } from "./AdvancedSearchPending";
import { ADVANCED_FORM_ID } from "./form-id";

// Campo principal de la búsqueda avanzada (openspec: redesign-advanced-search-phase2, design D1): el nombre o el título
// con su coincidencia exacta y Buscar, sobre los resultados. Vive fuera del `<form>` de la columna de filtros y se asocia
// a él con el atributo `form`: el navegador lo envía con el resto de los campos también sin JavaScript, y `FormData`
// lo incluye al navegar.

export function AdvancedMainField({
  type,
  query,
  exact,
}: {
  type: "artist" | "album" | "song";
  query: string;
  exact: boolean;
}) {
  const t = useTranslations("catalog.search.advanced");
  const tSearch = useTranslations("catalog.search");
  const [isPending] = useAdvancedSearchTransition();
  const label = t(type === "artist" ? "name" : type === "album" ? "title" : "songTitle");
  const inputId = `${ADVANCED_FORM_ID}-q`;

  return (
    <div className="flex w-full flex-col gap-2">
      <div className="flex gap-2">
        <label htmlFor={inputId} className="sr-only">
          {label}
        </label>
        <input
          id={inputId}
          form={ADVANCED_FORM_ID}
          name="q"
          defaultValue={query}
          maxLength={200}
          autoComplete="off"
          placeholder={t("mainPlaceholder", { field: label })}
          className="h-12 min-w-0 flex-1 rounded border border-ink-border bg-ink px-4 font-body text-base text-paper placeholder:text-paper-muted focus:border-amber/70 focus:outline-none"
        />
        <button
          type="submit"
          form={ADVANCED_FORM_ID}
          disabled={isPending}
          className="h-12 shrink-0 rounded bg-amber px-5 font-display text-[0.9375rem] text-ink transition-colors hover:bg-amber-hover disabled:opacity-60"
        >
          {isPending ? tSearch("submitting") : t("submit")}
        </button>
      </div>
      <label className="inline-flex items-center gap-2 self-start font-data text-xs text-paper-muted">
        <input
          type="checkbox"
          form={ADVANCED_FORM_ID}
          name="exact"
          value="1"
          defaultChecked={exact}
          aria-label={t("exactMatchFor", { field: label })}
          className="form-check"
        />
        {t("exactMatch")}
      </label>
    </div>
  );
}
