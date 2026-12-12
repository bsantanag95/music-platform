import { useTranslations } from "next-intl";
import { CoverThumb } from "@/components/catalog/CoverThumb";
import { UserAvatar } from "@/components/social/UserAvatar";
import { Link } from "@/i18n/navigation";
import type { CommunityTop } from "@/services/laminas/community";

// Tarjeta de un Top de la comunidad (openspec: split-play-hub-phase1, spec community-tier-lists): hermana de la de tier list, con los
// primeros puestos en lugar de los niveles. Toda la tarjeta lleva a su página pública.

export function TopRankingCard({ top }: { top: CommunityTop }) {
  const t = useTranslations("laminas");
  const owner = top.owner.displayName ?? top.owner.username;
  return (
    <article className="relative flex h-full flex-col gap-3 rounded border border-ink-border bg-ink-surface p-3 transition-colors focus-within:border-amber hover:border-amber">
      <header className="flex min-w-0 items-center gap-2">
        <UserAvatar avatarUrl={top.owner.avatarUrl} username={top.owner.username} name={owner} size="nav" />
        <div className="flex min-w-0 flex-col">
          <h3 className="truncate font-display text-sm text-paper">
            {/* El enlace cubre la tarjeta (`after:absolute`): un solo destino, sin enlaces anidados. */}
            <Link href={`/users/${encodeURIComponent(top.owner.username)}/cards/${top.id}`} className="after:absolute after:inset-0 after:content-[''] focus:outline-none">
              {top.title}
            </Link>
          </h3>
          <p className="font-data text-xs break-words text-paper-muted">
            {t("community.byOwner", { owner: `@${top.owner.username}` })} · {t("community.topKind", { type: t(`entityTypes.${top.entityType}`) })} ·{" "}
            <span className="whitespace-nowrap">{t("community.topItems", { count: top.itemCount })}</span>
          </p>
        </div>
      </header>
      <ol aria-label={t("community.topPreview", { title: top.title })} className="flex flex-col gap-1">
        {top.items.map((item, index) => (
          <li key={item.id} className="flex items-center gap-2">
            <span className="w-5 shrink-0 text-center font-data text-sm text-amber tabular-nums">{index + 1}</span>
            <CoverThumb cover={item.coverThumbUrl} label="" className="size-10 shrink-0 rounded" />
            <span className="truncate font-display text-sm text-paper">{item.title}</span>
          </li>
        ))}
      </ol>
    </article>
  );
}
