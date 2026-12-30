import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { CoverThumb } from "@/components/catalog/CoverThumb";
import { albumHref, artistHref } from "@/lib/catalog-links";
import type { TrendingConversation } from "@/services/activity/trending-conversations";
import { PEOPLE_COUNT_MIN_SHOWN } from "./ActivityContextRail";

// «Con más conversación esta semana» como tira horizontal dentro del feed, por debajo de `lg` (redesign-activity-phase3): en el
// teléfono el riel va después de la lista, donde el módulo no se veía. Mismos datos y reglas que el riel; sin avatares de quienes
// conversan, porque la cifra se esconde por debajo de 5 justamente para no delatar quiénes son.
export async function ConversationStrip({ conversations }: { conversations: TrendingConversation[] }) {
  const t = await getTranslations("feed");
  if (conversations.length === 0) return null;

  return (
    <section aria-labelledby="activity-conversation-strip" className="flex flex-col gap-3">
      <h2 id="activity-conversation-strip" className="font-display text-base text-paper">
        {t("community.rail.conversationTitle")}
      </h2>
      <ol className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:-mx-8 sm:px-8 [&::-webkit-scrollbar]:hidden">
        {conversations.map((album) => (
          <li key={album.releaseGroupId} className="w-32 shrink-0 snap-start">
            <Link
              href={albumHref(album.artistName, album.title, album.releaseGroupId)}
              className="group flex flex-col gap-2"
            >
              <CoverThumb
                cover={album.coverThumbUrl}
                label=""
                className="aspect-square w-full shadow-sm shadow-black/40 ring-1 ring-ink-border"
              />
              <span className="truncate font-display text-sm text-paper transition-colors group-hover:text-amber">
                {album.title}
              </span>
            </Link>
            {album.artistName ? (
              <p className="-mb-2 truncate pb-2 font-body text-[13px] text-paper-muted">
                {album.artistId ? (
                  <Link href={artistHref(album.artistName, album.artistId)} className="pb-2 transition-colors hover:text-paper">
                    {album.artistName}
                  </Link>
                ) : (
                  album.artistName
                )}
              </p>
            ) : null}
            {album.people >= PEOPLE_COUNT_MIN_SHOWN ? (
              <p className="mt-0.5 font-data text-xs text-paper-muted">
                {t("community.rail.people", { count: album.people })}
              </p>
            ) : null}
          </li>
        ))}
      </ol>
    </section>
  );
}
