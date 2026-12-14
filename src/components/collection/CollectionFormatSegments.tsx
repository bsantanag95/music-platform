"use client";

import { useTranslations } from "next-intl";
import { COLLECTION_FORMATS, type CollectionFormat } from "@/services/collection/vocabulary";
import { WANTED_SECTION_ID } from "./collection-shared";
import type { CollectionCounts } from "@/lib/api/schemas/collection";

// Retrato de la colección por formato que también filtra (openspec: redesign-collection-header-toolbar, D3): "Todo" y
// los cuatro formatos con su cifra. Las cifras vienen de `counts`, que ignora el filtro de formato, así que elegir uno
// no cambia las de los demás. En la página propia la fila termina con "Busco N" (redesign-collection-vitrina-phase2, D7):
// un enlace a la sección, fuera del grupo de opciones porque no filtra. Un formato sin copias no se muestra (salvo que sea el elegido, para poder salir).
export function CollectionFormatSegments({
  counts,
  value,
  onChange,
  wanted,
}: {
  counts: CollectionCounts;
  value: CollectionFormat | "";
  onChange: (next: CollectionFormat | "") => void;
  /** Total de lo buscado; `linked` es falso cuando la sección no está en pantalla. */
  wanted?: { total: number; linked: boolean };
}) {
  const t = useTranslations("collection");
  const all = COLLECTION_FORMATS.reduce((sum, format) => sum + counts[format], 0);
  const options: { key: CollectionFormat | ""; label: string; count: number }[] = [
    { key: "", label: t("allFormatsShort"), count: all },
    ...COLLECTION_FORMATS.filter((format) => counts[format] > 0 || format === value).map((format) => ({
      key: format,
      label: t(`format.${format}`),
      count: counts[format],
    })),
  ];

  const wantedContent = wanted ? (
    <>
      <span aria-hidden className="font-display text-lg leading-none tabular-nums">
        {wanted.total}
      </span>
      <span aria-hidden className="font-data text-xs">
        {t("wantedSegment")}
      </span>
      <span className="sr-only">{t("wantedSegmentLabel", { count: wanted.total })}</span>
    </>
  ) : null;
  const wantedClass =
    "relative mb-1 inline-flex shrink-0 items-center gap-2 rounded-lg border border-dashed border-paper-muted/40 px-3.5 py-2 text-paper-muted [@media(pointer:coarse)]:min-h-11";

  return (
    // En un teléfono se desplazan los formatos; "Busco N" queda siempre a la vista.
    <div className="flex max-w-full items-stretch gap-2">
      <div role="radiogroup" aria-label={t("filterFormatLabel")} className="flex min-w-0 gap-2 overflow-x-auto pb-1">
        {options.map((option) => {
          const selected = option.key === value;
          return (
            <button
              key={option.key || "all"}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={`${option.label} ${option.count}`}
              onClick={() => onChange(option.key)}
              className={`inline-flex shrink-0 items-center gap-2 rounded-lg border px-3.5 py-2 transition-colors [@media(pointer:coarse)]:min-h-11 ${
                selected
                  ? "border-amber bg-amber/10 text-amber"
                  : "border-ink-border text-paper-muted hover:border-paper-muted/40 hover:text-paper"
              }`}
            >
              <span className="font-display text-lg leading-none tabular-nums">{option.count}</span>
              <span className="font-data text-xs">{option.label}</span>
            </button>
          );
        })}
      </div>
      {wanted ? (
        <>
          <span aria-hidden className="mb-1 w-px shrink-0 self-stretch bg-ink-border sm:mx-1" />
          {wanted.linked ? (
            <a
              href={`#${WANTED_SECTION_ID}`}
              className={`${wantedClass} transition-colors hover:border-paper-muted hover:text-paper`}
            >
              {wantedContent}
            </a>
          ) : (
            <span className={wantedClass}>{wantedContent}</span>
          )}
        </>
      ) : null}
    </div>
  );
}
