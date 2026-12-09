import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { LaminaCta } from "./LaminaCta";
import { TierFromDiscographyButton } from "./TierFromDiscographyButton";

// «Arma la tuya» desde la página pública de un artista (openspec: add-artist-community-tiers, spec artist-tier-lists, design D6). Con
// sesión, crea en un toque la tier list propia desde esa discografía; si ya hay una, lleva a ella sin crear otra. Sin sesión, invita a
// crear una cuenta con la intención `tier`, que vuelve al estante del artista.

const ACTION =
  "rounded bg-amber px-4 py-2 font-display text-sm text-ink transition-colors hover:bg-amber-hover disabled:opacity-50";

export function ArtistTierCta({
  artistId,
  artistName,
  signedIn,
  ownTierListId,
}: {
  artistId: string;
  artistName: string;
  signedIn: boolean;
  /** La tier list propia más reciente de ese artista, si hay. */
  ownTierListId: string | null;
}) {
  const t = useTranslations("laminas.artistTiers");
  const title = t("ctaTitle");
  const description = t("ctaDescription", { artist: artistName });
  if (!signedIn) {
    return <LaminaCta intent={{ kind: "tier", artistId }} signedInHref={null} title={title} description={description} />;
  }
  return (
    <aside className="flex flex-wrap items-center justify-between gap-4 rounded border border-ink-border bg-ink-surface p-4">
      <div className="flex min-w-0 flex-col gap-1">
        <h3 className="font-display text-base text-paper">{ownTierListId ? t("ownTitle") : title}</h3>
        <p className="font-body text-sm text-paper-muted">{ownTierListId ? t("ownDescription") : description}</p>
      </div>
      {ownTierListId ? (
        <Link href={`/me/cards/${ownTierListId}`} className={ACTION}>
          {t("viewOwn")}
        </Link>
      ) : (
        <TierFromDiscographyButton artistId={artistId} artistName={artistName} label={t("build")} className={ACTION} />
      )}
    </aside>
  );
}
