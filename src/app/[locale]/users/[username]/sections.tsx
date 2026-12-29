import type { ReactNode } from "react";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { genreLocaleOf } from "@/services/genres/names";
import { identityGenreLabels } from "@/services/genres/read";
import { listUserDiary } from "@/services/diary/diary";
import { getFavoritesPreview } from "@/services/favorites/favorites";
import { listUserLists } from "@/services/lists/lists";
import { listVisibleCaminos } from "@/services/camino/camino";
import { getCollectionPreview } from "@/services/collection/collection";
import { getConcertPreview } from "@/services/concerts/concerts";
import { PhotoCredits } from "@/components/duels/PhotoCredits";
import { CreateMenu } from "@/components/play/CreateMenu";
import { createGroups, createOptions } from "@/components/play/TournamentsShell";
import { creditedFaces, ProfileGameCard } from "@/components/profiles/ProfileGameCard";
import { countProfileGames, listProfileGames, PROFILE_GAMES_SHOWN, totalOf } from "@/services/play/profile-games";
import { getTasteFingerprint } from "@/services/profiles/stats";
import { getShowcase } from "@/services/profiles/showcase";
import { getProfileInRotation } from "@/services/profiles/in-rotation";
import { getProfileReviews } from "@/services/profiles/reviews";
import { listProfileFollowedArtists } from "@/services/profiles/exploration";
import { getProfileRecency } from "@/services/profiles/recency";
import { getProfileAffinity } from "@/services/profiles/affinity";
import { getProfileRatingHighlights } from "@/services/rating-highlights/rating-highlights";
import { countPendingFollowRequests } from "@/services/social/following";
import type { ProfileView } from "@/services/profiles/profile-view";
import { ProfileAffinity } from "@/components/profiles/ProfileAffinity";
import { EditableBlock } from "@/components/profiles/EditableBlock";
import { ProfileCompletion, type CompletionPart } from "@/components/profiles/ProfileCompletion";
import { OwnerAvatarEditor } from "@/components/profiles/OwnerAvatarEditor";
import { OwnerIdentityEditor } from "@/components/profiles/OwnerIdentityEditor";
import { OwnerLinksEditor } from "@/components/profiles/OwnerLinksEditor";
import { OwnerMusicIdentityEditor } from "@/components/profiles/OwnerMusicIdentityEditor";
import { OwnerPromptsEditor } from "@/components/profiles/OwnerPromptsEditor";
import { OwnerShowcaseEditor } from "@/components/profiles/OwnerShowcaseEditor";
import { OwnerIdentityCardEditor } from "@/components/profiles/OwnerIdentityCardEditor";
import { IdentityStrip } from "@/components/profiles/IdentityStrip";
import { ProfileAnchors, type ProfileAnchor } from "@/components/profiles/ProfileAnchors";
import { ProfileReviews } from "@/components/profiles/ProfileReviews";
import { RatingHighlights } from "@/components/profiles/RatingHighlights";
import { InRotation } from "@/components/profiles/InRotation";
import { PinnedShowcase } from "@/components/profiles/PinnedShowcase";
import { IdentityCard } from "@/components/profiles/IdentityCard";
import { ProfileRail } from "@/components/profiles/ProfileRail";
import { ProfileRecency } from "@/components/profiles/ProfileRecency";
import { DiaryPreviewTable } from "@/components/diary/DiaryPreviewTable";
import { FavoritesPreview } from "@/components/favorites/FavoritesPreview";
import { ListsAndCaminosPreview, LISTS_AND_CAMINOS_PREVIEW } from "@/components/profiles/ListsAndCaminosPreview";
import { ProfileRow } from "@/components/profiles/ProfileRow";
import { CollectionPreview } from "@/components/collection/CollectionPreview";
import { ConcertsPreview } from "@/components/concerts/ConcertsPreview";
import { FollowersOnlyNote } from "@/components/profiles/FollowersOnlyNote";
import { OwnerAddAction, type OwnerAddKind } from "@/components/profiles/OwnerAddAction";
import { profileHasVisibleContent } from "@/services/profiles/visible-content";

// Secciones asíncronas del perfil, cada una envuelta por su propio <Suspense>
// en `page.tsx` para que nada bloquee la cabecera. Un estante colapsa cuando no
// tiene contenido visible y el visitante no es el dueño (spec social-profiles,
// "Estante de contenido vacío"); el dueño ve el estante vacío para agregar.

export interface SectionProps {
  username: string;
  viewerId: string | null;
  isOwn: boolean;
}

// Acción del dueño para agregar en un estante (openspec: redesign-owner-profile-phase2).
function ownerAdd(isOwn: boolean, kind: OwnerAddKind) {
  return isOwn ? <OwnerAddAction kind={kind} /> : undefined;
}

function EmptyRailForOwner({ label, message, add }: { label: string; message: string; add?: OwnerAddKind }) {
  return (
    <ProfileRail label={label} ownerAction={add ? <OwnerAddAction kind={add} /> : undefined}>
      <p className="font-body text-sm text-paper-muted">{message}</p>
    </ProfileRail>
  );
}

// Solicitudes de seguimiento pendientes del dueño, como una línea bajo los recuentos de la
// cabecera (openspec: redesign-owner-profile-phase1; spec social-profiles, "Panel del dueño").
// Bandeja de entrada, no métrica: sin solicitudes no dibuja nada.
export async function OwnerRequestsSection({ ownerId }: { ownerId: string }) {
  const count = await countPendingFollowRequests(ownerId);
  if (count === 0) return null;
  const t = await getTranslations("users");
  return (
    <p className="font-data text-xs">
      <Link href="/me/follow-requests" className="text-amber transition-colors hover:text-amber-hover">
        {t("ownerHeader.pendingRequests", { count })} <span aria-hidden="true">→</span>
      </Link>
    </p>
  );
}

// Los bloques visibles del perfil que el dueño puede editar sobre el propio
// perfil se envuelven en `EditableBlock` solo cuando `isOwn` (el dueño real, no
// en previsualización): el lápiz y el panel lateral pertenecen al modo edición
// (spec profile-edit-mode). Para el resto de visitantes la sección es la de
// siempre. El `editor` se construye acá, en el servidor, con su `initial`.

// Paneles de edición del dueño (openspec: redesign-owner-profile-phase3). Cada bloque abre un
// panel corto con un solo «Guardar»: la cabecera reúne foto, datos de la persona y enlaces; la
// Ficha, la ficha musical y las preguntas, que es lo que muestra. Se construyen en el servidor
// con su `initial` y los usan tanto el lápiz del bloque como la franja «Tu perfil».
function ownerHeaderEditor(profile: ProfileView): ReactNode {
  return (
    <div className="flex flex-col gap-6">
      <OwnerAvatarEditor
        username={profile.username}
        name={profile.displayName ?? profile.username}
        initialAvatarUrl={profile.avatarUrl}
      />
      <OwnerIdentityEditor
        name={profile.displayName ?? profile.username}
        initial={{
          bio: profile.bio,
          pronouns: profile.pronouns,
          pronounSet: profile.pronounSet,
          country: profile.country,
          location: profile.location,
          timezone: profile.timezone,
          showLocalTime: profile.showLocalTime,
        }}
      />
      <OwnerLinksEditor initialLinks={profile.links} />
    </div>
  );
}

function ownerFichaEditor(profile: ProfileView, genreLabels: Record<string, string>): ReactNode {
  return (
    <div className="flex flex-col gap-6">
      <OwnerMusicIdentityEditor
        initial={{
          selfRoles: profile.selfRoles,
          genres: profile.genres.filter((slug) => slug in genreLabels),
          listeningFormats: profile.listeningFormats,
        }}
        genreLabels={genreLabels}
      />
      <OwnerPromptsEditor initial={profile.prompts} />
    </div>
  );
}

// Los datos de la persona en la cabecera (foto, bio, pronombres, país, ciudad o región, zona
// horaria y enlaces): el bloque editable de la cabecera, con su panel corto.
export async function EditablePlaca({
  profile,
  className,
  children,
}: {
  profile: ProfileView;
  className?: string;
  children: ReactNode;
}) {
  const t = await getTranslations("users");
  return (
    <EditableBlock label={t("editMode.placa")} className={className} editor={ownerHeaderEditor(profile)}>
      {children}
    </EditableBlock>
  );
}

// Franja «Tu perfil · N de 7» (spec social-profiles, "Franja «Tu perfil» del dueño"): solo el
// dueño, fuera de la vista previa. Las siete partes salen de datos que la página ya carga
// (`getShowcase` está cacheado por petición); lo pendiente abre el panel del bloque que lo contiene.
export async function ProfileCompletionSection({ profile }: { profile: ProfileView }) {
  const [t, showcase, genreLabels] = await Promise.all([
    getTranslations("users"),
    getShowcase(profile.id),
    identityGenreLabels(profile.genres, genreLocaleOf(await getLocale())),
  ]);
  const { identityCard } = showcase;
  const header = { title: t("editMode.placa"), editor: ownerHeaderEditor(profile) };
  const ficha = { title: t("editMode.ficha"), editor: ownerFichaEditor(profile, genreLabels) };
  const parts: CompletionPart[] = [
    { key: "photo", done: Boolean(profile.avatarUrl), panel: header },
    { key: "bio", done: Boolean(profile.bio?.trim()), panel: header },
    {
      key: "identityCard",
      done: Boolean(identityCard.artist || identityCard.album || identityCard.anthem),
      panel: { title: t("identityCard.editor.heading"), editor: <OwnerIdentityCardEditor initial={identityCard} /> },
    },
    {
      key: "ficha",
      done: profile.selfRoles.length + profile.genres.length + profile.listeningFormats.length > 0,
      panel: ficha,
    },
    {
      key: "showcase",
      done: showcase.pinned.length > 0,
      panel: { title: t("showcase.edit.heading"), editor: <OwnerShowcaseEditor initial={showcase} /> },
    },
    { key: "prompts", done: profile.prompts.length > 0, panel: ficha },
    { key: "links", done: profile.links.length > 0, panel: header },
  ];
  return <ProfileCompletion parts={parts} />;
}

// "En rotación": qué está sonando últimamente, derivado del diario. Se rinde
// en los niveles autorizado y dueño, entre "Empieza por aquí" y la huella de
// gusto. `getProfileInRotation` devuelve null (y la sección no aparece) sin
// acceso o sin actividad que alcance el umbral (spec profile-in-rotation).
export async function InRotationSection({
  username,
  viewerId,
}: Omit<SectionProps, "isOwn">) {
  const data = await getProfileInRotation(username, viewerId);
  return data ? <InRotation data={data} /> : null;
}

// Franja de identidad — Nivel 1 (spec social-profiles, "Franja de identidad";
// openspec: redesign-user-profile-phase1): la ficha musical, el resumen de la
// huella con su década predominante y «Artistas seguidos». Los artistas reciben
// el subconjunto seguido en común con el visitante, ya calculado por el bloque
// de afinidad (`cache()` evita la doble consulta), para marcarlos con la
// insignia "tú también" (spec profile-affinity).
export async function IdentityStripSection({
  profile,
  viewerId,
  isOwn = false,
}: {
  profile: ProfileView;
  viewerId: string | null;
  isOwn?: boolean;
}) {
  const [{ artists, totalCount }, affinity, fingerprint, genreLabels] = await Promise.all([
    listProfileFollowedArtists(profile.username, viewerId),
    getProfileAffinity(profile.username, viewerId),
    getTasteFingerprint(profile.username, viewerId),
    identityGenreLabels(profile.genres, genreLocaleOf(await getLocale())),
  ]);
  const sharedArtistIds = affinity
    ? new Set(affinity.sharedFollowedArtists.map((entity) => entity.id))
    : undefined;
  // La década predominante va como dato grande: su frase del resumen sobra al lado.
  const topDecade = fingerprint
    ? ([...fingerprint.decades].sort((a, b) => b.count - a.count)[0]?.label ?? null)
    : null;
  const phrases = fingerprint
    ? fingerprint.summary.filter((phrase) => !(topDecade && phrase.includes(topDecade)))
    : [];
  // El dueño edita la Ficha donde se ve (spec profile-edit-mode, "Controles de edición por bloque").
  const fichaEdit = isOwn
    ? { label: (await getTranslations("users"))("editMode.ficha"), editor: ownerFichaEditor(profile, genreLabels) }
    : undefined;

  return (
    <IdentityStrip
      username={profile.username}
      identity={{
        selfRoles: profile.selfRoles,
        genres: profile.genres,
        listeningFormats: profile.listeningFormats,
        prompts: profile.prompts,
      }}
      genreLabels={genreLabels}
      fingerprint={fingerprint ? { topDecade, phrases } : null}
      artists={artists}
      artistsTotal={totalCount}
      sharedArtistIds={sharedArtistIds}
      fichaEdit={fichaEdit}
    />
  );
}

// Fondo decorativo de la cabecera: la carátula del álbum definitorio,
// difuminada y fundida con la tinta (spec social-profiles, "Cabecera del
// perfil"). Usa la misma miniatura de ≤250 px que ya muestra la Tarjeta de
// Identidad: no pide ninguna imagen nueva. Sin álbum no dibuja nada y la
// cabecera queda con su fondo neutro.
export async function HeaderBackdropSection({ ownerId }: { ownerId: string }) {
  const { identityCard } = await getShowcase(ownerId);
  const cover = identityCard.album?.coverThumbUrl;
  if (!cover) return null;
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
      <div
        className="absolute -inset-16 bg-cover bg-[center_30%] opacity-30 blur-[52px] saturate-[1.1]"
        style={{ backgroundImage: `url(${JSON.stringify(cover)})` }}
      />
      <div className="absolute inset-0 bg-gradient-to-b from-ink/40 to-ink" />
    </div>
  );
}

// Barra de anclas (spec social-profiles, "Cabecera del perfil"): comprueba
// livianamente qué secciones tienen contenido visible para no ofrecer un ancla
// vacía, con su recuento. Mismas consultas de una fila que las puertas al
// Nivel 3; independiente y con su propio <Suspense> en `page.tsx`.
export async function AnchorsSection({ username, viewerId }: Omit<SectionProps, "isOwn">) {
  const t = await getTranslations("users");
  const [diary, reviews, favorites, lists, caminos, collection] = await Promise.all([
    listUserDiary(username, viewerId, 1, 1),
    getProfileReviews(username, viewerId),
    getFavoritesPreview(username, viewerId),
    listUserLists(username, viewerId, 1, 1),
    listVisibleCaminos(username, viewerId, 1, 1),
    getCollectionPreview(username, viewerId),
  ]);
  const favoritesTotal =
    favorites.counts.artist + favorites.counts["release-group"] + favorites.counts.recording;

  const items: ProfileAnchor[] = [{ id: "perfil", label: t("anchors.summary") }];
  if (diary.entries.length > 0) items.push({ id: "diario", label: t("anchors.diary"), count: diary.totalCount });
  if (reviews && reviews.reviews.length > 0) {
    items.push({ id: "resenas", label: t("anchors.reviews"), count: reviews.total });
  }
  if (favoritesTotal > 0) items.push({ id: "favoritos", label: t("anchors.favorites"), count: favoritesTotal });
  // «Listas y recorridos»: el ancla cuenta ambos, como el título de su sección.
  if (lists.lists.length > 0 || caminos.caminos.length > 0) {
    items.push({ id: "listas", label: t("anchors.lists"), count: lists.totalCount + caminos.totalCount });
  }
  if (collection.totalEntries > 0) {
    items.push({ id: "coleccion", label: t("anchors.collection"), count: collection.totalEntries });
  }

  return <ProfileAnchors label={t("anchors.label")} items={items} />;
}

// Tarjeta de Identidad — Nivel 1 (openspec: rework-user-profile): el artista y
// el álbum definitorios, más el himno, elegidos solo desde su propio editor. Sustituye
// al antiguo `AnthemSection` en la barra lateral: el himno solo ya no alcanza
// para representar "quién es esta persona" en el primer vistazo.
export async function IdentityCardSection({ ownerId, isOwn = false }: { ownerId: string; isOwn?: boolean }) {
  const { identityCard } = await getShowcase(ownerId);
  const view = <IdentityCard identityCard={identityCard} />;
  if (!isOwn) return view;

  const t = await getTranslations("users");
  return (
    <EditableBlock
      label={t("identityCard.editor.heading")}
      empty={!identityCard.artist && !identityCard.album && !identityCard.anthem}
      editor={<OwnerIdentityCardEditor initial={identityCard} />}
    >
      {view}
    </EditableBlock>
  );
}

// "Empieza por aquí" — Nivel 2 (spec profile-showcase): hasta 4 recomendaciones
// con nota. Sin ítems, el bloque colapsa salvo para el dueño en modo edición.
export async function PinnedSection({ ownerId, isOwn = false }: { ownerId: string; isOwn?: boolean }) {
  const showcase = await getShowcase(ownerId);
  const { pinned } = showcase;
  const view = pinned.length > 0 ? <PinnedShowcase pinned={pinned} /> : null;
  if (!isOwn) return view;

  const t = await getTranslations("users");
  return (
    <EditableBlock
      label={t("showcase.edit.heading")}
      empty={pinned.length === 0}
      editor={<OwnerShowcaseEditor initial={showcase} />}
    >
      {view}
    </EditableBlock>
  );
}

export async function RecencySection({ username, viewerId }: Omit<SectionProps, "isOwn">) {
  return <ProfileRecency at={await getProfileRecency(username, viewerId)} />;
}

export async function AffinitySection({ username, viewerId }: Omit<SectionProps, "isOwn">) {
  const affinity = await getProfileAffinity(username, viewerId);
  if (!affinity) return null;
  return <ProfileAffinity affinity={affinity} compact />;
}

/** Entradas del diario en la vista previa del perfil. */
export const DIARY_PROFILE_PREVIEW = 5;

// Las filas del cuerpo (spec social-profiles, "Cuerpo del perfil en filas"; openspec:
// redesign-user-profile-phase2) deciden con datos si llevan una o dos secciones: con una
// sola, ocupa la fila entera. Para el dueño, un estante vacío se muestra igual (con su
// invitación a agregar), como antes.

// «Empieza por aquí» | «Valoraciones destacadas». Sin ítems fijados, el bloque editable
// vacío del dueño va solo, encima, para no reservar media fila en blanco cuando no edita.
export async function StartRow({
  ownerId,
  username,
  viewerId,
  isOwn,
}: SectionProps & { ownerId: string }) {
  const [{ pinned }, highlights] = await Promise.all([
    getShowcase(ownerId),
    getProfileRatingHighlights(username, viewerId),
  ]);
  const pinnedNode = <PinnedSection ownerId={ownerId} isOwn={isOwn} />;
  const highlightsNode = highlights.length > 0 ? <RatingHighlights highlights={highlights} /> : null;
  if (pinned.length === 0) {
    return (
      <>
        {isOwn && pinnedNode}
        <ProfileRow start={null} end={highlightsNode} />
      </>
    );
  }
  return <ProfileRow start={pinnedNode} end={highlightsNode} />;
}

// «Reseñas» | Diario (como tabla de sus entradas más recientes, sin caja con scroll).
export async function ReviewsDiaryRow({ username, viewerId, isOwn }: SectionProps) {
  const [t, reviews, diary] = await Promise.all([
    getTranslations("users"),
    getProfileReviews(username, viewerId),
    listUserDiary(username, viewerId, 1, DIARY_PROFILE_PREVIEW),
  ]);
  const reviewsNode = reviews && reviews.reviews.length > 0 ? <ProfileReviews data={reviews} /> : null;
  const diaryNode =
    diary.entries.length > 0 ? (
      <ProfileRail
        id="diario"
        label={t("diaryTitle")}
        count={diary.totalCount}
        more={{ href: `/users/${username}/diary`, label: t("seeAll") }}
        ownerAction={ownerAdd(isOwn, "listen")}
      >
        <DiaryPreviewTable entries={diary.entries} showAudience={isOwn} />
      </ProfileRail>
    ) : isOwn ? (
      <EmptyRailForOwner label={t("diaryTitle")} message={t("railEmptyOwn")} add="listen" />
    ) : null;
  return <ProfileRow start={reviewsNode} end={diaryNode} />;
}

export async function FavoritesRail({ username, viewerId, isOwn }: SectionProps) {
  const t = await getTranslations("users");
  const preview = await getFavoritesPreview(username, viewerId);
  const total = preview.counts.artist + preview.counts["release-group"] + preview.counts.recording;
  if (total === 0) {
    return isOwn ? (
      <EmptyRailForOwner label={t("favoritesTitle")} message={t("railEmptyOwn")} add="favorite" />
    ) : null;
  }
  return (
    <ProfileRail
      id="favoritos"
      label={t("favoritesTitle")}
      count={total}
      more={{ href: `/users/${username}/favorites`, label: t("seeAll") }}
      ownerAction={ownerAdd(isOwn, "favorite")}
    >
      <FavoritesPreview preview={preview} showAudience={isOwn} />
    </ProfileRail>
  );
}

// «Listas y recorridos» | Colección física. Un Camino nunca cuenta como "lista" en otro
// conteo (openspec: add-camino): el título suma ambos, cada «+N» enlaza su página.
// `canAct`: visitante con sesión que no es el dueño ni la previsualización — el único que
// ve Guardar/Seguir y Seguir mi progreso.
export async function ListsCollectionRow({
  username,
  viewerId,
  isOwn,
  canAct,
}: SectionProps & { canAct: boolean }) {
  const [t, lists, caminos, collection] = await Promise.all([
    getTranslations("users"),
    listUserLists(username, viewerId, 1, LISTS_AND_CAMINOS_PREVIEW),
    listVisibleCaminos(username, viewerId, 1, LISTS_AND_CAMINOS_PREVIEW),
    getCollectionPreview(username, viewerId),
  ]);
  const hasLists = lists.lists.length > 0 || caminos.caminos.length > 0;
  const listsNode = hasLists ? (
    <ProfileRail
      id="listas"
      label={t("listsTitle")}
      count={lists.totalCount + caminos.totalCount}
      more={
        lists.lists.length > 0
          ? { href: `/users/${username}/lists`, label: t("seeAll") }
          : { href: `/users/${username}/caminos`, label: t("seeAll") }
      }
      ownerAction={ownerAdd(isOwn, "newList")}
    >
      <ListsAndCaminosPreview
        username={username}
        lists={lists.lists}
        listsTotal={lists.totalCount}
        caminos={caminos.caminos}
        caminosTotal={caminos.totalCount}
        canAct={canAct}
        showAudience={isOwn}
      />
    </ProfileRail>
  ) : isOwn ? (
    <EmptyRailForOwner label={t("listsTitle")} message={t("railEmptyOwn")} add="newList" />
  ) : null;
  const collectionNode =
    collection.totalEntries > 0 ? (
      <ProfileRail
        id="coleccion"
        label={t("collectionTitle")}
        count={collection.totalEntries}
        more={{ href: `/users/${username}/collection`, label: t("seeAll") }}
        ownerAction={ownerAdd(isOwn, "collection")}
      >
        <CollectionPreview artists={collection.artists} />
      </ProfileRail>
    ) : isOwn ? (
      <EmptyRailForOwner label={t("collectionTitle")} message={t("railEmptyOwn")} add="collection" />
    ) : null;
  return <ProfileRow start={listsNode} end={collectionNode} />;
}

// Estante "Torneos" (openspec: add-tournaments-phase2 y redesign-profile-tournaments, spec profile-tournaments): lo que la persona creó y quien
// mira puede ver (cuadros según su audiencia, torneos en vivo, ligas y duelos), con imagen y un solo enlace por tarjeta, y «Ver todo» a
// `/users/<nombre>/games`. La dueña tiene «Crear» y, sin juegos, un aviso; una visita no ve la sección vacía.
export async function TournamentsRail({ username, viewerId, isOwn }: SectionProps) {
  const counts = await countProfileGames(username, viewerId);
  const total = totalOf(counts);
  if (total === 0 && !isOwn) return null;
  const [games, tGames, tLamina, tPlay, format] = await Promise.all([
    total > 0 ? listProfileGames(username, viewerId, { limit: PROFILE_GAMES_SHOWN }) : [],
    getTranslations("duels.games"),
    getTranslations("laminas"),
    getTranslations("duels.play"),
    getFormatter(),
  ]);
  const create = isOwn ? <CreateMenu label={tPlay("createLabel")} groups={createGroups(tPlay)} options={createOptions(tPlay, true)} align="end" /> : undefined;
  return (
    <ProfileRail
      id="torneos"
      label={tLamina("tournament.profileTitle")}
      count={total > 0 ? total : undefined}
      more={total > 0 ? { href: `/users/${encodeURIComponent(username)}/games`, label: tGames("profile.seeAll") } : undefined}
      ownerAction={create}
    >
      {total === 0 ? (
        <p className="font-body text-sm text-paper-muted">{tGames("profile.emptyOwn")}</p>
      ) : (
        <div className="flex flex-col gap-3">
          {/* En el teléfono, una tira que se desliza; desde `sm`, grilla. */}
          <ul
            data-listing="profile-games"
            className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-2 sm:scroll-px-0 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-3 [&::-webkit-scrollbar]:hidden"
          >
            {games.map((game) => (
              <li key={game.id} className="w-[78%] shrink-0 snap-start sm:w-auto sm:min-w-0">
                <ProfileGameCard game={game} username={username} own={isOwn} texts={{ t: tGames, tLamina, format }} />
              </li>
            ))}
          </ul>
          <PhotoCredits collapsed sides={creditedFaces(games)} />
        </div>
      )}
    </ProfileRail>
  );
}

// Estante "Conciertos" (openspec: add-my-concerts): los últimos registros visibles y la puerta a
// `/users/[username]/concerts`. El conteo es el total visible, no lo traído.
export async function ConcertsRail({ username, viewerId, isOwn }: SectionProps) {
  const t = await getTranslations("concerts.profile");
  const preview = await getConcertPreview(username, viewerId);
  if (preview.total === 0) {
    return isOwn ? <EmptyRailForOwner label={t("rail")} message={t("emptyOwn")} /> : null;
  }
  return (
    <ProfileRail id="conciertos" label={t("rail")} count={preview.total}>
      <ConcertsPreview entries={preview.entries} total={preview.total} username={username} />
    </ProfileRail>
  );
}

// Aviso para quien no sigue un perfil público (openspec: redesign-private-profile-phase2): al final
// del cuerpo, genérico y siempre; si no hay nada visible para ese visitante, «Nada público por ahora»
// en su lugar (las demás secciones devuelven `null`, así que queda justo debajo de la cabecera).
// `page.tsx` solo la monta para quien no es el dueño ni sigue el perfil.
export async function FollowersNoteSection({
  profile,
  viewerId,
  authenticated,
  preview,
}: {
  profile: ProfileView;
  viewerId: string | null;
  authenticated: boolean;
  preview: boolean;
}) {
  const visible = await profileHasVisibleContent(profile, viewerId);
  return (
    <FollowersOnlyNote
      profile={profile}
      authenticated={authenticated}
      preview={preview}
      variant={visible ? "note" : "empty"}
    />
  );
}
