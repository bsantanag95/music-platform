"use client";

import { useTranslations } from "next-intl";
import { AudienceIcon } from "@/components/favorites/FavoriteActions";
import type { CollectionEntry, CollectionFormatValue } from "@/lib/api/schemas/collection";
import { textColorOn } from "@/lib/color";
import { CollectionGroupHeading } from "./CollectionGroupHeading";
import type { CollectionGroup, CollectionSelectionState } from "./collection-shared";

interface SpineShelfProps {
  groups: CollectionGroup[];
  /** El dueño ve el candado de sus copias privadas; en una colección ajena no se marcan. */
  showPrivate: boolean;
  selection: CollectionSelectionState | null;
  onView: (entry: CollectionEntry) => void;
}

// Alto y grosor de cada formato, en proporción (design.md, D5). Con puntero grueso el grosor sube a 44 px: son objetivos
// pegados entre sí.
const SIZE: Record<CollectionFormatValue, { height: string; width: string }> = {
  vinyl: { height: "h-[240px]", width: "basis-8" },
  cd: { height: "h-[180px]", width: "basis-[30px]" },
  cassette: { height: "h-[152px]", width: "basis-[34px]" },
  other: { height: "h-[200px]", width: "basis-8" },
};
const LEDGE = "border-b-[6px] border-copy-shelf sm:border-b-8";

// Modo "Lomos" (openspec: redesign-collection-vitrina-phase3, D5): las copias de canto, una repisa por formato. Cada lomo es un
// botón que abre la ficha; el color es el de la carátula y el texto, tinta o papel según se lea mejor. Las acciones viven en
// la ficha: en 30 px no cabe un menú.
export function SpineShelf({ groups, showPrivate, selection, onView }: SpineShelfProps) {
  return (
    <div className="flex flex-col gap-8">
      {groups.map((group) => (
        <section key={group.key} className="flex flex-col gap-3">
          <CollectionGroupHeading group={group} />
          <ul className="flex flex-wrap gap-y-6">
            {group.entries.map((entry) => (
              <Spine key={entry.id} entry={entry} showPrivate={showPrivate} selection={selection} onView={onView} />
            ))}
            {/* Completa la repisa de la última fila. */}
            <li aria-hidden className={`min-w-0 flex-[999_1_0] ${LEDGE}`} />
          </ul>
        </section>
      ))}
    </div>
  );
}

function Spine({
  entry,
  showPrivate,
  selection,
  onView,
}: {
  entry: CollectionEntry;
  showPrivate: boolean;
  selection: CollectionSelectionState | null;
  onView: (entry: CollectionEntry) => void;
}) {
  const t = useTranslations("collection");
  const { album, format } = entry;
  const title = album.title || t("albumUnavailable");
  const isPrivate = showPrivate && entry.audience === "private";
  // El texto del lomo se corta y la forma no dice el formato: el nombre accesible lleva todo.
  const details = [album.artistName, album.year, t(`format.${format}`), isPrivate ? t("audience.private") : null]
    .filter(Boolean)
    .join(", ");
  const selecting = Boolean(selection?.active);
  const selected = selecting && selection!.selectedIds.has(entry.id);
  const color = album.coverColor;
  const size = SIZE[format];

  return (
    <li className={`flex grow ${size.width} flex-col justify-end [@media(pointer:coarse)]:basis-11 ${LEDGE}`}>
      <button
        type="button"
        aria-haspopup={selecting ? undefined : "dialog"}
        aria-pressed={selecting ? selected : undefined}
        aria-label={selecting ? t("selectEntry", { title: `${title}, ${details}` }) : t("viewCopy", { title, details })}
        title={album.artistName ? `${title} · ${album.artistName}` : title}
        onClick={() => (selecting ? selection!.onToggle(entry.id) : onView(entry))}
        style={color ? { backgroundColor: color, color: textColorOn(color) } : undefined}
        className={`relative flex w-full flex-col items-center gap-1.5 overflow-hidden rounded-t-[2px] border border-b-0 border-paper/20 pb-2 focus-visible:z-10 motion-safe:transition-transform motion-safe:hover:-translate-y-1.5 motion-safe:focus-visible:-translate-y-1.5 ${size.height} ${
          color ? "" : "bg-copy-case text-paper"
        } ${selected ? "z-10 ring-2 ring-amber" : ""}`}
      >
        {format === "cd" ? (
          <span aria-hidden className="h-1.5 w-full shrink-0 border-b border-ink/50 bg-paper/30" />
        ) : null}
        {format === "cassette" ? (
          <span aria-hidden className="h-4 w-full shrink-0 border-b border-ink/50 bg-paper/80" />
        ) : null}
        <span
          aria-hidden
          className={`min-h-0 flex-1 truncate text-left font-display text-[0.8rem] font-medium leading-tight [writing-mode:vertical-rl] ${
            format === "vinyl" || format === "other" ? "pt-2.5" : "pt-1"
          }`}
        >
          {title}
          {album.artistName ? (
            <span className="font-data text-[0.7rem] font-normal">{`  ${album.artistName}`}</span>
          ) : null}
        </span>
        {isPrivate ? <AudienceIcon audience="private" className="size-3 shrink-0" /> : null}
        {selected ? (
          <span
            aria-hidden
            className="flex size-5 shrink-0 items-center justify-center rounded-full bg-amber text-xs text-ink"
          >
            ✓
          </span>
        ) : null}
      </button>
    </li>
  );
}
