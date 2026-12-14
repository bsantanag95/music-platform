"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { albumHref } from "@/lib/catalog-links";
import type { WantedEntry } from "@/lib/api/schemas/collection";
import type { CollectionFormat } from "@/services/collection/vocabulary";
import { CollectionSilhouette, collectionObjectWidth } from "./CollectionObject";
import { EntryMenu } from "./EntryMenu";
import { GOT_IT_BUTTON, GotItButton } from "./GotItButton";
import { BLANK, CopyCaption } from "./ShelfGrid";
import { albumByline } from "./collection-shared";
import { EditionSummary, GotItError, PrivateMark, RemoveError } from "./entry-parts";
import type { WantedRowActions } from "./WantedRows";

// Lo que falta no ocupa la repisa: una línea discontinua, con el mismo reparto de celdas que `ShelfGrid`.
const LINE = "border-b border-dashed border-paper-muted/50";
const ACTION_ROW = "flex items-start pr-3 pt-2";

// Modo "Vitrina" de lo que se busca (openspec: redesign-collection-vitrina-phase2, D4 y D5): cada variante es la
// silueta de su formato. La silueta abre su ficha; debajo, título, artista y año, formato o "Ya tienes", y "Lo
// conseguí". Sin formato, "Lo conseguí" abre la ficha con la pregunta: los cuatro botones no caben en la celda.
export function WantedGrid({
  entries,
  actions,
  onView,
}: {
  entries: WantedEntry[];
  actions: WantedRowActions;
  onView: (entry: WantedEntry, askFormat: boolean) => void;
}) {
  const t = useTranslations("collection");
  return (
    <ul className="flex flex-wrap gap-y-6">
      {entries.map((entry) => {
        const title = entry.album.title || t("albumUnavailable");
        const busy = actions.busyId === entry.id;
        const owned = entry.owned?.[0];
        const format: CollectionFormat | null = entry.format;
        return (
          <li key={entry.id} className="group flex min-w-32 flex-auto flex-col justify-end sm:min-w-44">
            <div className={`flex flex-col items-start justify-end gap-1 pr-3 sm:pr-6 ${LINE}`}>
              {actions.errorId === entry.id || actions.gotItErrorId === entry.id ? (
                <span className="w-0 min-w-full">
                  {actions.errorId === entry.id ? <RemoveError /> : <GotItError />}
                </span>
              ) : null}
              <div className={`relative ${collectionObjectWidth(format)}`}>
                <button
                  type="button"
                  aria-haspopup="dialog"
                  aria-label={t("viewWanted", {
                    title,
                    details: [
                      format ? t(`format.${format}`) : t("anyFormat"),
                      ...entry.attributes.map((attribute) => t(`attribute.${attribute}`)),
                    ].join(", "),
                  })}
                  onClick={() => onView(entry, false)}
                  className="group/copy block w-full rounded-sm"
                >
                  <CollectionSilhouette format={format} cover={entry.album.coverThumbUrl} />
                </button>
                <PrivateMark audience={entry.audience} className="left-1.5 top-1.5" />
                <div className="absolute right-1.5 top-1.5 opacity-100 transition-opacity focus-within:opacity-100 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 [&:has([aria-expanded=true])]:opacity-100">
                  <EntryMenu
                    title={title}
                    audience={entry.audience}
                    busy={busy}
                    overlay
                    onEdit={() => actions.onEdit(entry)}
                    onAudienceChange={(audience) => actions.onAudienceChange(entry, audience)}
                    onRemove={() => actions.onRemove(entry)}
                  />
                </div>
              </div>
            </div>
            <CopyCaption
              title={
                <Link
                  href={albumHref(entry.album.artistName, entry.album.title, entry.album.id)}
                  className="transition-colors hover:text-amber"
                >
                  {title}
                </Link>
              }
              byline={albumByline(entry.album)}
              detail={
                owned ? (
                  <span className="text-petrol-hover">
                    {t("alreadyHave")} <EditionSummary format={owned.format} attributes={owned.attributes} />
                    {entry.owned!.length > 1 ? ` (+${entry.owned!.length - 1})` : null}
                  </span>
                ) : format ? (
                  t(`format.${format}`)
                ) : (
                  t("anyFormat")
                )
              }
            />
            <div className={ACTION_ROW}>
              <GotItButton
                format={format}
                busy={busy}
                quiet
                onChoose={() => onView(entry, true)}
                onGotIt={(chosen) => actions.onGotIt(entry, chosen)}
              />
            </div>
          </li>
        );
      })}
      <li aria-hidden className="flex min-w-0 flex-[999_1_0] flex-col justify-end">
        <span className={LINE} />
        <CopyCaption title={BLANK} byline="" detail={BLANK} hidden />
        <span className={`${ACTION_ROW} invisible`}>
          <span className={GOT_IT_BUTTON}>{BLANK}</span>
        </span>
      </li>
    </ul>
  );
}
