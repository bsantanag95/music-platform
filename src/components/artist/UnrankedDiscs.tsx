"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { NamedContent } from "@/components/ui/NamedContent";
import { AlbumQuickActions } from "@/components/catalog/AlbumQuickActions";
import { Link, useRouter } from "@/i18n/navigation";
import { albumHref } from "@/lib/catalog-links";
import { COMMUNITY_MIN_COUNT } from "@/services/catalog/album-community-shared";
import type { ArtistDiscographyItem } from "@/services/catalog/artist-discography-view";
import { DiscCover } from "./DiscCover";

// Discos sin nivel de la comunidad (openspec: redesign-artist-community-board, spec artist-community-tier): cuántas valoraciones llevan de
// las necesarias y el menú «…» para valorarlos sin salir del artista. El conteo, la nota y el nivel los decide el servidor: al terminar de
// valorar se refresca la página en vez de sumar en el cliente.

/** Discos a la vista; el resto va en un desplegable. */
export const UNRANKED_SHOWN = 12;

export function UnrankedDiscs({
  artistName,
  items,
  signedIn,
  compact,
}: {
  artistName: string;
  items: ArtistDiscographyItem[];
  signedIn: boolean;
  /** Con niveles arriba: carátulas más chicas y sin título (está en la etiqueta y el tooltip). */
  compact: boolean;
}) {
  const t = useTranslations("catalog.artist.discography.tier");
  const router = useRouter();
  const [openId, setOpenId] = useState<string | null>(null);
  const grid = compact
    ? "grid grid-cols-4 gap-x-3 gap-y-4 sm:grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))]"
    : "grid grid-cols-3 gap-x-3 gap-y-5 sm:grid-cols-[repeat(auto-fill,minmax(7rem,1fr))] sm:gap-x-4";

  const tile = (item: ArtistDiscographyItem) => {
    const open = openId === item.id;
    const label = t("progressLabel", { title: item.title, count: item.community.count, min: COMMUNITY_MIN_COUNT });
    return (
      <li key={item.id} className="relative min-w-0">
        <Link
          href={albumHref(item.primaryArtist?.name ?? (artistName || null), item.title, item.id)}
          title={label}
          className="group/disc flex flex-col gap-1.5"
        >
          <NamedContent name={label}>
            <span className="relative block">
              <DiscCover item={item} className="aspect-square w-full rounded transition-opacity group-hover/disc:opacity-80" titleTile badged={item.isEp} />
              {item.isEp && (
                <span className="absolute left-1 top-1 rounded bg-ink/85 px-1 font-data text-[0.625rem] text-paper">{t("ep")}</span>
              )}
            </span>
            <span aria-hidden="true" className="flex gap-0.5">
              {Array.from({ length: COMMUNITY_MIN_COUNT }, (_, step) => (
                <span key={step} className={`h-1 flex-1 rounded-full ${step < item.community.count ? "bg-paper" : "bg-ink-border"}`} />
              ))}
            </span>
            {!compact && (
              <span className="line-clamp-2 font-display text-sm leading-tight text-paper transition-colors group-hover/disc:text-amber">{item.title}</span>
            )}
            <span className="font-data text-xs text-paper-muted">{t("progress", { count: item.community.count, min: COMMUNITY_MIN_COUNT })}</span>
          </NamedContent>
        </Link>
        {/* Fuera del enlace (no se anidan controles) y siempre visible: valorar es lo que falta aquí. */}
        <AlbumQuickActions
          item={item}
          authenticated={signedIn}
          open={open}
          onOpenChange={(next) => setOpenId(next ? item.id : null)}
          onRatingSettled={() => router.refresh()}
          variant="cover"
          className="!absolute right-1 top-1"
        />
      </li>
    );
  };

  const rest = items.slice(UNRANKED_SHOWN);
  return (
    <div data-menu-bounds className="flex flex-col gap-4">
      <ul className={grid}>{items.slice(0, UNRANKED_SHOWN).map(tile)}</ul>
      {rest.length > 0 && (
        <details>
          <summary className="cursor-pointer py-1 font-data text-xs text-paper-muted hover:text-paper">{t("more", { count: rest.length })}</summary>
          <ul className={`mt-3 ${grid}`}>{rest.map(tile)}</ul>
        </details>
      )}
    </div>
  );
}
