import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { ArtistDiscography } from "@/components/artist/ArtistDiscography";
import { ArtistTierCta } from "@/components/laminas/ArtistTierCta";
import { ArtistTierListsShelf } from "@/components/laminas/ArtistTierListsShelf";
import { MissingReleaseButton } from "@/components/catalog-reports/MissingReleaseButton";
import { Link } from "@/i18n/navigation";
import { SearchOriginNotice } from "@/components/catalog/search-results/SearchOriginNotice";
import { artistSegment } from "@/lib/catalog-links";
import { resolveCatalogRoute } from "@/lib/catalog-route";
import { parseCatalogSegment } from "@/lib/slug";
import { DISCOGRAPHY_SECTIONS, type DiscographySection } from "@/services/catalog/discography-sections";
import { loadArtist, loadCanCurate, loadDiscography, loadDiscographyMarks, loadOwnArtistTierList, loadSession } from "../artist-data";
import { withClientMessages } from "@/i18n/client-messages";

// Pestaña Discografía, la activa por defecto (openspec: redesign-artist-page, capability
// `artist-discography-view`). La sección vive en `?section=`: un valor desconocido o una
// sección vacía cae en la por defecto (Principal, o la primera con discos). Los grupos de una
// persona están en su pestaña Bandas (openspec: add-artist-members-tab), sin mezclar sus discos.

interface ArtistDiscographyPageProps {
  params: Promise<{ id: string }>;
  // `from=search&q=`: la búsqueda redirigió acá por coincidencia exacta única
  // (openspec: redesign-scoped-search) — se ofrece volver a la lista.
  searchParams?: Promise<{ section?: string | string[]; from?: string | string[]; q?: string | string[] }>;
}

function isSection(value: unknown): value is DiscographySection {
  return typeof value === "string" && (DISCOGRAPHY_SECTIONS as readonly string[]).includes(value);
}

async function ArtistDiscographyPage({ params, searchParams }: ArtistDiscographyPageProps) {
  const { id: segment } = await params;
  const parsed = parseCatalogSegment(segment);
  if (!parsed) notFound();
  const query = (await searchParams) ?? {};
  const fromSearch = query.from === "search" && typeof query.q === "string" && query.q.trim() ? query.q.trim() : null;

  const artist = await loadArtist(parsed.id);
  if (!artist) notFound();
  resolveCatalogRoute({
    locale: await getLocale(),
    kind: "artist",
    segment,
    canonical: artistSegment(artist.name, artist.id),
    searchParams: query,
  });
  const session = await loadSession();
  const [view, marks, ownTierList] = await Promise.all([
    loadDiscography(artist.id),
    session ? loadDiscographyMarks(session.user.id, artist.id) : Promise.resolve(null),
    session ? loadOwnArtistTierList(session.user.id, artist.id) : Promise.resolve(null),
  ]);
  // "Agregar disco a mano" solo para quien cura y en un artista que viene de MusicBrainz (add-manual-releases).
  const canCurate = session && artist.mbid ? await loadCanCurate(session.user.id) : false;
  const tManual = canCurate ? await getTranslations("common.curationConsole") : null;
  const sections = view?.sections ?? [];
  const requested = isSection(query.section) ? query.section : null;
  const activeSection =
    requested && sections.some((s) => s.key === requested) ? requested : (sections[0]?.key ?? "main");

  // «Arma la tuya» (openspec: add-artist-community-tiers): solo en el estante de tier lists, justo bajo la discografía; la vista Tier sin
  // votos no la repite.
  const tierCta = (
    <ArtistTierCta artistId={artist.id} artistName={artist.name} signedIn={session !== null} ownTierListId={ownTierList?.id ?? null} />
  );

  return (
    // `display: contents`: Next hace `scrollIntoView` sobre el primer elemento de la página al navegar (por ejemplo
    // desde la búsqueda) y salta los que no generan caja; así no se entra a media página, en la discografía.
    <div className="contents">
      {fromSearch ? <SearchOriginNotice query={fromSearch} /> : null}
      <ArtistDiscography
        artistId={artist.id}
        artistName={artist.name}
        sections={sections}
        activeSection={activeSection}
        bestRatedId={view?.bestRatedId ?? null}
        marks={marks}
        discographyComplete={artist.discographyCompleteAt !== null}
      />
      {session ? (
        <div className="flex flex-wrap items-center gap-x-4">
          <MissingReleaseButton artistId={artist.id} artistName={artist.name} />
          {tManual ? (
            <Link href={`/curation/releases/new?artist=${artist.id}`} className="inline-flex min-h-10 items-center font-data text-xs text-amber underline underline-offset-4">
              {tManual("addManually")}
            </Link>
          ) : null}
        </div>
      ) : null}
      <Suspense fallback={null}>
        <ArtistTierListsShelf artistId={artist.id} artistName={artist.name} readerId={session?.user.id ?? null} hasOwnTierList={ownTierList !== null} cta={tierCta} />
      </Suspense>
    </div>
  );
}

export default withClientMessages("(catalog)/artist/[id]/(tabs)/page", ArtistDiscographyPage);
