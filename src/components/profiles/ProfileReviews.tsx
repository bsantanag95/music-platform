import { getLocale, getTranslations } from "next-intl/server";
import { userTextProps } from "@/lib/user-text";
import { Link } from "@/i18n/navigation";
import { CoverThumb } from "@/components/catalog/CoverThumb";
import { StarRatingValue } from "@/components/social/StarRatingValue";
import { formatStars } from "@/components/album/album-format";
import { albumHref } from "@/lib/catalog-links";
import type { ProfileReview } from "@/services/profiles/reviews";
import { ProfileSectionHeading } from "./ProfileSectionHeading";

interface ProfileReviewsProps {
  data: { reviews: ProfileReview[]; total: number } | null;
}

// Sección "Reseñas" del perfil (openspec: add-profile-featured-reviews): las
// reseñas de álbum más recientes del dueño, en el clúster de identidad cultural
// (después de destacados, antes de "En rotación"). Automática, no curada — no
// hay control de fijar. Cada tarjeta enlaza al álbum, donde vive la reseña
// completa. Server Component; no se renderiza si no hay acceso o no hay reseñas.
export async function ProfileReviews({ data }: ProfileReviewsProps) {
  if (!data || data.reviews.length === 0) return null;

  const [t, locale] = await Promise.all([getTranslations("users"), getLocale()]);
  const remainder = data.total - data.reviews.length;

  return (
    <section id="resenas" className="flex w-full scroll-mt-[calc(var(--site-header-h,0px)+var(--profile-anchors-h,0px)+1rem)] flex-col gap-4">
      <ProfileSectionHeading title={t("reviews.title")} count={data.total} />

      <ul className="flex flex-col divide-y divide-ink-border">
        {data.reviews.map((entry) => (
          <li key={entry.id} className="flex gap-3 py-3 first:pt-0 last:pb-0">
            <Link
              href={albumHref(entry.album.artistName, entry.album.title, entry.album.id)}
              className="group shrink-0"
              // El título de al lado enlaza al mismo disco: la carátula no repite la parada.
              tabIndex={-1}
              aria-hidden
            >
              <CoverThumb
                cover={entry.album.coverThumbUrl}
                label=""
                className="size-12 rounded border border-ink-border transition-colors group-hover:border-amber"
              />
            </Link>
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <div className="flex flex-wrap items-baseline gap-x-2">
                <Link
                  href={albumHref(entry.album.artistName, entry.album.title, entry.album.id)}
                  className="truncate font-display text-sm text-paper underline decoration-ink-border decoration-1 underline-offset-4 transition-colors hover:text-amber hover:decoration-amber"
                >
                  {entry.album.title}
                </Link>
                {entry.album.artistName ? (
                  <span className="truncate font-data text-xs text-paper-muted">
                    {entry.album.artistName}
                  </span>
                ) : null}
              </div>
              {entry.stars ? (
                <StarRatingValue
                  stars={entry.stars}
                  detailedScore={null}
                  label={t("reviews.ratingLabel", { stars: formatStars(Number(entry.stars), locale) })}
                />
              ) : null}
              {entry.title ? (
                <p className="mt-0.5 font-display text-sm text-paper">{entry.title}</p>
              ) : null}
              <p className="line-clamp-2 whitespace-pre-wrap font-body text-sm text-paper-muted" {...userTextProps(entry.language)}>
                {entry.body}
              </p>
            </div>
          </li>
        ))}
      </ul>

      {remainder > 0 ? (
        <p className="font-data text-xs text-paper-muted">
          {t("reviews.andMore", { count: remainder })}
        </p>
      ) : null}
    </section>
  );
}
