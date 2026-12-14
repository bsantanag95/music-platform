import { getTranslations } from "next-intl/server";
import { ArtistTierListCard } from "@/components/laminas/ArtistTierListCard";
import { TierFromDiscographyButton } from "@/components/laminas/TierFromDiscographyButton";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { getAlmostRatedArtist, getHomeTierLists } from "@/services/home/tier-lists";

// Tier lists en Inicio con sesión (openspec: split-play-hub-phase3, spec home-tier-lists): el estante y, debajo, el aviso del artista casi
// valorado con su armado en un toque. El aviso se ve aunque no haya estante; sin ninguno de los dos no hay sección.

export async function HomeTierLists({ userId }: { userId: string }) {
  const [shelf, almost] = await Promise.all([getHomeTierLists(userId), getAlmostRatedArtist(userId)]);
  if (shelf.items.length === 0 && !almost) return null;
  const t = await getTranslations("laminas.home");
  const origin = shelf.items.length > 0 ? shelf.from : "own";
  return (
    <section aria-labelledby="home-tier-lists" className="flex flex-col gap-6" data-home-tier-lists={origin}>
      <SectionHeading
        id="home-tier-lists"
        title={t(`${origin}.title`)}
        description={t(`${origin}.description`)}
        seeAll={{ href: "/lists/tier-lists", label: t("seeAll") }}
      />
      {shelf.items.length > 0 ? (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {shelf.items.map((tierList) => (
            <li key={tierList.id} className="min-w-0">
              <ArtistTierListCard tierList={tierList} />
            </li>
          ))}
        </ul>
      ) : null}
      {almost ? (
        <div className="flex flex-col items-start gap-4 rounded-xl bg-ink-surface p-5 sm:flex-row sm:items-center sm:justify-between sm:gap-8">
          <p className="min-w-0 break-words font-display text-lg font-semibold leading-snug text-paper">
            {t(almost.rated === almost.total ? "almostAll" : "almost", { rated: almost.rated, total: almost.total, artist: almost.artistName })}
          </p>
          <TierFromDiscographyButton
            artistId={almost.artistId}
            artistName={almost.artistName}
            label={t("sort")}
            className="inline-flex min-h-10 shrink-0 items-center rounded bg-amber px-5 font-display text-sm font-medium text-ink transition-colors hover:bg-amber-hover disabled:opacity-50 [@media(pointer:coarse)]:min-h-11"
          />
        </div>
      ) : null}
    </section>
  );
}
