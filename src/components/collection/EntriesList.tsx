"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { CoverThumb } from "@/components/catalog/CoverThumb";
import type { CollectionEntry } from "@/lib/api/schemas/collection";
import { CollectionGroupHeading } from "./CollectionGroupHeading";
import { EntryMenu } from "./EntryMenu";
import { RemoveError } from "./entry-parts";
import {
  collectionAlbumHref,
  collectionArtistHref,
  copyEdition,
  formatCollectionDate,
  type CollectionGroup,
  type CollectionRowActions,
  type CollectionSelectionState,
} from "./collection-shared";

interface EntriesListProps {
  groups: CollectionGroup[];
  actions: CollectionRowActions | null;
  selection: CollectionSelectionState | null;
  /** Entradas cuyas carátulas cargan con prioridad (las primeras). */
  priorityIds?: Set<string>;
  /** Las secciones son artistas: la columna Artista sobra. */
  groupedByArtist?: boolean;
}

// Modo "Lista" (openspec: redesign-collection-vitrina-phase3, D9): reúne la Lista detallada y el Índice en una tabla por
// sección, con miniatura, álbum (año y nota), artista, formato, edición, fecha de alta y acciones. Bajo `md` todo lo del
// medio pasa bajo el título.
export function EntriesList({ groups, actions, selection, priorityIds, groupedByArtist = false }: EntriesListProps) {
  const t = useTranslations("collection");
  const head = "px-2 py-2 text-left font-normal max-md:sr-only";

  return (
    <div className="flex flex-col gap-8">
      {groups.map((group) => (
        <section key={group.key} className="flex flex-col gap-1">
          <CollectionGroupHeading group={group} />
          <table className="w-full border-collapse font-data text-sm">
            <thead className="text-[0.7rem] text-paper-muted">
              <tr>
                {selection?.active ? (
                  <th scope="col" className="w-9 py-2">
                    <span className="sr-only">{t("selectMode")}</span>
                  </th>
                ) : null}
                <th scope="col" className={`${head} pl-0`}>
                  {t("indexAlbum")}
                </th>
                {!groupedByArtist ? (
                  <th scope="col" className={`${head} max-md:hidden`}>
                    {t("indexArtist")}
                  </th>
                ) : null}
                <th scope="col" className={`${head} max-md:hidden`}>
                  {t("formatLabel")}
                </th>
                <th scope="col" className={`${head} max-md:hidden`}>
                  {t("editionLabel")}
                </th>
                <th scope="col" className={`${head} text-right max-md:hidden`}>
                  {t("indexAdded")}
                </th>
                {actions && !selection?.active ? (
                  <th scope="col" className="px-0 py-2">
                    <span className="sr-only">{t("indexActions")}</span>
                  </th>
                ) : null}
              </tr>
            </thead>
            <tbody>
              {group.entries.map((entry) => (
                <EntryRow
                  key={entry.id}
                  entry={entry}
                  actions={actions}
                  selection={selection}
                  priority={priorityIds?.has(entry.id) ?? false}
                  groupedByArtist={groupedByArtist}
                />
              ))}
            </tbody>
          </table>
        </section>
      ))}
    </div>
  );
}

function EntryRow({
  entry,
  actions,
  selection,
  priority,
  groupedByArtist,
}: {
  entry: CollectionEntry;
  actions: CollectionRowActions | null;
  selection: CollectionSelectionState | null;
  priority: boolean;
  groupedByArtist: boolean;
}) {
  const t = useTranslations("collection");
  const locale = useLocale();
  const { album } = entry;
  const title = album.title || t("albumUnavailable");
  const selecting = Boolean(selection?.active);
  const selected = selecting && selection!.selectedIds.has(entry.id);
  const { attributes, conflicts } = copyEdition(entry.format, entry.attributes);
  const format = t(`format.${entry.format}`);
  const edition = attributes.map((attribute) => t(`attribute.${attribute}`)).join(" · ");
  const review = actions && conflicts.length > 0 ? <span className="text-amber">{t("reviewEdition")}</span> : null;
  const added = formatCollectionDate(entry.createdAt, locale);
  const artistHref = collectionArtistHref(entry);
  const artist = !album.artistName ? null : artistHref ? (
    <Link href={artistHref} className="transition-colors hover:text-paper">
      {album.artistName}
    </Link>
  ) : (
    album.artistName
  );
  const cover = <CoverThumb cover={album.coverThumbUrl} label="" className="size-11" priority={priority} />;

  return (
    <tr className={`border-t border-ink-border align-middle ${selected ? "bg-amber/5" : ""}`}>
      {selecting ? (
        <td className="w-9 py-2 pr-2">
          <input
            type="checkbox"
            checked={selected}
            onChange={() => selection!.onToggle(entry.id)}
            aria-label={t("selectEntry", { title })}
            className="block size-4 accent-amber [@media(pointer:coarse)]:size-6"
          />
        </td>
      ) : null}
      <td className="py-2 pr-2">
        <div className="flex items-center gap-3">
          {selecting ? (
            // En modo selección la carátula marca la copia; la casilla es el control accesible.
            <button
              type="button"
              tabIndex={-1}
              aria-hidden
              onClick={() => selection!.onToggle(entry.id)}
              className={`shrink-0 overflow-hidden rounded ${selected ? "ring-2 ring-amber" : ""}`}
            >
              {cover}
            </button>
          ) : (
            <Link
              href={collectionAlbumHref(entry)}
              tabIndex={-1}
              aria-hidden
              className="shrink-0 self-start overflow-hidden rounded"
            >
              {cover}
            </Link>
          )}
          <div className="flex min-w-0 flex-col gap-0.5">
            <p className="text-paper-muted">
              <Link
                href={collectionAlbumHref(entry)}
                className="break-words font-display text-base text-paper transition-colors hover:text-amber"
              >
                {title}
              </Link>
              {album.year ? <span className="ml-2 text-xs">{album.year}</span> : null}
            </p>
            <div className="flex flex-col gap-0.5 text-xs text-paper-muted md:hidden">
              {!groupedByArtist && artist ? <span>{artist}</span> : null}
              <span>
                <span className="text-paper">{format}</span>
                {edition ? ` · ${edition}` : null}
                {review ? <> · {review}</> : null}
              </span>
              <span>{t("addedOn", { date: added })}</span>
            </div>
            {entry.note ? <p className="font-body text-sm italic text-paper-muted">{entry.note}</p> : null}
            {actions?.errorId === entry.id ? <RemoveError /> : null}
          </div>
        </div>
      </td>
      {!groupedByArtist ? <td className="px-2 py-2 text-paper-muted max-md:hidden">{artist}</td> : null}
      <td className="px-2 py-2 text-paper max-md:hidden">{format}</td>
      <td className="px-2 py-2 text-xs text-paper-muted max-md:hidden">
        {edition || (review ? null : "—")}
        {edition && review ? " · " : null}
        {review}
      </td>
      <td className="whitespace-nowrap px-2 py-2 text-right text-xs text-paper-muted max-md:hidden">{added}</td>
      {actions && !selecting ? (
        <td className="w-px py-2">
          <div className="flex justify-end">
            <EntryMenu
              title={title}
              audience={entry.audience}
              busy={actions.busyId === entry.id}
              showBadge
              onEdit={() => actions.onEdit(entry)}
              onAudienceChange={(audience) => actions.onAudienceChange(entry, audience)}
              onRemove={() => actions.onRemove(entry)}
            />
          </div>
        </td>
      ) : null}
    </tr>
  );
}
