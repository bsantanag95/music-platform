import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { getArtistById } from "@/services/catalog/ingest-artist";
import { resolveSession } from "@/services/auth/sessions";
import {
  ARTIST_TIER_PAGE_SIZE,
  countArtistTierLists,
  findOwnArtistTierList,
  listArtistTierLists,
} from "@/services/laminas/artist-tier-lists";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { ArtistTierCta } from "@/components/laminas/ArtistTierCta";
import { ArtistTierListCard } from "@/components/laminas/ArtistTierListCard";
import { Link } from "@/i18n/navigation";
import { artistHref, artistSegment } from "@/lib/catalog-links";
import { resolveCatalogRoute } from "@/lib/catalog-route";
import { parseCatalogSegment } from "@/lib/slug";
import { withClientMessages } from "@/i18n/client-messages";

// Todas las tier lists de un artista (openspec: add-artist-community-tiers, spec artist-tier-lists): las mismas tarjetas y el mismo orden
// que el estante de la discografía, de a 24, con `?page=`. Hermana de `lists/`, fuera de las pestañas.

interface ArtistTierListsPageProps {
  params: Promise<{ id: string }>;
  searchParams?: Promise<{ page?: string | string[] }>;
}

/** Página pedida: un entero ≥ 1; cualquier otra cosa es la primera. */
function parsePage(value: unknown): number {
  const page = typeof value === "string" && /^\d{1,6}$/.test(value) ? Number(value) : 1;
  return page >= 1 ? page : 1;
}

export async function generateMetadata({ params }: ArtistTierListsPageProps): Promise<Metadata> {
  const parsed = parseCatalogSegment((await params).id);
  if (!parsed) return {};
  const artist = await getArtistById(parsed.id);
  if (!artist) return {};
  const t = await getTranslations("laminas.artistTiers");
  return { title: t("pageTitle", { artist: artist.name }), description: t("pageDescription", { artist: artist.name }) };
}

async function ArtistTierListsPage({ params, searchParams }: ArtistTierListsPageProps) {
  const { id: segment } = await params;
  const parsed = parseCatalogSegment(segment);
  if (!parsed) notFound();
  const artist = await getArtistById(parsed.id);
  if (!artist) notFound();
  const query = (await searchParams) ?? {};
  resolveCatalogRoute({
    locale: await getLocale(),
    kind: "artist",
    segment,
    canonical: artistSegment(artist.name, artist.id),
    subpath: "/tier-lists",
    searchParams: query,
  });

  const [common, t] = await Promise.all([getTranslations("common"), getTranslations("laminas.artistTiers")]);
  const session = await resolveSession();
  const readerId = session?.user.id ?? null;
  const requested = parsePage(query.page);
  const [total, own] = await Promise.all([
    countArtistTierLists(artist.id, readerId),
    session ? findOwnArtistTierList(artist.id, session.user.id) : Promise.resolve(null),
  ]);
  const pages = Math.max(1, Math.ceil(total / ARTIST_TIER_PAGE_SIZE));
  const page = Math.min(requested, pages);
  const tierLists = total > 0 ? await listArtistTierLists(artist.id, readerId, page, ARTIST_TIER_PAGE_SIZE) : [];
  const base = `${artistHref(artist.name, artist.id)}/tier-lists`;
  const pageHref = (n: number) => (n === 1 ? base : `${base}?page=${n}`);

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-5xl flex-col gap-8 px-4 py-12">
      <Breadcrumbs
        items={[
          { label: common("home"), href: "/" },
          { label: artist.name, href: artistHref(artist.name, artist.id) },
          { label: t("pageTitle", { artist: artist.name }) },
        ]}
      />
      <header className="flex flex-col gap-1">
        <h1 className="font-display text-3xl text-paper">{t("pageTitle", { artist: artist.name })}</h1>
        <p className="font-body text-paper-muted">
          {total > 0 ? t("count", { count: total }) : t(own ? "emptyWithOwn" : "empty", { artist: artist.name })}
        </p>
        <Link href={artistHref(artist.name, artist.id)} className="mt-1 font-data text-xs text-amber underline underline-offset-4">
          {t("back")}
        </Link>
      </header>
      {tierLists.length > 0 && (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {tierLists.map((tierList) => (
            <li key={tierList.id}>
              <ArtistTierListCard tierList={tierList} />
            </li>
          ))}
        </ul>
      )}
      {pages > 1 && (
        <nav aria-label={t("pageOf", { page, pages })} className="flex items-center justify-between gap-4 font-data text-xs">
          {page > 1 ? (
            <Link href={pageHref(page - 1)} rel="prev" className="text-amber underline underline-offset-4">
              {t("previous")}
            </Link>
          ) : (
            <span />
          )}
          <span className="text-paper-muted">{t("pageOf", { page, pages })}</span>
          {page < pages ? (
            <Link href={pageHref(page + 1)} rel="next" className="text-amber underline underline-offset-4">
              {t("next")}
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
      <ArtistTierCta artistId={artist.id} artistName={artist.name} signedIn={session !== null} ownTierListId={own?.id ?? null} />
    </main>
  );
}

export default withClientMessages("(catalog)/artist/[id]/tier-lists/page", ArtistTierListsPage);
