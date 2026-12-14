"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { AudienceIcon } from "@/components/favorites/FavoriteActions";
import type { CollectionEntry } from "@/lib/api/schemas/collection";
import { CollectionObject, collectionObjectWidth } from "./CollectionObject";
import { albumByline, collectionAlbumHref, copyEdition, formatCollectionDate } from "./collection-shared";

interface CollectionCopySheetProps {
  entry: CollectionEntry;
  onClose: () => void;
  /** `null` en modo lectura (colección ajena): sin audiencia, edición ni avisos. */
  onEdit: ((entry: CollectionEntry) => void) | null;
}

// Ficha de una copia (openspec: redesign-collection-vitrina-phase1, D5 y D6): el objeto en grande con su edición
// completa, la nota y la fecha de alta. "Editar copia" la reemplaza por la hoja de edición.
export function CollectionCopySheet({ entry, onClose, onEdit }: CollectionCopySheetProps) {
  const t = useTranslations("collection");
  const locale = useLocale();
  const { attributes, conflicts } = copyEdition(entry.format, entry.attributes);
  const byline = albumByline(entry.album);
  const names = (list: typeof attributes) => list.map((attribute) => t(`attribute.${attribute}`)).join(", ");
  const term = "pt-0.5 font-data text-xs text-paper-muted";
  const value = "min-w-0 break-words font-display text-sm text-paper";

  return (
    <Dialog open title={entry.album.title || t("albumUnavailable")} onClose={onClose} size="sheet">
      {byline ? <p className="-mt-3 font-data text-xs text-paper-muted">{byline}</p> : null}
      <div className="border-b-8 border-copy-shelf pt-2">
        <div className={collectionObjectWidth(entry.format, "sheet")}>
          <CollectionObject
            format={entry.format}
            attributes={entry.attributes}
            cover={entry.album.coverThumbUrl}
            size="sheet"
            priority
          />
        </div>
      </div>
      <dl className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-x-3 gap-y-2.5">
        <dt className={term}>{t("formatLabel")}</dt>
        <dd className={value}>{t(`format.${entry.format}`)}</dd>
        {attributes.length > 0 ? (
          <>
            <dt className={term}>{t("editionLabel")}</dt>
            <dd className={value}>{names(attributes)}</dd>
          </>
        ) : null}
        {entry.note ? (
          <>
            <dt className={term}>{t("noteLabel")}</dt>
            <dd className="min-w-0 break-words font-body text-sm italic text-paper">{entry.note}</dd>
          </>
        ) : null}
        <dt className={term}>{t("indexAdded")}</dt>
        <dd className={value}>{formatCollectionDate(entry.createdAt, locale)}</dd>
        {onEdit ? (
          <>
            <dt className={term}>{t("audienceLabel")}</dt>
            <dd className={`${value} flex items-center gap-2`}>
              <AudienceIcon audience={entry.audience} />
              {t(`audience.${entry.audience}`)}
            </dd>
          </>
        ) : null}
      </dl>
      {onEdit && conflicts.length > 0 ? (
        <p className="rounded-md border border-amber/40 px-3 py-2 font-data text-xs text-paper">
          <span className="text-amber">{t("reviewEdition")}</span>:{" "}
          {t("reviewEditionDetail", {
            attributes: names(conflicts),
            count: conflicts.length,
            format: t(`format.${entry.format}`),
          })}
        </p>
      ) : null}
      <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-ink-border pt-4">
        <Button variant="ghost" onClick={onClose} className="mr-auto [@media(pointer:coarse)]:min-h-11">
          {t("closeCopy")}
        </Button>
        <Link
          href={collectionAlbumHref(entry)}
          className="inline-flex items-center rounded-md border border-ink-border bg-ink-surface px-4 py-2 font-display text-sm font-medium text-paper transition-colors hover:border-amber [@media(pointer:coarse)]:min-h-11"
        >
          {t("viewAlbum")}
        </Link>
        {onEdit ? (
          <Button variant="secondary" onClick={() => onEdit(entry)} className="[@media(pointer:coarse)]:min-h-11">
            {t("editCopyTitle")}
          </Button>
        ) : null}
      </div>
    </Dialog>
  );
}
