"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/Button";
import { AudienceIcon } from "@/components/favorites/FavoriteActions";
import { albumHref } from "@/lib/catalog-links";
import type { WantedEntry } from "@/lib/api/schemas/collection";
import type { CollectionFormat } from "@/services/collection/vocabulary";
import { CollectionSilhouette, collectionObjectWidth } from "./CollectionObject";
import { GotItButton } from "./GotItButton";
import { ObjectSheet, type ObjectSheetRow } from "./ObjectSheet";
import { SHEET_LINK, albumByline, formatCollectionDate } from "./collection-shared";
import { EditionSummary } from "./entry-parts";

interface WantedSheetProps {
  entry: WantedEntry;
  /** Se abrió desde "Lo conseguí" de una variante sin formato: la pregunta ya está a la vista. */
  askFormat: boolean;
  onClose: () => void;
  onEdit: (entry: WantedEntry) => void;
  onGotIt: (entry: WantedEntry, format: CollectionFormat) => void;
}

// Ficha de lo que se busca (openspec: redesign-collection-vitrina-phase2, D5): la silueta en grande, la variante
// completa, las copias del mismo álbum que ya se tienen y "Lo conseguí".
export function WantedSheet({ entry, askFormat, onClose, onEdit, onGotIt }: WantedSheetProps) {
  const t = useTranslations("collection");
  const locale = useLocale();
  const owned = entry.owned ?? [];

  const rows: ObjectSheetRow[] = [
    { term: t("formatLabel"), value: entry.format ? t(`format.${entry.format}`) : t("anyFormat") },
    {
      term: t("editionLabel"),
      value:
        entry.attributes.length > 0
          ? entry.attributes.map((attribute) => t(`attribute.${attribute}`)).join(", ")
          : t("anyEdition"),
    },
  ];
  if (owned.length > 0) {
    rows.push({
      term: t("ownedLabel"),
      value: (
        <ul className="flex flex-col gap-0.5">
          {owned.map((copy, index) => (
            <li key={index}>
              <EditionSummary format={copy.format} attributes={copy.attributes} />
            </li>
          ))}
        </ul>
      ),
    });
  }
  if (entry.note) rows.push({ term: t("noteLabel"), value: entry.note, note: true });
  rows.push(
    { term: t("indexAdded"), value: formatCollectionDate(entry.createdAt, locale) },
    {
      term: t("audienceLabel"),
      value: (
        <span className="flex items-center gap-2">
          <AudienceIcon audience={entry.audience} />
          {t(`audience.${entry.audience}`)}
        </span>
      ),
    },
  );

  return (
    <ObjectSheet
      title={entry.album.title || t("albumUnavailable")}
      byline={albumByline(entry.album)}
      object={<CollectionSilhouette format={entry.format} cover={entry.album.coverThumbUrl} size="sheet" />}
      objectWidth={collectionObjectWidth(entry.format, "sheet")}
      shelved={false}
      rows={rows}
      onClose={onClose}
      actions={
        <>
          <Button variant="ghost" onClick={onClose} className="mr-auto [@media(pointer:coarse)]:min-h-11">
            {t("closeCopy")}
          </Button>
          <Link
            href={albumHref(entry.album.artistName, entry.album.title, entry.album.id)}
            className={SHEET_LINK}
          >
            {t("viewAlbum")}
          </Link>
          <Button variant="secondary" onClick={() => onEdit(entry)} className="[@media(pointer:coarse)]:min-h-11">
            {t("editWantedAction")}
          </Button>
        </>
      }
    >
      <div className="flex">
        <GotItButton
          format={entry.format}
          busy={false}
          defaultChoosing={askFormat}
          onGotIt={(format) => onGotIt(entry, format)}
        />
      </div>
    </ObjectSheet>
  );
}
