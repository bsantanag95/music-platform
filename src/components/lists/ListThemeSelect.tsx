"use client";

import { useTranslations } from "next-intl";
import type { ListTheme } from "@/lib/api/schemas/lists";
import { LIST_THEMES } from "@/services/lists/types";

// Filtro por tema de "Mis listas", con el mismo marco y alto que el orden (openspec: redesign-me-lists-phase1, D5). Se
// ofrecen los diez temas: la API no dice cuántas listas hay de cada uno. "Sin tema (n)" solo si hay alguna o está activo.
export function ListThemeSelect({
  value,
  unthemedCount,
  onChange,
}: {
  value: ListTheme | "none" | "";
  unthemedCount: number;
  onChange: (value: ListTheme | "none" | "") => void;
}) {
  const t = useTranslations("lists.theme");
  return (
    <div className="relative flex min-w-[10rem] flex-1 items-center rounded-md border border-ink-border py-0.5 pl-1 pr-0.5 sm:flex-none [@media(pointer:coarse)]:min-h-12">
      <select
        aria-label={t("filterLabel")}
        value={value}
        onChange={(event) => onChange(event.target.value as ListTheme | "none" | "")}
        className="filter-select w-full cursor-pointer appearance-none truncate rounded bg-transparent py-1.5 pl-1.5 pr-6 font-data text-xs text-paper transition-colors hover:text-amber [@media(pointer:coarse)]:min-h-11"
      >
        <option value="">{t("filterAll")}</option>
        {LIST_THEMES.map((theme) => (
          <option key={theme} value={theme}>
            {t(`names.${theme}`)}
          </option>
        ))}
        {unthemedCount > 0 || value === "none" ? <option value="none">{t("filterNone", { count: unthemedCount })}</option> : null}
      </select>
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className="pointer-events-none absolute right-2 top-1/2 size-3 -translate-y-1/2 text-paper-muted"
      >
        <path d="M6 9l6 6 6-6" />
      </svg>
    </div>
  );
}
