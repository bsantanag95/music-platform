"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { CoverThumb } from "@/components/catalog/CoverThumb";
import { albumHref, artistHref } from "@/lib/catalog-links";
import type { WantedEntry } from "@/lib/api/schemas/collection";
import type { DiaryAudience } from "@/lib/api/schemas/common";
import type { CollectionFormat } from "@/services/collection/vocabulary";
import { EntryMenu } from "./EntryMenu";
import { GotItButton } from "./GotItButton";
import { formatCollectionDate } from "./collection-shared";
import { EditionSummary, GotItError, RemoveError } from "./entry-parts";

/** Acciones de una variante buscada, comunes a las siluetas (`WantedGrid`) y a las filas. */
export interface WantedRowActions {
  busyId: string | null;
  /** Variante cuyo último intento de quitar falló. */
  errorId: string | null;
  /** Variante cuyo último "Lo conseguí" falló. */
  gotItErrorId: string | null;
  onEdit: (entry: WantedEntry) => void;
  onRemove: (entry: WantedEntry) => void;
  onAudienceChange: (entry: WantedEntry, audience: DiaryAudience) => void;
  onGotIt: (entry: WantedEntry, format: CollectionFormat) => void;
}

// Lo que se busca en Lista detallada e Índice (openspec: redesign-collection-views): filas compactas con "Buscas: …",
// "Ya tienes: …" cuando el álbum ya está en la colección, "Lo conseguí" y el mismo menú `⋯` que una copia.
export function WantedRows({ entries, actions }: { entries: WantedEntry[]; actions: WantedRowActions }) {
  const t = useTranslations("collection");
  const locale = useLocale();
  return (
    <ul className="flex flex-col divide-y divide-ink-border border-y border-ink-border">
      {entries.map((entry) => {
        const title = entry.album.title || t("albumUnavailable");
        const href = albumHref(entry.album.artistName, entry.album.title, entry.album.id);
        const busy = actions.busyId === entry.id;
        const owned = entry.owned ?? [];
        return (
          <li key={entry.id} className="flex flex-wrap items-start gap-x-3 gap-y-2 py-3 sm:flex-nowrap">
            <Link href={href} tabIndex={-1} aria-hidden className="shrink-0 overflow-hidden rounded">
              <CoverThumb
                cover={entry.album.coverThumbUrl}
                label=""
                className="size-12"
              />
            </Link>
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <div className="flex flex-wrap items-baseline gap-x-2">
                <Link href={href} className="font-display text-base text-paper transition-colors hover:text-amber">
                  {title}
                </Link>
                {entry.album.artistName ? (
                  entry.album.artistId ? (
                    <Link
                      href={artistHref(entry.album.artistName ?? "", entry.album.artistId)}
                      className="font-data text-xs text-paper-muted transition-colors hover:text-paper"
                    >
                      {entry.album.artistName}
                    </Link>
                  ) : (
                    <span className="font-data text-xs text-paper-muted">{entry.album.artistName}</span>
                  )
                ) : null}
                {entry.album.year ? (
                  <span className="font-data text-xs text-paper-muted">{entry.album.year}</span>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 font-data text-[0.7rem]">
                <span className="text-paper-muted">{t("lookingFor")}</span>
                {/* "Cualquier formato" no es un dato de la variante: va como texto secundario, sin caja. */}
                {entry.format ? (
                  <span className="rounded border border-ink-border px-1.5 py-0.5 text-paper">
                    {t(`format.${entry.format}`)}
                  </span>
                ) : (
                  <span className="text-paper-muted">{t("anyFormat")}</span>
                )}
                {entry.attributes.map((attribute) => (
                  <span key={attribute} className="rounded border border-ink-border px-1.5 py-0.5 text-paper-muted">
                    {t(`attribute.${attribute}`)}
                  </span>
                ))}
                {owned[0] ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-petrol/50 px-2 py-0.5 text-petrol-hover">
                    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden className="size-3">
                      <path d="M3.5 8.5 6.5 11.5 12.5 4.5" />
                    </svg>
                    {t("alreadyHave")} <EditionSummary format={owned[0].format} attributes={owned[0].attributes} />
                    {owned.length > 1 ? ` (+${owned.length - 1})` : null}
                  </span>
                ) : null}
              </div>

              {entry.note ? <p className="font-body text-sm italic text-paper-muted">{entry.note}</p> : null}
              {actions.errorId === entry.id ? <RemoveError /> : null}
              {actions.gotItErrorId === entry.id ? <GotItError /> : null}
            </div>

            <div className="flex w-full items-center gap-2 sm:w-auto">
              <time dateTime={entry.createdAt} className="font-data text-[0.7rem] text-paper-muted">
                {formatCollectionDate(entry.createdAt, locale)}
              </time>
              <GotItButton format={entry.format} busy={busy} onGotIt={(format) => actions.onGotIt(entry, format)} />
              <EntryMenu
                title={title}
                audience={entry.audience}
                busy={busy}
                showBadge
                onEdit={() => actions.onEdit(entry)}
                onAudienceChange={(audience) => actions.onAudienceChange(entry, audience)}
                onRemove={() => actions.onRemove(entry)}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
