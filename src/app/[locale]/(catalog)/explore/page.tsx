import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Link, redirect } from "@/i18n/navigation";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { topRatedRail } from "@/components/home/top-rated";
import { CollectionMosaic } from "@/components/discovery/CollectionMosaic";
import { ReleaseTimetable } from "@/components/discovery/ReleaseTimetable";
import type { HomeRelease } from "@/services/home/home";
import { ExploreCross } from "@/components/discovery/ExploreCross";
import { GenreScenes, splitFamilies, type FamilyLink, type SceneEntry } from "@/components/discovery/GenreScenes";
import { PhotoCredits } from "@/components/duels/PhotoCredits";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { daysUntilRelease, releaseDateLabel } from "@/components/discovery/release-date-label";
import { AwardsExploreSection } from "@/components/awards/AwardsExploreSection";
import { listHallOfFameClasses, listLatestCeremoniesByAward } from "@/services/awards/read";
import { ExploreJumpNav } from "@/components/discovery/ExploreJumpNav";
import { FamilyHero } from "@/components/discovery/FamilyHero";
import { FilteredAlbumList } from "@/components/discovery/FilteredAlbumList";
import { PopularNow } from "@/components/discovery/PopularNow";
import { ApiError } from "@/lib/api/errors";
import { isExploreEnabled } from "@/lib/config/discovery";
import { genreHref } from "@/lib/catalog-links";
import { getCurrentUser } from "@/services/auth/authorization";
import {
  CURATOR_USERNAME,
  isValidDecade,
  MIN_RATINGS_PER_ALBUM,
  MOSAIC_FIRST_DECADE,
  NEW_RELEASE_WINDOW_DAYS,
  UPCOMING_WINDOW_DAYS,
} from "@/services/discovery/constants";
import {
  getExplorePage,
  albumArtistNames,
  listAlbumsByDecade,
  listAlbumsByFamily,
  listAlbumsByGenre,
  listDecades,
  listDecadeCategories,
  listDecadeYears,
  listNewAlbums,
  listUpcomingAlbums,
  listExploreFamilies,
  type AlbumPage,
  type FamilyBucket,
} from "@/services/discovery/discovery";
import { ensureCollectionsFresh } from "@/services/discovery/collections/sync";
import { getExploreCross } from "@/services/discovery/cross";
import { parseCross } from "@/services/discovery/cross-params";
import { decadeLabel } from "@/services/discovery/decade-label";
import { listDecadeCovers } from "@/services/discovery/decade-covers";
import { listDecadeGenres } from "@/services/discovery/decade-genres";
import { listFamilyGenres } from "@/services/discovery/family-genres";
import { listFamilyPortraits, sceneArtistNames } from "@/services/discovery/family-portraits";
import { exploreListHref, parseExploreListParams } from "@/services/discovery/explore-params";
import { countWithMusic } from "@/services/genres/alphabet";
import { AXIS_LABEL_KEY, groupFamiliesByAxis } from "@/services/genres/families";
import { SOUND_GENRE } from "@/services/genres/faces";
import { listGenreIndex } from "@/services/genres/genre-index";
import { parseFamilyKey } from "@/services/genres/read";
import { capitalize, genreDisplayName, genreLocaleOf } from "@/services/genres/names";
import type { GenreRow } from "@/db/schema";
import type { ReleaseGroupCategory } from "@/lib/api/schemas/catalog";
import { withClientMessages } from "@/i18n/client-messages";

interface ExplorePageProps {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ cruce?: string | string[]; proximos?: string; novedades?: string; decada?: string; anio?: string; familia?: string; genero?: string; tipo?: string; orden?: string; page?: string }>;
}

/** Filas de cada parte de Lanzamientos: el resto está en "Ver todo". */
const EXPLORE_RELEASE_ROWS = 4;

export async function generateMetadata({ params }: ExplorePageProps): Promise<Metadata> {
  await params;
  const t = await getTranslations("catalog.explore");
  return { title: t("pageTitle") };
}

async function ExplorePage({ params, searchParams }: ExplorePageProps) {
  const { locale } = await params;
  if (!isExploreEnabled()) redirect({ href: "/", locale });

  const t = await getTranslations("catalog.explore");
  const tCommon = await getTranslations("common");
  const tCat = await getTranslations("catalog.artist");
  const tGenres = await getTranslations("catalog.genres");
  const raw = await searchParams;
  const { decada, familia, genero, proximos, novedades } = raw;
  const listParams = parseExploreListParams(raw);
  const listOptions = { category: listParams.category, sort: listParams.sort };

  const categoryLabels = {
    studio: tCat("categories.studio"),
    single_ep: tCat("categories.single_ep"),
    compilation: tCat("categories.compilation"),
    live_other: tCat("categories.live_other"),
  } satisfies Record<ReleaseGroupCategory, string>;
  const coverLabel = t("albumCoverLabel");
  // Sesión para el menú de acciones de cada disco (openspec: extend-album-quick-actions); antes
  // las tarjetas trataban a todos como anónimos.
  const authenticated = (await getCurrentUser()) !== null;
  const dateLabelsFor = (albums: { id: string; firstReleaseDate: string | null }[]): Record<string, string> => {
    const labels: Record<string, string> = {};
    for (const album of albums) {
      const label = releaseDateLabel(album.firstReleaseDate, locale);
      if (label) labels[album.id] = label;
    }
    return labels;
  };
  // Cuenta regresiva de "Próximos lanzamientos" sobre la carátula ("En 5 días", "Mañana", "Hoy"): la fecha
  // sola obligaba a calcular cuánto falta, y el riel quedaba idéntico al de Novedades.
  const countdownsFor = (albums: { id: string; firstReleaseDate: string | null }[]): Record<string, string> => {
    const labels: Record<string, string> = {};
    for (const album of albums) {
      const days = daysUntilRelease(album.firstReleaseDate);
      if (days !== undefined) labels[album.id] = t("countdown", { days });
    }
    return labels;
  };
  const listProps = { params: listParams, categoryLabels, coverLabel, authenticated };

  // --- Vista filtrada: prioridad década > familia > género; solo la década se refina. Los cortes hermanos
  // conservan el tipo y el orden elegidos. ---
  if (decada !== undefined) {
    const decade = Number(decada);
    const decadeName = isValidDecade(decade) ? decadeLabel(decade, locale) : decada.trim();
    // Un año que no es de la década (`?anio=1985` en `?decada=1990`, `?anio=abc`) se ignora y se muestra la década completa.
    const rawYear = Array.isArray(raw.anio) ? raw.anio[0] : raw.anio;
    const yearValue = rawYear === undefined || rawYear.trim() === "" ? Number.NaN : Number(rawYear);
    const year = Number.isInteger(yearValue) && yearValue >= decade && yearValue <= decade + 9 ? yearValue : undefined;
    // El género y la familia refinan la década (`?decada=1980&genero=hard-rock`, `?decada=1980&familia=rock`); si vienen los dos manda el
    // género, que es más preciso, y una familia desconocida se ignora (openspec: redesign-explore-cross-phase1).
    const rawGenre = (Array.isArray(genero) ? genero[0] : genero)?.trim();
    const genreSlug = rawGenre ? rawGenre : undefined;
    const family = genreSlug ? null : parseFamilyKey((Array.isArray(familia) ? familia[0] : familia) ?? "");
    const familyName = family ? tGenres(`families.${family}`) : "";
    const ifInvalid = <T,>(empty: T) => (error: unknown) => {
      if (error instanceof ApiError && error.code === "VALIDATION_ERROR") return empty;
      throw error;
    };
    type DecadeListing = AlbumPage & { genre: GenreRow | null };
    const emptyListing: DecadeListing = { albums: [], page: listParams.page, pageSize: 0, hasNext: false, genre: null };
    const listing: Promise<DecadeListing> = genreSlug
      ? listAlbumsByGenre(genreSlug, listParams.page, { ...listOptions, decade, year })
      : family
        ? listAlbumsByFamily(family, listParams.page, { ...listOptions, decade, year }).then((found) => ({ ...found, genre: null }))
        : listAlbumsByDecade(decade, listParams.page, { ...listOptions, year }).then((found) => ({ ...found, genre: null }));
    const [result, decades, decadeYears, decadeGenres, decadeCovers] = await Promise.all([
      listing.catch(ifInvalid(emptyListing)),
      listDecades(),
      listDecadeYears(decade).catch(ifInvalid([] as number[])),
      listDecadeGenres(decade),
      listDecadeCovers(),
    ]);
    const genre = result.genre ?? null;
    const currentGenre = genre?.slug ?? genreSlug;
    // Lo que refina la década además del año: el género o la familia. El título y la miga lo nombran igual.
    const refinement = genre ? genreDisplayName(genre, genreLocaleOf(locale)) : (genreSlug ?? familyName);
    // Tipos con discos en el corte actual: los demás chips de tipo salen deshabilitados.
    const availableCategories = await listDecadeCategories(decade, { year, genreId: genre?.id, family: family ?? undefined }).catch(ifInvalid([] as ReleaseGroupCategory[]));

    // Cada chip conserva el resto de refinamientos y el tipo y el orden elegidos; la página vuelve a la 1.
    const cutHref = (cut: { decade?: number; year?: number; genre?: string; family?: string }) => {
      const parts = [`decada=${cut.decade ?? decade}`];
      if (cut.year !== undefined) parts.push(`anio=${cut.year}`);
      if (cut.genre !== undefined) parts.push(`genero=${encodeURIComponent(cut.genre)}`);
      if (cut.family !== undefined) parts.push(`familia=${cut.family}`);
      return `/explore?${parts.join("&")}`;
    };
    const chipHref = (cut: Parameters<typeof cutHref>[0]) => exploreListHref(cutHref(cut), listParams, { page: 1 });
    const decadePlainHref = cutHref({});
    const kept = { genre: currentGenre, family: family ?? undefined };
    const baseHref = cutHref({ year, ...kept });

    // Con mayúscula inicial, como las familias de la portada ("Rock", no "rock"): la taxonomía guarda los nombres en minúscula.
    const genreLinks = decadeGenres.map((item) => ({
      key: item.slug,
      label: capitalize(genreDisplayName(item, genreLocaleOf(locale)), locale),
      href: chipHref({ year, genre: item.slug }),
      current: item.slug === currentGenre,
    }));
    // Un género de la URL que no está entre los de la fila se agrega al final, marcado.
    if (genre && !genreLinks.some((link) => link.key === genre.slug)) {
      genreLinks.push({ key: genre.slug, label: capitalize(refinement, locale), href: chipHref({ year, genre: genre.slug }), current: true });
    }

    // Con una familia, «Todo Rock» va antes que los géneros: elegir uno la sustituye.
    if (family) genreLinks.unshift({ key: `familia-${family}`, label: t("facetWholeFamily", { family: familyName }), href: chipHref({ year, family }), current: true });

    // Datos de la portada: cuántos álbumes tiene la década en el catálogo y qué años abarca.
    const numberFormat = new Intl.NumberFormat(locale, { useGrouping: "always" });
    const decadeCount = decades.find((bucket) => bucket.decade === decade)?.count;
    const yearsSpan = decadeYears.length > 0 ? `${Math.min(...decadeYears)}–${Math.max(...decadeYears)}` : null;
    const decadeStats = [
      decadeCount !== undefined ? t("albumCount", { count: decadeCount, formatted: numberFormat.format(decadeCount) }) : null,
      yearsSpan,
    ]
      .filter(Boolean)
      .join(" · ");

    return (
      <FilteredAlbumList
        {...listProps}
        heading={
          refinement && year !== undefined
            ? t("decadeGenreYearHeading", { genre: refinement, year })
            : refinement
              ? t("decadeGenreHeading", { genre: refinement, decade: decadeName.toLowerCase() })
              : year !== undefined
                ? t("yearResultsHeading", { year })
                : t("decadeResultsHeading", { decade: decadeName.toLowerCase() })
        }
        // Un nivel por refinamiento: Explorar / década / año / género, con el último sin enlace.
        parentCrumbs={[
          ...(refinement || year !== undefined ? [{ label: decadeName, href: decadePlainHref }] : []),
          ...(refinement && year !== undefined ? [{ label: String(year), href: cutHref({ year }) }] : []),
        ]}
        crumb={refinement ? refinement : year !== undefined ? String(year) : decadeName}
        result={result}
        artistNames={await albumArtistNames(result.albums.map((album) => album.id))}
        baseHref={baseHref}
        hero={{
          display: year !== undefined ? String(year) : `${decade}s`,
          stats: decadeStats,
          covers: decadeCovers.get(decade) ?? [],
        }}
        typeAsSelect
        selects={
          genreLinks.length > 0
            ? [
                {
                  key: "genero",
                  label: t("facetGenre"),
                  options: [
                    { key: "all", label: t("facetAllGenres"), href: chipHref({ year }), current: !currentGenre && !family },
                    ...genreLinks,
                  ],
                },
              ]
            : undefined
        }
        availableCategories={availableCategories}
        related={genre ? { href: `${genreHref(genre.slug)}?tab=albums&decada=${decade}`, label: t("genrePageLink", { genre: refinement }) } : undefined}
        clearHref={refinement || year !== undefined ? decadePlainHref : undefined}
        facets={[
          {
            label: t("facetYear"),
            links: [
              { key: "all", label: t("decadeAllYears"), href: chipHref(kept), current: year === undefined },
              ...decadeYears.map((value) => ({
                key: String(value),
                label: String(value),
                href: chipHref({ year: value, ...kept }),
                current: value === year,
              })),
            ],
            // Las demás décadas conservan el género, el tipo y el orden y quitan el año: comparar una época con otra dentro de un género.
            menu: {
              label: t("otherDecades"),
              links: [...decades]
                .sort((a, b) => a.decade - b.decade)
                .map((bucket) => ({
                  key: String(bucket.decade),
                  label: decadeLabel(bucket.decade, locale),
                  href: chipHref({ decade: bucket.decade, ...kept }),
                  current: bucket.decade === decade,
                })),
            },
          },
        ]}
      />
    );
  }
  if (familia !== undefined) {
    const [result, families, familyGenres, portraits, genreIndex] = await Promise.all([
      listAlbumsByFamily(familia, listParams.page, listOptions),
      listExploreFamilies(),
      listFamilyGenres(familia.trim()),
      listFamilyPortraits(),
      // Solo para dos enlaces: sin él la vista sigue (el error ya queda registrado).
      listGenreIndex().catch(() => []),
    ]);
    const family = result.family ? tGenres(`families.${result.family}`) : familia.trim();
    const heading = t("familyResultsHeading", { family });
    const familyGenreCount = countWithMusic(genreIndex, result.family);
    const soundGenre = result.family ? genreIndex.find((item) => item.slug === SOUND_GENRE.get(result.family!)) : undefined;
    return (
      <FilteredAlbumList
        {...listProps}
        heading={heading}
        header={
          result.family ? (
            <FamilyHero
              name={family}
              heading={heading}
              portraits={portraits.faces.get(result.family) ?? []}
              genrePage={
                soundGenre && {
                  href: genreHref(soundGenre.slug),
                  label: t("familyGenrePage", { genre: capitalize(genreDisplayName(soundGenre, genreLocaleOf(locale)), locale) }),
                }
              }
            />
          ) : undefined
        }
        crumb={family}
        result={result}
        artistNames={await albumArtistNames(result.albums.map((album) => album.id))}
        baseHref={`/explore?familia=${encodeURIComponent(result.family ?? familia.trim())}`}
        // Los géneros más grandes de la familia, cada uno con su página completa: la forma de seguir navegando hacia dentro.
        topics={{
          label: t("familyGenresLabel", { family }),
          links: familyGenres.map((item) => ({
            key: item.slug,
            label: genreDisplayName(item, genreLocaleOf(locale)),
            href: genreHref(item.slug),
          })),
          more:
            result.family && familyGenreCount > familyGenres.length
              ? { href: `/genres?familia=${result.family}`, label: t("familyAllGenres", { count: familyGenreCount, family }) }
              : undefined,
        }}
        siblings={{
          label: t("otherFamilies"),
          // Una fila de chips con todas las familias empujaba el primer disco bajo el pliegue: van en un desplegable cerrado.
          collapsed: true,
          links: groupFamiliesByAxis(families, (bucket) => bucket.key).flatMap(({ axis, items }) =>
            items.map((bucket) => ({
              key: bucket.key,
              label: tGenres(`families.${bucket.key}`),
              href: exploreListHref(`/explore?familia=${bucket.key}`, listParams, { page: 1 }),
              current: bucket.key === result.family,
              group: t(`genreBlocks.${AXIS_LABEL_KEY[axis]}`),
            })),
          ),
        }}
      />
    );
  }
  if (genero !== undefined) {
    const result = await listAlbumsByGenre(genero, listParams.page, listOptions);
    const genre = result.genre ? genreDisplayName(result.genre, genreLocaleOf(locale)) : genero.trim();
    return (
      <FilteredAlbumList
        {...listProps}
        heading={t("genreResultsHeading", { genre })}
        crumb={genre}
        result={result}
        artistNames={await albumArtistNames(result.albums.map((album) => album.id))}
        baseHref={`/explore?genero=${encodeURIComponent(result.genre?.slug ?? genero.trim())}`}
        related={result.genre ? { href: genreHref(result.genre.slug), label: t("genrePageLink", { genre }) } : undefined}
      />
    );
  }

  // --- Listados cronológicos de lanzamientos (orden fijo): el selector de orden no aplica y el `orden`
  // de la URL se descarta. Prioridad: próximos > novedades. Los dos se enlazan como cortes hermanos. ---
  const fixedOrderParams = { ...listParams, sort: "best" as const };
  const releaseSiblings = (current: "novedades" | "proximos") => ({
    label: t("releasesNavLabel"),
    links: [
      {
        key: "novedades",
        label: t("newReleasesHeading"),
        href: exploreListHref("/explore?novedades=1", fixedOrderParams, { page: 1 }),
        current: current === "novedades",
      },
      {
        key: "proximos",
        label: t("upcomingHeading"),
        href: exploreListHref("/explore?proximos=1", fixedOrderParams, { page: 1 }),
        current: current === "proximos",
      },
    ],
  });

  if (proximos === "1") {
    const result = await listUpcomingAlbums(listParams.page, { category: listParams.category });
    return (
      <FilteredAlbumList
        {...listProps}
        params={fixedOrderParams}
        siblings={releaseSiblings("proximos")}
        heading={t("upcomingResultsHeading")}
        crumb={t("upcomingCrumb")}
        result={result}
        artistNames={await albumArtistNames(result.albums.map((album) => album.id))}
        baseHref="/explore?proximos=1"
        hideSort
        dateLabels={dateLabelsFor(result.albums)}
        stats={countdownsFor(result.albums)}
      />
    );
  }
  if (novedades === "1") {
    const result = await listNewAlbums(listParams.page, { category: listParams.category });
    return (
      <FilteredAlbumList
        {...listProps}
        params={fixedOrderParams}
        siblings={releaseSiblings("novedades")}
        heading={t("newReleasesResultsHeading")}
        crumb={t("newReleasesHeading")}
        result={result}
        artistNames={await albumArtistNames(result.albums.map((album) => album.id))}
        baseHref="/explore?novedades=1"
        hideSort
        dateLabels={dateLabelsFor(result.albums)}
      />
    );
  }

  // --- Portada ---
  // Las colecciones destacadas se regeneran cada semana bajo demanda, después de responder.
  const [explore, recentCeremonies, hallClasses] = await Promise.all([
    getExplorePage(),
    listLatestCeremoniesByAward(),
    listHallOfFameClasses(),
    ensureCollectionsFresh(),
  ]);
  const families = splitFamilies(explore.families);
  const [cross, railArtistNames] = await Promise.all([
    getExploreCross(parseCross(Array.isArray(raw.cruce) ? raw.cruce[0] : raw.cruce), families.sounds.map((bucket) => bucket.key)),
    albumArtistNames([explore.newReleases, explore.upcoming, explore.topRated, explore.popular.albums?.items ?? []].flat().map((album) => album.id)),
  ]);
  // La nota de cada disco de "Mejor valorados" (estrellas o 1–100 a elección) y su selector.
  const topRatedCommunity = await topRatedRail(explore.topRated);
  const hasCommunity = Boolean(explore.popular.albums || explore.popular.artists || explore.popular.songs) || explore.topRated.length > 0;
  const familyLink = (bucket: FamilyBucket): FamilyLink => ({
    key: bucket.key,
    label: tGenres(`families.${bucket.key}`),
    href: `/explore?familia=${bucket.key}`,
  });
  // Cruce de género y década (openspec: redesign-explore-cross-phase1): los sonidos con su foto y las décadas con álbumes.
  const crossSounds = families.sounds.map((bucket) => ({
    key: bucket.key,
    label: tGenres(`families.${bucket.key}`),
    portrait: explore.portraits.sounds.get(bucket.key) ?? null,
  }));
  const sceneEntry = (bucket: FamilyBucket): SceneEntry => {
    const { artists = [], genres = [] } = explore.sceneHighlights.get(bucket.key) ?? {};
    const portraits = explore.portraits.scenes.get(bucket.key) ?? [];
    const names = genres.map((item) => genreDisplayName(item, genreLocaleOf(locale)));
    // Un único género repite el nombre de la escena («K-pop y Corea · k-pop»): no se muestra.
    const genreNames = names.length > 1 ? names.map((name, i) => (i === 0 ? capitalize(name, locale) : name)) : [];
    return { ...familyLink(bucket), portraits, artists: sceneArtistNames(portraits, artists), genres: genreNames };
  };
  const crossDecades = explore.decades.filter((bucket) => bucket.decade >= MOSAIC_FIRST_DECADE).map((bucket) => bucket.decade);
  const earlierDecades = explore.decades
    .filter((bucket) => bucket.decade < MOSAIC_FIRST_DECADE)
    .map((bucket) => ({ decade: bucket.decade, label: decadeLabel(bucket.decade, locale), href: `/explore?decada=${bucket.decade}` }));
  // Navegación rápida: una entrada por cada sección que se renderiza (mismos datos que cada sección usa para omitirse),
  // en el orden de la página.
  // Lanzamientos (openspec: redesign-explore-phase3): novedades y próximos como las dos partes del horario de Inicio, con la
  // cuenta regresiva como estado de los próximos. Una novedad no lleva estado: ya está publicada por definición.
  const toRelease = (section: HomeRelease["section"]) => (album: (typeof explore.newReleases)[number]): HomeRelease[] =>
    album.firstReleaseDate
      ? [
          {
            id: album.id,
            title: album.title,
            artist: railArtistNames[album.id] ?? "",
            coverThumbUrl: album.coverThumbUrl,
            releaseDate: album.firstReleaseDate,
            section,
            badge: null,
          },
        ]
      : [];
  const releaseRows = [...explore.newReleases.flatMap(toRelease("recent")), ...explore.upcoming.flatMap(toRelease("upcoming"))];
  const releaseStatus = (release: HomeRelease) => {
    const days = release.section === "upcoming" ? daysUntilRelease(release.releaseDate) : undefined;
    return days !== undefined ? { label: t("countdown", { days }), tone: "upcoming" as const } : null;
  };
  const jumpItems = [
    { id: "generos", label: t("jump.cross"), visible: cross !== null },
    { id: "escenas", label: t("jump.scenes"), visible: families.scenes.length + families.other.length > 0 },
    { id: "colecciones", label: t("jump.collections"), visible: explore.collections.length > 0 },
    { id: "comunidad", label: t("jump.community"), visible: hasCommunity },
    { id: "lanzamientos", label: t("jump.releases"), visible: releaseRows.length > 0 },
    {
      id: "premios",
      label: recentCeremonies.length > 0 ? t("jump.awards") : t("jump.hallOfFame", { count: hallClasses.length }),
      visible: recentCeremonies.length + hallClasses.length > 0,
    },
  ].filter((item) => item.visible);

  return (
    // Mismo contenedor ancho que Inicio (openspec: redesign-explore-phase1). Las secciones guardan espacio arriba para la
    // cabecera global y la barra de pasillos al saltar a su ancla.
    <main className="mx-auto flex min-h-screen w-full max-w-[88rem] flex-col items-start gap-16 px-4 pb-16 pt-10 sm:px-8 lg:gap-24 xl:px-12 [&_section[id]]:scroll-mt-32">
      {/* El cruce lleva el título de la página (openspec: redesign-explore-cross-phase1). La barra de pasillos va después y como hija
          directa del `main`, para quedar fija durante el resto de la portada. */}
      <div className="-mb-10 flex w-full flex-col gap-3 lg:-mb-[4.5rem]">
        <Breadcrumbs items={[{ label: tCommon("home"), href: "/" }, { label: t("heading") }]} />
        {cross ? (
          <ExploreCross
            initial={cross}
            sounds={crossSounds}
            decades={crossDecades}
            earlier={earlierDecades}
            earlierLabel={t("beforeDecade", { year: String(MOSAIC_FIRST_DECADE) })}
            coverLabel={coverLabel}
            authenticated={authenticated}
            credits={<PhotoCredits collapsed sides={crossSounds.flatMap((sound) => sound.portrait ?? [])} />}
          />
        ) : (
          <>
            <h1 className="font-display text-[clamp(2.5rem,5vw,4rem)] font-bold leading-[0.95] tracking-[-0.035em] text-paper">{t("heading")}</h1>
            <Link
              href="/genres"
              className="inline-flex min-h-11 w-fit items-center font-display text-[0.9375rem] text-paper underline decoration-ink-border underline-offset-4 transition-colors hover:text-amber"
            >
              {t("crossAllGenres")}
            </Link>
          </>
        )}
      </div>
      <ExploreJumpNav label={t("jump.label")} items={jumpItems} />

      {/* Escenas después de los sonidos del cruce: el otro eje del catálogo (ADR 0097). */}
      <GenreScenes
        heading={t("scenesHeading")}
        description={t("genreBlocks.scenesDescription")}
        labels={{ moreScenes: t("genreBlocks.moreScenes"), other: t("genreBlocks.other") }}
        scenes={families.scenes.map(sceneEntry)}
        moreScenes={families.moreScenes.map(familyLink)}
        other={families.other.map(familyLink)}
      />

      {/* Colecciones en el mosaico de Inicio (ADR 0038, openspec: redesign-explore-phase2): las curadas a mano y las generadas por
          plantilla mezcladas, hasta seis, con su familia como sello. Las demás, en "Ver todas",
          también las que repetirían otra sección de esta página (redesign-explore-cross-phase2). */}
      {explore.collections.length > 0 ? (
        <section id="colecciones" aria-labelledby="explore-collections-heading" className="flex w-full flex-col gap-5">
          <SectionHeading
            id="explore-collections-heading"
            title={t("collectionsHeading")}
            description={t("collectionsDescription")}
            seeAll={{ href: "/explore/collections", label: t("seeAllCollections") }}
          />
          <CollectionMosaic
            collections={explore.collections}
            curatorUsername={CURATOR_USERNAME}
            itemsLabel={(count) => t("collectionItems", { count })}
            labelledBy="explore-collections-heading"
            familyLabel={(family) => t(`collectionFamilies.${family}`)}
          />
        </section>
      ) : null}

      {/* Los cuatro rankings de la comunidad en una sección (openspec: redesign-explore-cross-phase2), después del catálogo. */}
      <PopularNow
        section={explore.popular}
        topRated={{
          albums: explore.topRated,
          stats: topRatedCommunity.stats,
          actions: topRatedCommunity.headerActions,
          description: t("topRatedDescription", { min: MIN_RATINGS_PER_ALBUM }),
        }}
        heading={t("communityHeading")}
        tabsLabel={t("popularTabsLabel")}
        tabLabels={{
          albums: t("popularTabs.albums"),
          artists: t("popularTabs.artists"),
          songs: t("popularTabs.songs"),
          topRated: t("topRatedHeading"),
        }}
        windowDescription={(window) => t(`popularWindow.${window}`)}
        onePerArtistLabel={t("onePerArtist")}
        peopleLabel={(count) => t("popularPeople", { count })}
        categoryLabels={categoryLabels}
        artistNames={railArtistNames}
        authenticated={authenticated}
      />

      {releaseRows.length > 0 ? (
        <section id="lanzamientos" aria-labelledby="explore-releases-heading" className="flex w-full flex-col gap-5">
          <SectionHeading
            id="explore-releases-heading"
            title={t("releasesHeading")}
            description={t("releasesDescription", { recent: NEW_RELEASE_WINDOW_DAYS, upcoming: UPCOMING_WINDOW_DAYS })}
          />
          <ReleaseTimetable
            releases={releaseRows}
            locale={locale}
            labelledBy="explore-releases"
            partIds={{ recent: "novedades", upcoming: "proximos" }}
            status={releaseStatus}
            visibleRows={EXPLORE_RELEASE_ROWS}
            seeAll={{
              recent: { href: "/explore?novedades=1", label: t("seeAll") },
              upcoming: { href: "/explore?proximos=1", label: t("seeAll") },
            }}
            labels={{
              recent: t("newReleasesHeading"),
              upcoming: t("upcomingHeading"),
            }}
          />
        </section>
      ) : null}

      <AwardsExploreSection ceremonies={recentCeremonies} halls={hallClasses} />
    </main>
  );
}

export default withClientMessages("(catalog)/explore/page", ExplorePage);
