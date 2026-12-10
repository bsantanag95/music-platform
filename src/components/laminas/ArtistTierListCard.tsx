import { useTranslations } from "next-intl";
import { CoverThumb } from "@/components/catalog/CoverThumb";
import { UserAvatar } from "@/components/social/UserAvatar";
import { Link } from "@/i18n/navigation";
import { tierBand } from "@/lib/laminas/tiers";
import type { ArtistTierListSummary } from "@/services/laminas/artist-tier-lists";

// Tarjeta de una tier list de la gente en la página de un artista (openspec: add-artist-community-tiers, spec artist-tier-lists): el
// dueño, el título, discos o canciones, cuántos ubicó y sus primeros niveles con color. Toda la tarjeta lleva a su página pública.

export function ArtistTierListCard({ tierList }: { tierList: ArtistTierListSummary }) {
  const t = useTranslations("laminas");
  const owner = tierList.owner.displayName ?? tierList.owner.username;
  const href = `/users/${encodeURIComponent(tierList.owner.username)}/cards/${tierList.id}`;
  return (
    <article className="relative flex h-full flex-col gap-3 rounded border border-ink-border bg-ink-surface p-3 transition-colors focus-within:border-amber hover:border-amber">
      <header className="flex min-w-0 items-center gap-2">
        <UserAvatar avatarUrl={tierList.owner.avatarUrl} username={tierList.owner.username} name={owner} size="nav" />
        <div className="flex min-w-0 flex-col">
          <h3 className="truncate font-display text-sm text-paper">
            {/* El enlace cubre la tarjeta (`after:absolute`): un solo destino, sin enlaces anidados. */}
            <Link href={href} className="after:absolute after:inset-0 after:content-[''] focus:outline-none">
              {tierList.title}
            </Link>
          </h3>
          {/* Pasa a dos renglones en vez de cortarse: la cantidad de ubicados va al final y es lo primero que se perdería. */}
          <p className="font-data text-xs break-words text-paper-muted">
            {t("artistTiers.byOwner", { owner: `@${tierList.owner.username}` })} · {t(`entityTypes.${tierList.entityType}`)} ·{" "}
            <span className="whitespace-nowrap">{t("artistTiers.placed", { count: tierList.placedCount })}</span>
          </p>
        </div>
      </header>
      <ul aria-label={t("artistTiers.previewLabel", { title: tierList.title })} className="flex flex-col gap-1">
        {tierList.preview.map((tier) => {
          const band = tierBand(tier.tier);
          return (
            <li key={tier.tier} className="flex items-center gap-1.5">
              <span
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded px-0.5 text-center font-display text-xs font-bold break-all"
                style={{ backgroundColor: band.background, color: band.foreground }}
              >
                {tier.label}
              </span>
              {tier.items.map((item) => (
                <CoverThumb key={item.id} cover={item.coverThumbUrl} label={item.title} className="size-10 rounded" />
              ))}
            </li>
          );
        })}
      </ul>
    </article>
  );
}
