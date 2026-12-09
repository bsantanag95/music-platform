"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { albumHref } from "@/lib/catalog-links";
import { communityTierIndex, communityTierScore, DEFAULT_TIER_LABELS, tierBand } from "@/lib/laminas/tiers";
import { formatStars } from "@/components/album/album-format";
import type { ArtistDiscographyItem } from "@/services/catalog/artist-discography-view";
import { COMMUNITY_MIN_COUNT } from "@/services/catalog/album-community-shared";
import { DiscCover } from "./DiscCover";

// Vista «Tier» de la discografía (openspec: add-artist-community-tiers, spec artist-community-tier): los discos de la sección
// en S–F según la media de estrellas de la comunidad, la misma que muestra la columna Media. Se calcula en cada carga; no es una
// tier list de autor (esas tienen dueño y son una foto), por eso lleva su propio encabezado y aclaración.

interface Placed {
  item: ArtistDiscographyItem;
  score: number;
}

/** Discos por nivel (puntaje descendente, luego año ascendente, sin año al final) y los que no llegan al umbral. */
export function arrangeCommunityTier(items: ArtistDiscographyItem[]): { tiers: ArtistDiscographyItem[][]; unranked: ArtistDiscographyItem[] } {
  const tiers: Placed[][] = DEFAULT_TIER_LABELS.map(() => []);
  const unranked: ArtistDiscographyItem[] = [];
  for (const item of items) {
    const tier = communityTierIndex(item.community.average);
    const score = communityTierScore(item.community.average);
    if (tier === null || score === null) unranked.push(item);
    else tiers[tier]!.push({ item, score });
  }
  const byScoreThenYear = (a: Placed, b: Placed) =>
    b.score - a.score || (a.item.year ?? Number.POSITIVE_INFINITY) - (b.item.year ?? Number.POSITIVE_INFINITY);
  return { tiers: tiers.map((placed) => placed.sort(byScoreThenYear).map(({ item }) => item)), unranked };
}

export function ArtistDiscographyTier({
  artistName,
  items,
  showEpBadge,
  isDimmed,
  emptyCta,
}: {
  artistName: string;
  items: ArtistDiscographyItem[];
  /** En Principal, los EP llevan su etiqueta: la vista mezcla álbumes y EP en los mismos niveles. */
  showEpBadge: boolean;
  /** El filtro personal atenúa el disco sin moverlo. */
  isDimmed: (id: string) => boolean;
  /** «Arma la tuya» del estado vacío, resuelto en el servidor según la sesión. */
  emptyCta?: React.ReactNode;
}) {
  const t = useTranslations("catalog.artist.discography.tier");
  const locale = useLocale();
  const { tiers, unranked } = arrangeCommunityTier(items);
  const anyRanked = tiers.some((tier) => tier.length > 0);

  const discLabel = (item: ArtistDiscographyItem) =>
    item.community.average !== null
      ? t("discLabel", { title: item.title, average: formatStars(item.community.average, locale), count: item.community.count })
      : t("discLabelFew", { title: item.title, count: item.community.count });

  const disc = (item: ArtistDiscographyItem) => {
    const label = discLabel(item);
    return (
      <li key={item.id} className={`transition-opacity ${isDimmed(item.id) ? "opacity-35 hover:opacity-100 focus-within:opacity-100" : ""}`}>
        <Link
          href={albumHref(item.primaryArtist?.name ?? (artistName || null), item.title, item.id)}
          title={label}
          aria-label={label}
          className="relative block size-14 rounded transition-opacity hover:opacity-80 sm:size-16"
        >
          <DiscCover item={item} className="size-14 rounded sm:size-16" titleTile />
          {showEpBadge && item.isEp && (
            <span className="absolute bottom-0.5 left-0.5 rounded bg-ink/85 px-1 font-data text-[0.625rem] text-paper">{t("ep")}</span>
          )}
        </Link>
      </li>
    );
  };

  return (
    <section aria-labelledby="community-tier-heading" className="flex flex-col gap-3">
      <header className="flex flex-col gap-1">
        <h3 id="community-tier-heading" className="font-display text-lg text-paper sm:text-xl">
          {t("heading")}
        </h3>
        <p className="font-body text-sm text-paper-muted">{t("note", { min: COMMUNITY_MIN_COUNT })}</p>
      </header>

      {anyRanked ? (
        <div className="flex flex-col gap-1.5">
          {tiers.map((tierItems, tier) => {
            const band = tierBand(tier);
            const letter = DEFAULT_TIER_LABELS[tier]!;
            const empty = tierItems.length === 0;
            return (
              <div
                key={letter}
                data-tier={letter}
                className={`flex items-stretch gap-2 rounded border border-ink-border bg-ink-surface p-1.5 ${empty ? "min-h-8" : "min-h-[4.5rem]"}`}
              >
                <div
                  aria-hidden="true"
                  className={`flex w-12 shrink-0 items-center justify-center rounded font-display font-bold sm:w-16 ${empty ? "text-sm" : "text-lg sm:text-xl"}`}
                  style={{ backgroundColor: band.background, color: band.foreground }}
                >
                  {letter}
                </div>
                <ul
                  aria-label={t("levelLabel", { label: letter, min: band.min, max: band.max, count: tierItems.length })}
                  className="flex flex-1 flex-wrap content-start items-center gap-1.5"
                >
                  {tierItems.map(disc)}
                </ul>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="flex flex-col gap-3 rounded border border-ink-border bg-ink-surface p-4">
          <p className="font-body text-sm text-paper">{t("empty")}</p>
          {emptyCta}
        </div>
      )}

      {unranked.length > 0 && (
        <details className="group rounded border border-ink-border p-2">
          <summary className="cursor-pointer font-data text-xs text-paper-muted hover:text-paper">
            {t("fewVotes", { count: unranked.length })}
          </summary>
          <ul className="mt-2 flex flex-wrap gap-1.5">{unranked.map(disc)}</ul>
        </details>
      )}
    </section>
  );
}
