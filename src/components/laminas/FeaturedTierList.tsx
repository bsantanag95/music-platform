import { useTranslations } from "next-intl";
import { CoverThumb } from "@/components/catalog/CoverThumb";
import { UserAvatar } from "@/components/social/UserAvatar";
import { Link } from "@/i18n/navigation";
import { tierBand } from "@/lib/laminas/tiers";
import type { ArtistTierListSummary } from "@/services/laminas/artist-tier-lists";

// Tier list destacada de la pestaña de Listas (openspec: split-play-hub-phase1, spec community-tier-lists): la misma información que la
// tarjeta, con más niveles y más carátulas. Las que no entran en la fila de su nivel se recortan enteras, nunca a la mitad.

export function FeaturedTierList({ tierList }: { tierList: ArtistTierListSummary }) {
  const t = useTranslations("laminas");
  const owner = tierList.owner.displayName ?? tierList.owner.username;
  return (
    <article className="relative flex h-full flex-col gap-4 rounded-xl border border-ink-border bg-ink-surface p-4 transition-colors focus-within:border-amber hover:border-amber sm:p-5">
      <header className="flex flex-col gap-2">
        <h2 className="text-balance font-display text-2xl font-bold leading-tight tracking-tight text-paper">
          <Link href={`/users/${encodeURIComponent(tierList.owner.username)}/cards/${tierList.id}`} className="after:absolute after:inset-0 after:content-[''] focus:outline-none">
            {tierList.title}
          </Link>
        </h2>
        <p className="flex items-center gap-2 font-data text-xs text-paper-muted">
          <UserAvatar avatarUrl={tierList.owner.avatarUrl} username={tierList.owner.username} name={owner} size="nav" />
          <span>
            {t("community.featured")} {t("community.byOwner", { owner: `@${tierList.owner.username}` })} · {t(`entityTypes.${tierList.entityType}`)} ·{" "}
            {t("artistTiers.placed", { count: tierList.placedCount })}
          </span>
        </p>
      </header>
      <ul aria-label={t("artistTiers.previewLabel", { title: tierList.title })} className="flex flex-col gap-1.5">
        {tierList.preview.map((tier) => {
          const band = tierBand(tier.tier);
          return (
            <li key={tier.tier} className="flex items-center gap-1.5">
              <span
                className="flex size-12 shrink-0 items-center justify-center rounded px-0.5 text-center font-display text-sm font-bold break-all sm:size-14"
                style={{ backgroundColor: band.background, color: band.foreground }}
              >
                {tier.label}
              </span>
              <span className="flex h-12 min-w-0 flex-1 flex-wrap gap-1.5 overflow-hidden sm:h-14">
                {tier.items.map((item) => (
                  <CoverThumb key={item.id} cover={item.coverThumbUrl} label={item.title} className="size-12 shrink-0 rounded sm:size-14" />
                ))}
              </span>
            </li>
          );
        })}
      </ul>
    </article>
  );
}
