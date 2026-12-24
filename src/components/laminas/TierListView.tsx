import { CoverThumb } from "@/components/catalog/CoverThumb";
import { Link } from "@/i18n/navigation";
import type { TierListDetail } from "@/lib/api/schemas/laminas";
import { albumHref, artistHref, songHref } from "@/lib/catalog-links";
import { tierBand } from "@/lib/laminas/tiers";
import { CoverHoverLabel, HOVER_LABEL_GROUP } from "./CoverHoverLabel";
import { ScoreBadge } from "./ScoreBadge";
import { TierCustomItemDetail } from "./TierCustomItemDetail";
import { TierTile } from "./TierTile";

// Vista pública de una tier list (spec tier-laminas): los siete niveles, vacíos incluidos, con el color de su tramo. Nunca la bandeja.
// Con las notas encendidas, cada disco lleva la suya como una insignia chica: tocarlo lleva a su página, así que la nota no depende de
// tocarlo.

// Artistas y músicos llevan a la página del artista; en músicos, el detalle son sus bandas. Un elemento propio no lleva a ninguna página: abre
// su ficha, con «Reportar» (add-tier-list-kinds).

interface Props {
  tierList: TierListDetail;
  tierItemsLabel: (label: string, count: number) => string;
  /** Quien mira inició sesión y no es el dueño: puede reportar un elemento propio. */
  canReport?: boolean;
}

export function TierListView({ tierList, tierItemsLabel, canReport = false }: Props) {
  // Una canción lleva a su página; un disco, a la suya; un artista o un músico, a la del artista.
  const hrefOf = (target: { id: string; title: string }) =>
    tierList.entityType === "recording"
      ? songHref(null, target.title, target.id)
      : tierList.entityType === "artist"
        ? artistHref(target.title, target.id)
        : albumHref(null, target.title, target.id);
  return (
    <div className="flex flex-col gap-1.5">
      {tierList.tiers.map((items, tier) => {
        const band = tierBand(tier);
        const label = tierList.labels[tier] ?? "";
        return (
          <div key={tier} className="flex min-h-[4.5rem] items-stretch gap-2 rounded border border-ink-border bg-ink-surface p-1.5">
            <div
              className="flex w-16 shrink-0 items-center justify-center rounded px-1 text-center font-display text-lg font-bold break-words sm:w-20 sm:text-xl"
              style={{ backgroundColor: band.background, color: band.foreground }}
            >
              {label}
            </div>
            <ul className="flex flex-1 flex-wrap content-start gap-1.5" aria-label={tierItemsLabel(label, items.length)}>
              {items.map((item) => {
                const score = tierList.showScores && item.score ? { stars: Number(item.score.stars), detailedScore: item.score.detailedScore } : null;
                if (item.custom) {
                  return (
                    <li key={item.id}>
                      <TierCustomItemDetail item={item} canReport={canReport} />
                    </li>
                  );
                }
                const detail = item.bands.length > 0 ? item.bands.join(", ") : item.target.artistName;
                return (
                  <li key={item.id}>
                    <Link
                      href={hrefOf(item.target)}
                      aria-label={detail ? `${item.target.title} — ${detail}` : item.target.title}
                      className={`${HOVER_LABEL_GROUP} block size-14 rounded sm:size-16`}
                    >
                      {item.target.coverThumbUrl ? (
                        <CoverThumb cover={item.target.coverThumbUrl} label={item.target.title} className="size-14 rounded transition-opacity group-hover/tile:opacity-80 sm:size-16" />
                      ) : (
                        <TierTile item={item} className="size-14 transition-opacity group-hover/tile:opacity-80 sm:size-16" />
                      )}
                      <CoverHoverLabel title={item.target.title} detail={detail} />
                      {score ? <ScoreBadge score={score} className="absolute right-0.5 top-0.5 px-1 py-0 text-[0.625rem]" /> : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </div>
  );
}
