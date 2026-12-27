import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { GenreAbout } from "@/components/genres/page/GenreAbout";
import { GenreHeader } from "@/components/genres/page/GenreHeader";
import {
  GenreAlbumsSection,
  GenreArtistsPreviewSection,
  GenreArtistsSection,
  GenreDiscoverSection,
  GenreCreditsSection,
  GenreDecadesSection,
  GenreFootprintSection,
  GenreListsPreviewSection,
  GenreListsSection,
  GenreReviewsSection,
  GenreStartSection,
} from "@/components/genres/page/GenrePageSections";
import { GenreComesFrom, GenreNearby, GenreSubgenres } from "@/components/genres/page/GenreSubgenres";
import { GenreSubgenresView } from "@/components/genres/page/GenreSubgenresView";
import { GenreTabs } from "@/components/genres/page/GenreTabs";
import { Skeleton } from "@/components/ui/Skeleton";
import type { ReleaseGroupCategory } from "@/lib/api/schemas/catalog";
import { localeHref } from "@/lib/catalog-links";
import { getCurrentUser } from "@/services/auth/authorization";
import { getGenreAbout } from "@/services/genres/about";
import { scheduleGenreAboutSync } from "@/services/genres/about-schedule";
import { genreDisplayName, genreLocaleOf } from "@/services/genres/names";
import { aboutLead } from "@/services/genres/about-text";
import { GENRE_SUBGENRE_CARDS } from "@/services/genres/constants";
import { assignCardPortraits, getGenreFaces } from "@/services/genres/faces";
import { countSubgenres, getGenrePage } from "@/services/genres/page";
import { genrePageHref, parseGenreParams, type RawSearchParams } from "@/services/genres/page-params";
import { findStyleGenreBySlug } from "@/services/genres/read";
import { hasMusic } from "@/services/genres/tree";
import { withClientMessages } from "@/i18n/client-messages";
import { buildShareMetadata } from "@/services/share/metadata";
import { ShareAction } from "@/components/share/ShareAction";

interface GenrePageProps {
  params: Promise<{ locale: string; slug: string }>;
  searchParams: Promise<RawSearchParams>;
}

export async function generateMetadata({ params }: GenrePageProps): Promise<Metadata> {
  const { locale, slug } = await params;
  const genre = await findStyleGenreBySlug(slug);
  if (!genre) return {};
  const t = await getTranslations("catalog.genres.page");
  return {
    title: t("pageTitle", { genre: genreDisplayName(genre, genreLocaleOf(locale)) }),
    ...(await buildShareMetadata("genre", genre.slug, locale)),
  };
}

function RailFallback({ label }: { label: string }) {
  return <Skeleton className="h-56 w-full" ariaLabel={label} />;
}

// Página de un género (openspec: show-genres, redesign-genre-page y modernize-genre-page, capabilities
// `genre-pages`, `genre-page-overview`, `genre-page-subgenres` y `genre-page-catalog`): cabecera y
// pestañas por `?tab=` (Resumen, Subgéneros, Álbumes, Artistas, Listas). El slug es el guardado en la taxonomía (ADR 0023): sin id; un slug con
// mayúsculas redirige (308) al canónico y uno desconocido o que no es un estilo visible da 404. Los
// parámetros inválidos nunca rompen la página: caen al predeterminado.
async function GenrePage({ params, searchParams }: GenrePageProps) {
  const { locale, slug } = await params;
  const decoded = decodeURIComponent(slug);
  if (decoded !== decoded.toLowerCase()) {
    permanentRedirect(localeHref(locale, `/genre/${encodeURIComponent(decoded.toLowerCase())}`));
  }

  const data = await getGenrePage(decoded, genreLocaleOf(locale));
  if (!data) notFound();
  const parsed = parseGenreParams(await searchParams);
  const hasSubgenres = data.descendants.length > 0;
  // Sin subgéneros la pestaña no existe: su URL muestra el Resumen, como cualquier valor desconocido.
  const query = parsed.tab === "subgenres" && !hasSubgenres ? { ...parsed, tab: "overview" as const } : parsed;

  const user = await getCurrentUser();
  // El texto de Wikipedia se sincroniza después de responder (ADR 0027): la primera visita sale sin él.
  scheduleGenreAboutSync(data.genre);
  const catalogued = hasMusic(data.music);
  const isOverview = query.tab === "overview" || !catalogued;
  // Los textos y las fotos son solo del Resumen; las otras pestañas no los leen.
  const [about, faces, tExplore, tCat, tPage] = await Promise.all([
    isOverview ? getGenreAbout(data.genre.id, genreLocaleOf(locale)) : null,
    isOverview && catalogued ? getGenreFaces(data.genre) : null,
    getTranslations("catalog.explore"),
    getTranslations("catalog.artist"),
    getTranslations("catalog.genres.page"),
  ]);
  const authenticated = user !== null;
  const categoryLabels = {
    studio: tCat("categories.studio"),
    single_ep: tCat("categories.single_ep"),
    compilation: tCat("categories.compilation"),
    live_other: tCat("categories.live_other"),
  } satisfies Record<ReleaseGroupCategory, string>;
  const context = {
    data,
    params: query,
    categoryLabels,
    coverLabel: tExplore("albumCoverLabel"),
    authenticated,
    readerId: user?.id ?? null,
  };
  const name = genreDisplayName(data.genre, genreLocaleOf(locale));
  const fallbackLabel = tPage("loading");

  const related = { comesFrom: data.comesFrom, mixes: data.mixes, influenced: data.influenced };
  const hero = faces?.hero ?? [];
  const leading = faces?.leading ?? [];
  const cardPortraits = assignCardPortraits(
    data.subgenres.slice(0, GENRE_SUBGENRE_CARDS).map((genre) => faces?.artists.get(genre.id) ?? []),
    hero,
  );

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-7xl flex-col items-start gap-6 px-4 pb-12 pt-6 md:pt-8">
      <GenreHeader
        name={name}
        share={<ShareAction kind="genre" refId={slug} />}
        families={data.families}
        scenes={data.scenes}
        cover={isOverview ? { portraits: hero, lead: aboutLead(about) } : undefined}
      />

      {!catalogued ? (
        <>
          <p className="font-body text-paper-muted">{tPage("empty")}</p>
          <GenreNearby {...related} />
          <GenreAbout about={about} />
        </>
      ) : (
        <>
          <GenreTabs slug={data.genre.slug} params={query} hasSubgenres={hasSubgenres} />
          {query.tab === "subgenres" && (
            <GenreSubgenresView data={data} query={query.q} clearHref={genrePageHref(data.genre.slug, query, { q: "" })} />
          )}
          {query.tab === "albums" && (
            <Suspense fallback={<RailFallback label={fallbackLabel} />}>
              <GenreAlbumsSection {...context} locale={locale} />
            </Suspense>
          )}
          {query.tab === "artists" && (
            <Suspense fallback={<RailFallback label={fallbackLabel} />}>
              <GenreArtistsSection {...context} locale={locale} />
            </Suspense>
          )}
          {query.tab === "lists" && (
            <Suspense fallback={<RailFallback label={fallbackLabel} />}>
              <GenreListsSection {...context} />
            </Suspense>
          )}
          {query.tab === "overview" && (
            <div className="flex w-full min-w-0 flex-col gap-14">
              <GenreSubgenres
                subgenres={data.subgenres}
                total={countSubgenres(data)}
                mixes={data.mixes}
                influenced={data.influenced}
                artists={faces?.artists ?? new Map()}
                portraits={cardPortraits}
                tabHref={genrePageHref(data.genre.slug, query, { tab: "subgenres", q: "" })}
              />
              <Suspense fallback={<RailFallback label={fallbackLabel} />}>
                <GenreStartSection {...context} />
              </Suspense>
              {authenticated && (
                <Suspense fallback={null}>
                  <GenreFootprintSection {...context} />
                </Suspense>
              )}
              <Suspense fallback={null}>
                <GenreDecadesSection data={data} params={query} />
              </Suspense>
              <Suspense fallback={<RailFallback label={fallbackLabel} />}>
                <GenreArtistsPreviewSection data={data} params={query} leading={leading} />
              </Suspense>
              <Suspense fallback={<RailFallback label={fallbackLabel} />}>
                <GenreDiscoverSection {...context} />
              </Suspense>
              <Suspense fallback={<RailFallback label={fallbackLabel} />}>
                <GenreListsPreviewSection {...context} />
              </Suspense>
              <Suspense fallback={<RailFallback label={fallbackLabel} />}>
                <GenreReviewsSection {...context} />
              </Suspense>
              {data.subgenres.length > 0 ? <GenreComesFrom genres={data.comesFrom} /> : <GenreNearby {...related} />}
              <GenreAbout about={about} />
              <Suspense fallback={null}>
                <GenreCreditsSection
                  {...context}
                  portraits={[...hero, ...cardPortraits.flatMap((portrait) => portrait ?? []), ...leading.flatMap((artist) => artist.portrait ?? [])]}
                />
              </Suspense>
            </div>
          )}
        </>
      )}
    </main>
  );
}

export default withClientMessages("(catalog)/genre/[slug]/page", GenrePage);
