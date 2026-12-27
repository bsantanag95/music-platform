import { getTranslations } from "next-intl/server";
import { AlbumRail } from "@/components/discovery/AlbumRail";
import { Link } from "@/i18n/navigation";
import type { ReleaseGroupCategory } from "@/lib/api/schemas/catalog";
import { resolvePrimaryArtists } from "@/services/catalog/primary-artists";
import { listAlbumsFiltered } from "@/services/discovery/discovery";
import { getGenreDiscoverArtists, getGenreDiscoverCompletionCandidates } from "@/services/genres/artist-discovery";
import { scheduleGenreArtistsDiscographySync } from "@/services/genres/artist-prefetch";
import { listGenreArtistFacets, listGenreArtists } from "@/services/genres/artists";
import { GENRE_OVERVIEW_ARTISTS, GENRE_OVERVIEW_LISTS } from "@/services/genres/constants";
import { listGenreLists } from "@/services/genres/lists";
import { getGenreRecentReviews } from "@/services/genres/reviews";
import { genreDisplayName, genreLocaleOf } from "@/services/genres/names";
import type { GenrePageData } from "@/services/genres/page";
import { genrePageHref, type GenrePageParams } from "@/services/genres/page-params";
import { getGenreNewReleases } from "@/services/genres/rails";
import { getGenreStart, listGenreDecadeCovers } from "@/services/genres/records";
import { albumHasGenre, albumInGenreTree, findDescendantStyleGenre } from "@/services/genres/read";
import { getGenreFootprint } from "@/services/genres/personal";
import { listGenreDecades } from "@/services/genres/stats";
import { GenreAlbumsView } from "./GenreAlbumsView";
import { GenreArtistGrid } from "./GenreArtistCard";
import { GenreArtistsView } from "./GenreArtistsView";
import { GenreDiscoverRail } from "./GenreDiscoverRail";
import { GenreListsPreview, GenreListsView, GenreRecentReviews } from "./GenreCommunity";
import { GenreDecades } from "./GenreDecades";
import { GenreFootprint } from "./GenreFootprint";

// Secciones de servidor de la página de género (openspec: redesign-genre-page). Cada una carga lo suyo
// y delega la presentación en un componente sin estado, así la página puede envolverlas en `<Suspense>`
// y una consulta lenta no retrasa la cabecera. Las lecturas devuelven `[]`/`null` bajo su umbral y aquí
// la sección simplemente no se renderiza.

interface RailContext {
  data: GenrePageData;
  params: GenrePageParams;
  categoryLabels: Record<ReleaseGroupCategory, string>;
  coverLabel: string;
  authenticated: boolean;
  /** Identificador del lector (bloqueos y estado de guardado); `null` si es anónimo. */
  readerId?: string | null;
}

/** Nombre del artista principal de cada álbum, por id y en una consulta. */
async function artistNamesOf(albums: readonly { id: string }[]): Promise<Record<string, string>> {
  const { releaseGroups } = await resolvePrimaryArtists({ releaseGroupIds: albums.map((album) => album.id) });
  return Object.fromEntries([...releaseGroups].map(([id, artist]) => [id, artist.name]));
}

/** «Por dónde empezar», o «Discos de estudio» cuando nada dice por qué empezar por ellos. */
export async function GenreStartSection({ data, params, categoryLabels, coverLabel, authenticated }: RailContext) {
  const start = await getGenreStart(data.genre.id);
  if (start.albums.length === 0) return null;
  const [t, tAwards, artistNames] = await Promise.all([getTranslations("catalog.genres.page.start"), getTranslations("awards"), artistNamesOf(start.albums)]);
  const notes = Object.fromEntries(
    [...start.honors].map(([id, { slug, year }]) => [id, t("honor", { award: tAwards.has(`names.${slug}`) ? tAwards(`names.${slug}`) : slug, year: String(year) })]),
  );
  return (
    <AlbumRail
      heading={start.kind === "records" ? t("recordsHeading") : t("heading")}
      albums={start.albums}
      artistNames={artistNames}
      notes={notes}
      categoryLabels={categoryLabels}
      coverLabel={coverLabel}
      authenticated={authenticated}
      id="genre-start"
      layout="scroll"
      headingSize="section"
      seeAll={{ href: genrePageHref(data.genre.slug, params, { tab: "albums", category: "studio", page: 1 }), label: t("seeAll") }}
    />
  );
}

export async function GenreNewReleasesSection({ data, params, categoryLabels, coverLabel, authenticated }: RailContext) {
  const albums = await getGenreNewReleases(data.genre.id);
  if (albums.length === 0) return null;
  const [t, artistNames] = await Promise.all([getTranslations("catalog.genres.page.rails"), artistNamesOf(albums)]);
  return (
    <AlbumRail
      heading={t("newReleasesHeading")}
      albums={albums}
      artistNames={artistNames}
      categoryLabels={categoryLabels}
      coverLabel={coverLabel}
      authenticated={authenticated}
      seeAll={{ href: genrePageHref(data.genre.slug, params, { tab: "albums", albumSort: "newest", page: 1 }), label: t("seeAll") }}
    />
  );
}

export async function GenreArtistsPreviewSection({ data, params, authenticated, readerId = null }: Pick<RailContext, "data" | "params" | "authenticated" | "readerId">) {
  const { artists } = await listGenreArtists(data.genre.id, { pageSize: GENRE_OVERVIEW_ARTISTS, readerId });
  if (artists.length === 0) return null;
  // Completa en segundo plano las discografías pendientes de los artistas mostrados (no espera).
  scheduleGenreArtistsDiscographySync(artists);
  const t = await getTranslations("catalog.genres.page.artists");
  return (
    <section aria-labelledby="genre-artists-preview" className="flex w-full flex-col gap-3">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="genre-artists-preview" className="font-display text-xl text-paper">
          {t("heading")}
        </h2>
        <Link
          href={genrePageHref(data.genre.slug, params, { tab: "artists", page: 1 })}
          className="font-data text-sm text-amber underline-offset-2 hover:underline"
        >
          {t("seeAll")} →
        </Link>
      </div>
      <GenreArtistGrid artists={artists} authenticated={authenticated} />
    </section>
  );
}

export async function GenreDecadesSection({ data, params }: Pick<RailContext, "data" | "params">) {
  const decades = await listGenreDecadeCovers(data.genre.id);
  return <GenreDecades slug={data.genre.slug} params={params} decades={decades} />;
}

/** Pestaña Álbumes: aplica los filtros de la URL (el subgénero y el alcance cambian la raíz del árbol). */
export async function GenreAlbumsSection({
  data,
  params,
  categoryLabels,
  coverLabel,
  authenticated,
  locale,
}: RailContext & { locale: string }) {
  const sub = params.sub ? await findDescendantStyleGenre(data.genre.id, params.sub) : null;
  const root = sub ?? data.genre;
  const condition = params.exact ? albumHasGenre(root.id) : albumInGenreTree(root.id);
  // Un `sub` ajeno al árbol se ignora: la URL que lo trae sigue mostrando el género de la página.
  const effective = sub ? params : { ...params, sub: undefined };

  const [page, allDecades] = await Promise.all([
    listAlbumsFiltered(condition, {
      page: params.page,
      category: params.category,
      decade: params.decade,
      q: params.q,
      sort: params.albumSort,
    }),
    listGenreDecades(data.genre.id),
  ]);
  const primary = await resolvePrimaryArtists({ releaseGroupIds: page.albums.map((a) => a.id) });
  const artists = new Map([...primary.releaseGroups].map(([id, ref]) => [id, { id: ref.id, name: ref.name }]));

  const genreLocale = genreLocaleOf(locale);
  const subgenres = data.subgenres
    .filter((c) => c.albumCount > 0)
    .map((c) => ({ value: c.slug, label: genreDisplayName(c, genreLocale) }));
  // La década activa siempre figura en el selector, aunque el subárbol no la liste (p. ej. con `sub`).
  const decades = [...new Set([...allDecades, ...(params.decade !== undefined ? [params.decade] : [])])].sort((a, b) => b - a);

  return (
    <GenreAlbumsView
      slug={data.genre.slug}
      params={effective}
      albums={page.albums}
      hasNext={page.hasNext}
      artists={artists}
      categoryLabels={categoryLabels}
      coverLabel={coverLabel}
      authenticated={authenticated}
      decades={decades}
      subgenres={subgenres}
    />
  );
}

export async function GenreArtistsSection({
  data,
  params,
  authenticated,
  readerId = null,
  locale,
}: Pick<RailContext, "data" | "params" | "authenticated" | "readerId"> & { locale: string }) {
  const [page, facets] = await Promise.all([
    listGenreArtists(data.genre.id, {
      page: params.page,
      q: params.q,
      sort: params.artistSort,
      readerId,
      country: params.country,
      debutDecade: params.debutDecade,
      shortOnly: params.shortOnly,
      hideKnown: params.hideKnown,
    }),
    listGenreArtistFacets(data.genre.id),
  ]);
  // Completa en segundo plano las discografías pendientes de los artistas mostrados (no espera).
  scheduleGenreArtistsDiscographySync(page.artists);

  let regionNames: Intl.DisplayNames | null = null;
  try {
    regionNames = new Intl.DisplayNames([locale], { type: "region" });
  } catch {
    // Sin soporte de nombres de región: se muestra el código.
  }
  const countryLabel = (code: string) => regionNames?.of(code) ?? code;
  const options = {
    countries: facets.countries.map((c) => ({ code: c.code, label: countryLabel(c.code), count: c.count })),
    debutDecades: facets.debutDecades,
  };
  return (
    <GenreArtistsView
      slug={data.genre.slug}
      params={params}
      artists={page.artists}
      hasNext={page.hasNext}
      facets={options}
      authenticated={authenticated}
    />
  );
}

/** Riel «Para descubrir» del Resumen: se omite bajo su umbral. */
export async function GenreDiscoverSection({ data, params, authenticated, readerId = null }: Pick<RailContext, "data" | "params" | "authenticated" | "readerId">) {
  const artists = await getGenreDiscoverArtists(data.genre.id, readerId);
  // Con el riel corto, completa en segundo plano la discografía de artistas del género sin explorar: el riel
  // solo muestra artistas explorados y así crece con el uso (no espera).
  if (artists.length < GENRE_OVERVIEW_ARTISTS) {
    scheduleGenreArtistsDiscographySync(await getGenreDiscoverCompletionCandidates(data.genre.id));
  }
  return <GenreDiscoverRail slug={data.genre.slug} params={params} artists={artists} authenticated={authenticated} />;
}

export async function GenreListsPreviewSection({ data, params, authenticated, readerId = null }: Pick<RailContext, "data" | "params" | "authenticated" | "readerId">) {
  const { lists } = await listGenreLists(readerId, data.genre.id, { pageSize: GENRE_OVERVIEW_LISTS });
  return <GenreListsPreview slug={data.genre.slug} params={params} lists={lists} canSave={authenticated} />;
}

export async function GenreListsSection({ data, params, authenticated, readerId = null }: Pick<RailContext, "data" | "params" | "authenticated" | "readerId">) {
  const page = await listGenreLists(readerId, data.genre.id, { page: params.page });
  return <GenreListsView slug={data.genre.slug} params={params} lists={page.lists} hasNext={page.hasNext} canSave={authenticated} />;
}

export async function GenreReviewsSection({ data, readerId = null }: Pick<RailContext, "data" | "readerId">) {
  const reviews = await getGenreRecentReviews(data.genre.id, readerId);
  return <GenreRecentReviews reviews={reviews} artistNames={await artistNamesOf(reviews.map(({ album }) => album))} />;
}

/** "Tu huella en este género": solo con sesión. La invitación apunta a «Por dónde empezar» si el género la tiene. */
export async function GenreFootprintSection({ data, params, readerId }: Pick<RailContext, "data" | "params" | "readerId">) {
  if (!readerId) return null;
  const [footprint, records] = await Promise.all([getGenreFootprint(readerId, data.genre.id), getGenreStart(data.genre.id)]);
  const start =
    records.kind !== "records"
      ? { kind: "start" as const, href: `${genrePageHref(data.genre.slug, params, { tab: "overview" })}#genre-start` }
      : { kind: "albums" as const, href: genrePageHref(data.genre.slug, params, { tab: "albums", page: 1 }) };
  return <GenreFootprint footprint={footprint} start={start} />;
}
