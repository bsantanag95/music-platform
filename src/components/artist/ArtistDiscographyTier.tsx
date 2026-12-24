import { useTranslations } from "next-intl";
import { CommunityScoreBadge } from "@/components/ratings/CommunityScoreBadge";
import { Link } from "@/i18n/navigation";
import { albumHref } from "@/lib/catalog-links";
import { DEFAULT_TIER_LABELS, tierBand } from "@/lib/laminas/tiers";
import { COMMUNITY_MIN_COUNT } from "@/services/catalog/album-community-shared";
import type { ArtistDiscographyItem } from "@/services/catalog/artist-discography-view";
import { DiscCover } from "./DiscCover";
import { UnrankedDiscs } from "./UnrankedDiscs";
import type { ArrangedCommunityTier } from "./community-tier-items";
import { CoverHoverLabel, HOVER_LABEL_GROUP } from "@/components/laminas/CoverHoverLabel";

// Tier de la comunidad del artista (openspec: add-artist-community-tiers, redesign-artist-community-board; spec artist-community-tier),
// en la sección Comunidad: los discos de Principal en S–F según su nota de la comunidad 1–100, a la vista sobre cada carátula. Debajo,
// los que no llegan a 5 valoraciones, con cuántas llevan y su menú para valorarlos. Se calcula en cada carga; no es una tier list de
// autor (esas tienen dueño y son una foto), por eso lleva su propio encabezado y aclaración.

export function ArtistDiscographyTier({
  artistName,
  arranged: { tiers, shownTiers, unranked, rankedCount },
  signedIn,
}: {
  artistName: string;
  arranged: ArrangedCommunityTier;
  signedIn: boolean;
}) {
  const t = useTranslations("catalog.artist.discography.tier");
  const anyRanked = rankedCount > 0;

  const disc = (item: ArtistDiscographyItem) => {
    const label = t("discLabel", { title: item.title, score: item.community.score!, count: item.community.count });
    return (
      <li key={item.id}>
        <Link
          href={albumHref(item.primaryArtist?.name ?? (artistName || null), item.title, item.id)}
          aria-label={label}
          className={`${HOVER_LABEL_GROUP} block size-16 rounded sm:size-20`}
        >
          <DiscCover item={item} className="size-16 rounded transition-opacity group-hover/tile:opacity-80 sm:size-20" titleTile />
          {/* Solo el título: es de un solo artista, y la nota ya está a la vista (add-tier-list-titles). */}
          <CoverHoverLabel title={item.title} />
          {item.isEp && (
            <span className="absolute left-0.5 top-0.5 rounded bg-ink/85 px-1 font-data text-[0.625rem] text-paper">{t("ep")}</span>
          )}
          <CommunityScoreBadge
            score={item.community.score}
            count={item.community.count}
            size="sm"
            className="absolute bottom-1 right-1 !bg-ink/90"
          />
        </Link>
      </li>
    );
  };

  return (
    <section aria-labelledby="community-tier-heading" className="flex min-w-0 flex-col gap-4">
      <header className="flex flex-col gap-1">
        <h3 id="community-tier-heading" className="font-display text-lg text-paper sm:text-xl">
          {t(anyRanked ? "heading" : "emptyHeading")}
        </h3>
        <p className="max-w-[64ch] font-body text-sm text-paper-muted">{t(anyRanked ? "note" : "emptyNote", { min: COMMUNITY_MIN_COUNT })}</p>
      </header>

      {anyRanked && (
        <div className="flex flex-col gap-1">
          {tiers.slice(0, shownTiers).map((tierItems, tier) => {
            const band = tierBand(tier);
            const letter = DEFAULT_TIER_LABELS[tier]!;
            const empty = tierItems.length === 0;
            return (
              <div
                key={letter}
                data-tier={letter}
                className={`flex items-stretch gap-2 rounded bg-ink-surface p-1.5 sm:gap-3 ${empty ? "min-h-8" : ""}`}
              >
                <div
                  aria-hidden="true"
                  className={`flex w-10 shrink-0 items-center justify-center rounded font-display font-bold sm:w-14 ${empty ? "text-sm" : "text-lg sm:text-xl"}`}
                  style={{ backgroundColor: band.background, color: band.foreground }}
                >
                  {letter}
                </div>
                <ul
                  aria-label={t("levelLabel", { label: letter, min: band.min, max: band.max, count: tierItems.length })}
                  className="flex flex-1 flex-wrap content-start items-center gap-2"
                >
                  {tierItems.map(disc)}
                </ul>
              </div>
            );
          })}
          {shownTiers < tiers.length && (
            <p data-testid="empty-tiers" className="mt-1.5 flex flex-wrap items-center gap-1.5 font-data text-xs text-paper-muted">
              {DEFAULT_TIER_LABELS.slice(shownTiers).map((letter, index) => {
                const band = tierBand(shownTiers + index);
                return (
                  <span
                    key={letter}
                    className="flex h-5 w-6 items-center justify-center rounded font-display font-bold"
                    style={{ backgroundColor: band.background, color: band.foreground }}
                  >
                    {letter}
                  </span>
                );
              })}
              <span className="ml-1">{t("emptyLevels")}</span>
            </p>
          )}
        </div>
      )}

      {unranked.length > 0 && (
        <div className={`flex flex-col gap-3 ${anyRanked ? "pt-3" : ""}`}>
          {anyRanked && (
            <header className="flex flex-col gap-1">
              <h4 className="font-display text-base text-paper">{t("waitingHeading")}</h4>
              <p className="font-body text-sm text-paper-muted">{t("waitingNote", { min: COMMUNITY_MIN_COUNT })}</p>
            </header>
          )}
          <UnrankedDiscs artistName={artistName} items={unranked} signedIn={signedIn} compact={anyRanked} />
        </div>
      )}
    </section>
  );
}
