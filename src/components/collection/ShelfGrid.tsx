"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { CollectionEntry } from "@/lib/api/schemas/collection";
import { CollectionGroupHeading } from "./CollectionGroupHeading";
import { CollectionObject, collectionObjectWidth } from "./CollectionObject";
import { EntryMenu } from "./EntryMenu";
import { PrivateMark, RemoveError } from "./entry-parts";
import {
  albumByline,
  collectionAlbumHref,
  copyEdition,
  type CollectionGroup,
  type CollectionRowActions,
  type CollectionSelectionState,
} from "./collection-shared";

interface ShelfGridProps {
  groups: CollectionGroup[];
  actions: CollectionRowActions | null;
  selection: CollectionSelectionState | null;
  /** Entradas cuyas carátulas cargan con prioridad (las primeras). */
  priorityIds?: Set<string>;
  /** Las secciones son artistas: el pie muestra solo el año. */
  groupedByArtist?: boolean;
  /** Abre la ficha de una copia. */
  onView?: (entry: CollectionEntry) => void;
}

// Repisa: cada celda aporta un tramo del borde y el relleno del final completa la última fila (design.md, D4).
const LEDGE = "border-b-[6px] border-copy-shelf sm:border-b-8";
// Espacio duro: una línea vacía colapsaría y bajaría la repisa de esa celda.
export const BLANK = "\u00a0";
const CAPTION = "flex w-0 min-w-full flex-col gap-0.5 pr-3 pt-2";

// Modo "Vitrina" (openspec: redesign-collection-vitrina-phase1; su valor guardado sigue siendo `shelf`): cada copia
// dibujada como objeto sobre una repisa, alineadas por la base. El objeto abre la ficha de la copia y el título, el
// álbum. Encima, el menú `⋯` (visible al pasar el mouse o con foco; siempre con puntero grueso) y el candado de una
// copia privada. El pie tiene siempre tres líneas para que la repisa no se quiebre dentro de una fila.
export function ShelfGrid({
  groups,
  actions,
  selection,
  priorityIds,
  groupedByArtist = false,
  onView,
}: ShelfGridProps) {
  return (
    <div className="flex flex-col gap-8">
      {groups.map((group) => (
        <section key={group.key} className="flex flex-col gap-3">
          <CollectionGroupHeading group={group} />
          <ul className="flex flex-wrap gap-y-6">
            {group.entries.map((entry) => (
              <ShelfCopy
                key={entry.id}
                entry={entry}
                actions={actions}
                selection={selection}
                priority={priorityIds?.has(entry.id) ?? false}
                groupedByArtist={groupedByArtist}
                onView={onView}
              />
            ))}
            <li aria-hidden className="flex min-w-0 flex-[999_1_0] flex-col justify-end">
              <span className={LEDGE} />
              <CopyCaption title={BLANK} byline="" detail={BLANK} hidden />
            </li>
          </ul>
        </section>
      ))}
    </div>
  );
}

export function CopyCaption({
  title,
  byline,
  detail,
  hidden = false,
}: {
  title: React.ReactNode;
  byline: string;
  detail: React.ReactNode;
  hidden?: boolean;
}) {
  return (
    <span className={`${CAPTION} ${hidden ? "invisible" : ""}`}>
      <span className="truncate font-display text-sm text-paper">{title}</span>
      <span className="truncate font-data text-xs text-paper-muted">{byline || BLANK}</span>
      <span className="truncate font-data text-[0.7rem] text-paper-muted">{detail}</span>
    </span>
  );
}

function ShelfCopy({
  entry,
  actions,
  selection,
  priority,
  groupedByArtist,
  onView,
}: {
  entry: CollectionEntry;
  actions: CollectionRowActions | null;
  selection: CollectionSelectionState | null;
  priority: boolean;
  groupedByArtist: boolean;
  onView?: (entry: CollectionEntry) => void;
}) {
  const t = useTranslations("collection");
  const selecting = Boolean(selection?.active);
  const selected = selecting && selection!.selectedIds.has(entry.id);
  const title = entry.album.title || t("albumUnavailable");
  const { sticker, more, conflicts } = copyEdition(entry.format, entry.attributes);
  const format = t(`format.${entry.format}`);
  const edition = sticker ? `, ${t(`attribute.${sticker}`)}${more > 0 ? ` +${more}` : ""}` : "";
  const object = (
    <CollectionObject
      format={entry.format}
      attributes={entry.attributes}
      cover={entry.album.coverThumbUrl}
      priority={priority}
    />
  );

  return (
    <li className="group flex min-w-0 flex-auto flex-col justify-end">
      <div className={`flex flex-col items-start justify-end gap-1 pr-3 sm:pr-6 ${LEDGE}`}>
        {actions?.errorId === entry.id ? (
          <span className="w-0 min-w-full">
            <RemoveError />
          </span>
        ) : null}
        <div className={`relative ${collectionObjectWidth(entry.format)}`}>
          {selecting ? (
            // En modo selección el objeto marca la copia en vez de abrir su ficha. La casilla es el control accesible;
            // este botón solo agranda el área (fuera del orden de tabulación).
            <button
              type="button"
              tabIndex={-1}
              aria-hidden
              onClick={() => selection!.onToggle(entry.id)}
              className={`block w-full rounded-sm ${selected ? "ring-2 ring-amber" : "hover:ring-1 hover:ring-amber"}`}
            >
              {object}
            </button>
          ) : (
            <button
              type="button"
              aria-haspopup="dialog"
              aria-label={t("viewCopy", { title, details: `${format}${edition}` })}
              onClick={() => onView?.(entry)}
              className="group/copy block w-full rounded-sm"
            >
              {object}
            </button>
          )}
          {actions ? (
            <PrivateMark audience={entry.audience} className={`top-1.5 ${selecting ? "left-9" : "left-1.5"}`} />
          ) : null}
          {selecting ? (
            <input
              type="checkbox"
              checked={selected}
              onChange={() => selection!.onToggle(entry.id)}
              aria-label={t("selectEntry", { title: entry.album.title })}
              className="absolute left-1.5 top-1.5 size-5 accent-amber [@media(pointer:coarse)]:size-6"
            />
          ) : actions ? (
            <div className="absolute right-1.5 top-1.5 opacity-100 transition-opacity focus-within:opacity-100 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 [&:has([aria-expanded=true])]:opacity-100">
              <EntryMenu
                title={title}
                audience={entry.audience}
                busy={actions.busyId === entry.id}
                overlay
                onEdit={() => actions.onEdit(entry)}
                onAudienceChange={(audience) => actions.onAudienceChange(entry, audience)}
                onRemove={() => actions.onRemove(entry)}
              />
            </div>
          ) : null}
        </div>
      </div>
      <CopyCaption
        title={
          <Link href={collectionAlbumHref(entry)} className="transition-colors hover:text-amber">
            {title}
          </Link>
        }
        byline={groupedByArtist ? (entry.album.year ? String(entry.album.year) : "") : albumByline(entry.album)}
        detail={
          actions && conflicts.length > 0 ? (
            <>
              {format} ·{" "}
              <span className="text-amber sm:hidden">{t("reviewEditionShort")}</span>
              <span className="text-amber max-sm:hidden">{t("reviewEdition")}</span>
            </>
          ) : (
            format
          )
        }
      />
    </li>
  );
}
