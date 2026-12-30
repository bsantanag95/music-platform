import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { CoverThumb } from "@/components/catalog/CoverThumb";
import { albumHref, artistHref } from "@/lib/catalog-links";
import type { TrendingConversation } from "@/services/activity/trending-conversations";
import { JoinInvite } from "./JoinInvite";
import { AuthorAvatar } from "@/components/feed/FeedActivityList";
import type { FeedAuthor } from "@/services/feed/feed";

// Cuántas personas seguidas muestra «Gente que sigues» (balance-activity-layout).
export const FOLLOWING_SHOWN = 6;

// Por debajo de este número de seguidos, "Sigue a más gente" invita a descubrir personas (redesign-activity-page, D10).
export const FOLLOW_MORE_THRESHOLD = 3;
// La cifra "N personas" se muestra desde 5, como en el resto de las superficies de comunidad (business-rules.md,
// Popularidad): un álbum entra al riel desde 2 personas, pero una cifra chica puede delatar quiénes son.
export const PEOPLE_COUNT_MIN_SHOWN = 5;

interface ActivityContextRailProps {
  conversations: TrendingConversation[];
  // `null` sin sesión: la tarjeta invita a crear una cuenta en vez de a descubrir personas.
  followingCount: number | null;
  // Por debajo de `lg`, la conversación y la invitación sin sesión van dentro del feed (redesign-activity-phase3): acá se
  // ocultan en ese ancho para no repetirlas después de la lista.
  inlineBelowLg?: boolean;
  // Personas seguidas (`listFeedAuthors`, orden alfabético). Con 3 o más, el riel las muestra en «Gente que sigues», así con
  // sesión nunca queda vacío (balance-activity-layout).
  following?: FeedAuthor[] | null;
}

// Riel lateral de `/activity` (redesign-activity-page, fase 3): contexto real junto al feed, nunca relleno. Cada módulo
// se oculta cuando no tiene nada que decir; sin ninguno, el riel no renderiza nada.
export async function ActivityContextRail({
  conversations,
  followingCount,
  inlineBelowLg = false,
  following = null,
}: ActivityContextRailProps) {
  const t = await getTranslations("feed");
  const showFollowCard = followingCount === null || followingCount < FOLLOW_MORE_THRESHOLD;
  const showFollowing = !showFollowCard && (following?.length ?? 0) > 0;
  if (conversations.length === 0 && !showFollowCard && !showFollowing) return null;
  const desktopOnly = inlineBelowLg ? "hidden lg:block" : "";

  return (
    <aside aria-label={t("community.rail.label")} className="flex w-full flex-col gap-4">
      {conversations.length > 0 ? (
        <section className={`rounded-lg border border-ink-border bg-ink-surface px-4 py-4 ${desktopOnly}`}>
          <h2 className="font-display text-base text-paper">{t("community.rail.conversationTitle")}</h2>
          <ol className="mt-3 flex flex-col gap-3">
            {conversations.map((album) => (
              <li key={album.releaseGroupId} className="flex items-center gap-3">
                <CoverThumb cover={album.coverThumbUrl} label="" className="size-10 ring-1 ring-ink-border" />
                <div className="min-w-0 flex-1">
                  <Link
                    href={albumHref(album.artistName, album.title, album.releaseGroupId)}
                    className="block truncate font-display text-sm text-paper transition-colors hover:text-amber"
                  >
                    {album.title}
                  </Link>
                  <p className="-mb-2 truncate pb-2 font-data text-xs text-paper-muted">
                    {album.artistName && album.artistId ? (
                      <Link
                        href={artistHref(album.artistName, album.artistId)}
                        className="pb-2 transition-colors hover:text-paper"
                      >
                        {album.artistName}
                      </Link>
                    ) : (
                      album.artistName
                    )}
                    {album.people >= PEOPLE_COUNT_MIN_SHOWN ? (
                      <>
                        {album.artistName ? " · " : null}
                        {t("community.rail.people", { count: album.people })}
                      </>
                    ) : null}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      {showFollowCard && followingCount === null ? (
        // Sin sesión: la invitación con lo que permite la cuenta (redesign-activity-phase3).
        <div className={desktopOnly}>
          <JoinInvite variant="rail" />
        </div>
      ) : showFollowCard ? (
        <section className="rounded-lg border border-ink-border px-4 py-4">
          <h2 className="font-display text-base text-paper">{t("community.rail.followTitle")}</h2>
          <p className="mt-1 font-body text-sm text-paper-muted">{t("community.rail.followDescription")}</p>
          <Link
            href="/users"
            className="mt-3 inline-flex w-full items-center justify-center rounded border border-ink-border bg-ink-surface px-4 py-2 font-display text-sm font-medium text-paper transition-colors hover:border-amber"
          >
            {t("community.empty.discoverAction")}
          </Link>
        </section>
      ) : null}

      {showFollowing && following ? (
        <section className="rounded-lg border border-ink-border px-4 py-4">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="font-display text-base text-paper">{t("community.rail.followingTitle")}</h2>
            <span className="font-data text-xs text-paper-muted">
              {t("community.rail.followingCount", { count: following.length })}
            </span>
          </div>
          <ul className="mt-3 flex flex-col gap-2.5">
            {following.slice(0, FOLLOWING_SHOWN).map((person) => (
              <li key={person.id}>
                <Link
                  href={`/users/${encodeURIComponent(person.username)}`}
                  className="flex min-w-0 items-center gap-2.5 font-body text-sm text-paper transition-colors hover:text-amber"
                >
                  <AuthorAvatar author={person} size="md" />
                  <span className="truncate">{person.displayName ?? `@${person.username}`}</span>
                </Link>
              </li>
            ))}
          </ul>
          <Link
            href="/activity?tab=following"
            className="mt-3 inline-block font-data text-xs text-paper-muted underline decoration-dotted underline-offset-2 transition-colors hover:text-amber"
          >
            {t("community.rail.followingAction")}
          </Link>
        </section>
      ) : null}
    </aside>
  );
}
