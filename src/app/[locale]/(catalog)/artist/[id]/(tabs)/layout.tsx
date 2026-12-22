import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { GenreChips } from "@/components/genres/GenreChips";
import { getArtistGenres } from "@/services/genres/display";
import { getArtistAwards } from "@/services/awards/artist-awards";
import { artistSegment } from "@/lib/catalog-links";
import { isCanonicalSegment } from "@/lib/catalog-route";
import { ArtistCommunity, hasCommunity } from "@/components/artist/ArtistCommunity";
import { ArtistCommunitySection } from "@/components/artist/ArtistCommunitySection";
import { ArtistFollowInvite, ArtistIdentity, ArtistMeta, ArtistOutbound, ArtistPhotoCredit, ArtistPortrait } from "@/components/artist/ArtistHeader";
import { ArtistStage } from "@/components/artist/ArtistStage";
import { WALL_MIN, portraitFallback, portraitFallbackItems, stageBackdrop, stageCovers, stagePortrait } from "@/components/artist/artist-stage";
import { resolveStageCovers, stageCoversToResolve } from "@/services/catalog/stage-covers";
import { ArtistRelationPanel } from "@/components/artist/ArtistRelationPanel";
import { ArtistTabs } from "@/components/artist/ArtistTabs";
import { ARTIST_TABS_ANCHOR, lineupTabOf } from "@/components/artist/lineup-fact";
import { itemListsHref } from "@/components/lists/lists-shared";
import { Comments } from "@/components/social/Comments";
import { loadCommentViewer } from "@/services/auth/session-avatar";
import { correctionEditLink, correctionNotice } from "@/components/catalog-reports/correction-notice";
import { SuggestPhotoButton } from "@/components/catalog-reports/PhotoSuggestion";
import { ReportDataButton } from "@/components/catalog-reports/ReportDataButton";
import { RevertPhotoButton } from "@/components/catalog-reports/RevertPhotoButton";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { ShareAction } from "@/components/share/ShareAction";
import { DuelAction, HeaderActions } from "@/components/duels/DuelAction";
import { MoreMenu } from "@/components/ui/MoreMenu";
import { DISCOGRAPHY_MIN_DISCS } from "@/lib/laminas/discography";
import { parseCatalogSegment } from "@/lib/slug";
import type { ReleaseGroupCategory } from "@/lib/api/schemas/catalog";
import { scheduleArtistProfileRefresh } from "@/services/catalog/artist-profile-sync";
import type { ProfileLocale } from "@/services/catalog/artist-profile-read";
import { listComments, resolveSocialTarget } from "@/services/social";
import {
  loadArtist,
  loadCanCurate,
  loadCanModerate,
  loadCommunityStats,
  loadDiscography,
  loadDiscographyLaminaHref,
  loadLineup,
  loadOwnArtistTierList,
  loadPersonalState,
  loadProfile,
  loadSession,
} from "../artist-data";
import { withClientMessages } from "@/i18n/client-messages";
import { buildShareMetadata } from "@/services/share/metadata";

// Layout común de la página de artista (openspec: redesign-artist-page, design D1): la portada, la barra de pestañas y
// los comentarios se renderizan una vez; cada pestaña es un segmento propio. La portada (openspec:
// modernize-artist-page-phase1) va a todo el ancho con el fondo de carátulas, el retrato, la identidad, la ficha y la
// acción principal: «Seguir a {artista}» sin sesión o el panel «Tu relación» con sesión, en una columna a la derecha.

interface ArtistLayoutProps {
  children: ReactNode;
  params: Promise<{ id: string }>;
}

type ArtistType = "person" | "group" | "various" | "unknown";

export async function generateMetadata({ params }: ArtistLayoutProps): Promise<Metadata> {
  const { id } = await params;
  const parsed = parseCatalogSegment(id);
  if (!parsed) return {};
  const artist = await loadArtist(parsed.id);
  // La respuesta será un 308: sin metadatos para compartir que nadie va a leer.
  if (artist && !isCanonicalSegment(id, artistSegment(artist.name, artist.id))) return {};
  return artist ? { title: artist.name, ...(await buildShareMetadata("artist", parsed.id, await getLocale())) } : {};
}

async function ArtistLayout({ children, params }: ArtistLayoutProps) {
  const { id } = await params;
  const parsed = parseCatalogSegment(id);
  if (!parsed) notFound();
  const artist = await loadArtist(parsed.id);
  if (!artist) notFound();
  // Dirección no canónica (id pelado, slug viejo): la pestaña responde el 308 conservando subruta y query, así que la
  // portada no se carga (ni se programa el refresco del perfil) para tirarla.
  if (!isCanonicalSegment(id, artistSegment(artist.name, artist.id))) return children;

  const t = await getTranslations("catalog.artist");
  const tCommon = await getTranslations("common");
  const locale = (await getLocale()) as ProfileLocale;
  const type = (["person", "group", "various", "unknown"].includes(artist.type) ? artist.type : "unknown") as ArtistType;

  // La ficha y Wikimedia se actualizan en segundo plano cada 30 días (enrich-artist-profile).
  scheduleArtistProfileRefresh(artist);
  const session = await loadSession();
  const userId = session?.user.id ?? null;
  const viewer = await loadCommentViewer(session?.user);
  const socialTarget = await resolveSocialTarget("artist", artist.id);

  const [discography, profile, stats, personal, lineup, comments, canModerate, artistGenres, awards] = await Promise.all([
    loadDiscography(artist.id),
    loadProfile(artist.id, locale),
    loadCommunityStats(artist.id),
    userId ? loadPersonalState(userId, artist.id) : Promise.resolve(null),
    loadLineup(artist.id),
    listComments(socialTarget, 1, 20, userId),
    userId ? loadCanModerate(userId) : Promise.resolve(false),
    getArtistGenres(artist.id),
    getArtistAwards(artist.id),
  ]);
  if (!profile) notFound();

  // Sugerencias de foto (openspec: add-artist-photo-suggestions): solo artistas de MusicBrainz sin retiro a pedido. La
  // API vuelve a comprobarlo todo.
  const acceptsPhoto = Boolean(userId && artist.mbid && type !== "various" && !artist.photoBlockedAt);
  const canCurate = userId ? await loadCanCurate(userId) : false;
  const canRevertPhoto = canCurate && artist.photoOrigin === "curated";
  // La nota pública va al pie; el acceso para corregir, en el menú de la portada (openspec: simplify-artist-header).
  const corrected = await correctionNotice({ type: "artist", row: artist, canCurate: false });
  const editLink = await correctionEditLink({ type: "artist", row: artist, canCurate });
  const photoActions =
    acceptsPhoto && !profile.photo ? (
      <SuggestPhotoButton artistId={artist.id} artistName={artist.name} />
    ) : canRevertPhoto ? (
      <RevertPhotoButton artistId={artist.id} artistName={artist.name} />
    ) : null;

  const discographyHref =
    session && (personal?.rated?.count ?? 0) >= DISCOGRAPHY_MIN_DISCS ? await loadDiscographyLaminaHref(session.user.username, session.user.id, artist.id) : null;
  const categoryLabels = {
    studio: t("categories.studio"),
    single_ep: t("categories.single_ep"),
    compilation: t("categories.compilation"),
    live_other: t("categories.live_other"),
  } satisfies Record<ReleaseGroupCategory, string>;

  // Carátulas que faltan para llenar la portada, resueltas con un tiempo acotado (openspec: refine-artist-stage).
  const mainItems = discography?.sections.find((section) => section.key === "main")?.items ?? [];
  // Sin ninguna carátula resuelta en Principal, el retrato se respalda en las demás secciones (sin Apariciones), y también
  // se resuelven esas carátulas (openspec: add-artist-portrait-fallback).
  const mainHasCover = mainItems.some((item) => item.coverResolved && item.coverThumbUrl);
  const fallbackItems = mainHasCover || profile.photo ? [] : portraitFallbackItems(discography);
  const lateCovers = await resolveStageCovers([...stageCoversToResolve(mainItems, WALL_MIN), ...stageCoversToResolve(fallbackItems, 1)]);
  const covers = stageCovers(discography, lateCovers);
  const portrait = stagePortrait(
    profile.photo !== null,
    covers,
    discography?.bestRatedId ?? null,
    artist.name,
    covers.length === 0 ? portraitFallback(discography, lateCovers) : undefined,
  );
  const backdrop = stageBackdrop(covers, portrait.kind === "cover" ? portrait.cover.id : null);
  const frame = "mx-auto w-full max-w-[88rem] px-4 sm:px-8 xl:px-12";

  return (
    <main className="flex min-h-screen w-full flex-col">
      <ArtistStage backdrop={backdrop} credit={<ArtistPhotoCredit photo={portrait.kind === "photo" ? profile.photo : null} />}>
        <div className={`${frame} flex min-h-[min(56vh,500px)] flex-col justify-between gap-7 pb-9 pt-6`}>
          <Breadcrumbs
            items={[{ label: tCommon("home"), href: "/" }, { label: artist.name }]}
            action={
              <HeaderActions>
                <DuelAction entityType="artist" id={artist.id} />
                <ShareAction kind="artist" refId={artist.id} icon />
                {userId ? (
                  <MoreMenu label={t("moreActions")}>
                    {editLink}
                    {photoActions}
                    <ReportDataButton type="artist" id={artist.id} name={artist.name} suggestAnotherPhoto={acceptsPhoto && profile.photo !== null} />
                  </MoreMenu>
                ) : null}
              </HeaderActions>
            }
          />
          <header className="grid grid-cols-1 items-end gap-7 lg:grid-cols-[minmax(0,1fr)_auto]">
            <div className="flex min-w-0 flex-col items-start gap-4 sm:flex-row sm:items-end sm:gap-6">
              <ArtistPortrait name={artist.name} photo={profile.photo} portrait={portrait} />
              <div className="min-w-0 flex-1">
                <ArtistIdentity
                  name={artist.name}
                  description={profile.description}
                  meta={<ArtistMeta type={type} profile={profile} firstMainYear={discography?.firstMainYear ?? null} />}
                  genres={artistGenres.genres.length > 0 ? <GenreChips genres={artistGenres.genres} /> : null}
                />
              </div>
            </div>
            <div className="flex min-w-0 flex-col items-start gap-5 lg:max-w-[28rem] lg:items-end">
              {userId ? null : <ArtistFollowInvite name={artist.name} />}
              {hasCommunity(stats) ? <ArtistCommunity stats={stats} listsHref={itemListsHref({ type: "artist", id: artist.id })} /> : null}
              <ArtistOutbound type={type} profile={profile} name={artist.name} />
            </div>
          </header>
        </div>
      </ArtistStage>

      <div className={`${frame} flex flex-col gap-8 pb-12 pt-2`}>
        {/* Con sesión, «Tu relación» va en una franja bajo la portada: no estira la portada ni tapa el abanico
            (openspec: refine-artist-stage). */}
        {userId ? (
          <div className="pt-6">
            <ArtistRelationPanel
              artistId={artist.id}
              artistName={artist.name}
              state={personal}
              discographyHref={discographyHref}
              categoryLabels={categoryLabels}
            />
          </div>
        ) : null}
        {/* Alturas de las barras fijas: el encabezado del sitio y las pestañas (openspec: refine-artist-page-phase2, D4). */}
        <div
          id={ARTIST_TABS_ANCHOR}
          className="flex scroll-mt-[var(--site-header-h)] flex-col gap-6 [--artist-sticky-top:calc(var(--site-header-h)+var(--artist-tabs-h))] [--artist-tabs-h:2.375rem] [--site-header-h:3.625rem]"
        >
          <ArtistTabs
            artistId={artist.id}
            artistName={artist.name}
            hasBiography={profile.summary !== null}
            hasAwards={awards.ceremonies.length > 0}
            lineupTab={lineupTabOf(lineup)}
            hasConcerts={type === "group" || type === "person"}
          />
          {children}
        </div>

        {/* Comunidad (openspec: redesign-artist-community-board): en todas las pestañas, con los duelos y torneos dentro. */}
        <Suspense fallback={null}>
          <ArtistCommunitySection
            artistId={artist.id}
            artistName={artist.name}
            view={discography}
            readerId={userId}
            ownTierList={userId ? loadOwnArtistTierList(userId, artist.id) : Promise.resolve(null)}
          />
        </Suspense>

        {corrected}

        <div className="w-full max-w-3xl">
          <Comments
            target="artist"
            targetId={artist.id}
            initial={comments}
            authenticated={Boolean(userId)}
            userId={userId ?? undefined}
            canModerate={canModerate}
            targetName={artist.name}
            viewer={viewer}
            topics
          />
        </div>
      </div>
    </main>
  );
}

export default withClientMessages("(catalog)/artist/[id]/(tabs)/layout", ArtistLayout);
