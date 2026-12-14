"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/Button";
import { AudienceIcon } from "@/components/favorites/FavoriteActions";
import type { CollectionEntry } from "@/lib/api/schemas/collection";
import { CollectionObject, collectionObjectWidth } from "./CollectionObject";
import { EntryMenu } from "./EntryMenu";
import { ObjectSheet, type ObjectSheetRow } from "./ObjectSheet";
import { SHEET_LINK, albumByline, collectionAlbumHref, copyEdition, formatCollectionDate, type CollectionRowActions } from "./collection-shared";

interface CollectionCopySheetProps {
  entry: CollectionEntry;
  onClose: () => void;
  /** `null` en modo lectura (colección ajena): sin audiencia, acciones ni avisos. */
  actions: CollectionRowActions | null;
}

// Ficha de una copia (openspec: redesign-collection-vitrina-phase1, D5 y D6): el objeto en grande con su edición
// completa, la nota y la fecha de alta. Lleva el menú `⋯` de la copia: en Lomos es el único lugar donde cabe. "Editar copia" la reemplaza por la hoja de edición.
export function CollectionCopySheet({ entry, onClose, actions }: CollectionCopySheetProps) {
  const t = useTranslations("collection");
  const locale = useLocale();
  const { attributes, conflicts } = copyEdition(entry.format, entry.attributes);
  const names = (list: typeof attributes) => list.map((attribute) => t(`attribute.${attribute}`)).join(", ");

  const rows: ObjectSheetRow[] = [{ term: t("formatLabel"), value: t(`format.${entry.format}`) }];
  if (attributes.length > 0) rows.push({ term: t("editionLabel"), value: names(attributes) });
  if (entry.note) rows.push({ term: t("noteLabel"), value: entry.note, note: true });
  rows.push({ term: t("indexAdded"), value: formatCollectionDate(entry.createdAt, locale) });
  if (actions) {
    rows.push({
      term: t("audienceLabel"),
      value: (
        <span className="flex items-center gap-2">
          <AudienceIcon audience={entry.audience} />
          {t(`audience.${entry.audience}`)}
        </span>
      ),
    });
  }

  return (
    <ObjectSheet
      title={entry.album.title || t("albumUnavailable")}
      byline={albumByline(entry.album)}
      object={
        <CollectionObject
          format={entry.format}
          attributes={entry.attributes}
          cover={entry.album.coverThumbUrl}
          size="sheet"
          priority
        />
      }
      objectWidth={collectionObjectWidth(entry.format, "sheet")}
      shelved
      rows={rows}
      onClose={onClose}
      actions={
        <>
          <Button variant="ghost" onClick={onClose} className="mr-auto [@media(pointer:coarse)]:min-h-11">
            {t("closeCopy")}
          </Button>
          <Link href={collectionAlbumHref(entry)} className={SHEET_LINK}>
            {t("viewAlbum")}
          </Link>
          {actions ? (
            // En un teléfono los dos bajan juntos a una segunda línea.
            <div className="flex items-center gap-1 max-sm:ml-auto">
              <Button
                variant="secondary"
                onClick={() => {
                  onClose();
                  actions.onEdit(entry);
                }}
                className="[@media(pointer:coarse)]:min-h-11"
              >
                {t("editCopyTitle")}
              </Button>
              <EntryMenu
                title={entry.album.title || t("albumUnavailable")}
                audience={entry.audience}
                busy={actions.busyId === entry.id}
                dropUp
                onEdit={() => {
                  onClose();
                  actions.onEdit(entry);
                }}
                onAudienceChange={(audience) => actions.onAudienceChange(entry, audience)}
                onRemove={() => {
                  onClose();
                  actions.onRemove(entry);
                }}
              />
            </div>
          ) : null}
        </>
      }
    >
      {actions && conflicts.length > 0 ? (
        <p className="rounded-md border border-amber/40 px-3 py-2 font-data text-xs text-paper">
          <span className="text-amber">{t("reviewEdition")}</span>:{" "}
          {t("reviewEditionDetail", {
            attributes: names(conflicts),
            count: conflicts.length,
            format: t(`format.${entry.format}`),
          })}
        </p>
      ) : null}
    </ObjectSheet>
  );
}
