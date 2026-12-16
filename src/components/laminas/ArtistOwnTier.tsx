import { useTranslations } from "next-intl";
import { CoverThumb } from "@/components/catalog/CoverThumb";
import { Link } from "@/i18n/navigation";
import { ARTIST_TIER_LISTS_ANCHOR, buildIntentAuthHref } from "@/lib/laminas/intent";
import { tierBand } from "@/lib/laminas/tiers";
import type { OwnArtistTierList } from "@/services/laminas/artist-tier-lists";
import { TierFromDiscographyButton } from "./TierFromDiscographyButton";

// Tu tier list en la sección Comunidad del artista (openspec: redesign-artist-community-board, spec artist-tier-lists): según la sesión y
// lo que haya, invita a armarla, ofrece ubicar sus discos o muestra sus primeros niveles y quién la ve. Lleva el ancla a la que vuelve la
// intención `tier` tras registrarse (ADR 0079), porque es el único bloque que está siempre.

const PRIMARY =
  "flex min-h-11 w-full items-center justify-center rounded bg-amber px-4 py-2 font-display text-sm text-ink transition-colors hover:bg-amber-hover disabled:opacity-50";
const SECONDARY =
  "flex min-h-11 w-full items-center justify-center rounded border border-ink-border px-4 py-2 font-display text-sm text-paper transition-colors hover:border-amber hover:text-amber";

export function ArtistOwnTier({
  artistId,
  artistName,
  signedIn,
  own,
}: {
  artistId: string;
  artistName: string;
  signedIn: boolean;
  own: OwnArtistTierList | null;
}) {
  const t = useTranslations("laminas.artistTiers");
  const tAudience = useTranslations("laminas.audience");
  return (
    <section id={ARTIST_TIER_LISTS_ANCHOR} aria-labelledby="own-tier-heading" className="flex w-full scroll-mt-28 flex-col gap-3 sm:max-w-sm lg:max-w-none">
      <header className="flex flex-col gap-1">
        <div className="flex items-baseline justify-between gap-3">
          <h3 id="own-tier-heading" className="font-display text-lg text-paper">
            {t(own ? "ownHeading" : "ctaTitle")}
          </h3>
          {own && <span className="font-data text-xs text-paper-muted">{tAudience(own.audience as "private" | "followers" | "public")}</span>}
        </div>
        {!own && <p className="font-body text-sm text-paper-muted">{t(signedIn ? "ctaDescription" : "ctaSignedOut", { artist: artistName })}</p>}
        {own && own.placedCount === 0 && <p className="font-body text-sm text-paper-muted">{t("ownUnplaced")}</p>}
      </header>
      {own && own.placedCount > 0 && (
        <ul aria-label={t("ownPreview")} className="flex flex-col gap-1">
          {own.preview.map((tier) => {
            const band = tierBand(tier.tier);
            return (
              <li key={tier.tier} className="flex items-center gap-1">
                <span
                  className="flex size-10 shrink-0 items-center justify-center rounded px-0.5 text-center font-display text-xs font-bold break-all"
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
      )}
      {own ? (
        <Link href={`/me/cards/${own.id}`} className={own.placedCount > 0 ? SECONDARY : PRIMARY}>
          {t(own.placedCount > 0 ? "openOwn" : "placeOwn")}
        </Link>
      ) : signedIn ? (
        <div>
          <TierFromDiscographyButton artistId={artistId} artistName={artistName} label={t("buildOwn")} className={PRIMARY} />
        </div>
      ) : (
        <div className="flex flex-col items-center gap-2">
          <Link href={buildIntentAuthHref("/auth/register", { kind: "tier", artistId })} className={PRIMARY}>
            {t("buildOwn")}
          </Link>
          <Link
            href={buildIntentAuthHref("/auth/login", { kind: "tier", artistId })}
            className="py-1 font-data text-xs text-paper-muted transition-colors hover:text-paper"
          >
            {t("haveAccount")}
          </Link>
        </div>
      )}
    </section>
  );
}
