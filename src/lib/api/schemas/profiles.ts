// Esquemas zod del contrato de la API, partidos por dominio para que cada página cargue solo los suyos
// (docs/06-operations/frontend-performance.md). Espejo runtime de docs/04-api/contracts.md y docs/04-api/errors.md.
// Ningún componente debe confiar en los tipos *Row de db/schema.ts para datos que cruzaron la red — ver
// docs/02-architecture/frontend-plan/03-best-practices.md.

import { z } from "zod";
import { AUDIENCES, FOLLOW_RELATIONS, ONBOARDING_MAX_ALBUMS, PROFILE_IDENTITY_LIMITS, PROFILE_LINK_KINDS, PROFILE_MAX_LINKS, PROFILE_MAX_PINNED, PROFILE_VISIBILITIES } from "@/services/social/types";
import { isValidCountry, PRONOUN_SETS } from "@/lib/personal-info";
import { isValidTimezone } from "@/lib/music-identity";
import { normalizeLinkInput } from "@/lib/profile-links";
import { SocialTargetTypeSchema } from "./common";

// --- Identidad social (Fase 5: perfil, seguimiento y bloqueo) ---

export const ProfileVisibilitySchema = z.enum(PROFILE_VISIBILITIES);
export type ProfileVisibility = z.infer<typeof ProfileVisibilitySchema>;

export const FollowRelationSchema = z.enum(FOLLOW_RELATIONS);
export type FollowRelation = z.infer<typeof FollowRelationSchema>;

export const UserSummarySchema = z.object({
  id: z.uuid(),
  username: z.string(),
  displayName: z.string().nullable(),
  profileVisibility: ProfileVisibilitySchema,
  avatarUrl: z.string().nullable(),
});
export type UserSummary = z.infer<typeof UserSummarySchema>;

export const UserSearchResultSchema = UserSummarySchema.extend({
  relation: FollowRelationSchema,
  /** Seguidores (solo perfiles públicos) y seguidos en común con quien busca (openspec: refine-search-results-phase3). */
  followersCount: z.number().int().nullable().optional(),
  inCommon: z.number().int().optional(),
});
export type UserSearchResult = z.infer<typeof UserSearchResultSchema>;

// Página siguiente de Seguidores / Seguidos de un perfil, con la relación del visitante hacia cada persona
// (openspec: refine-connections-page-phase1, D2), con si la persona sigue al visitante y el total del corte
// (redesign-connections-toolbar, D1, D3).
export const ConnectionsPageResponseSchema = z.object({
  users: z.array(
    UserSearchResultSchema.extend({
      followsYou: z.boolean(),
      followedAt: z.string(),
      sharedAlbums: z.number().int().nullable(),
    }),
  ),
  hasNext: z.boolean(),
  nextCursor: z.string().nullable(),
  total: z.number().int(),
});
export type ConnectionsPageResponse = z.infer<typeof ConnectionsPageResponseSchema>;

// Página de la bandeja de solicitudes recibidas, por fecha y con cursor (openspec: refine-follow-requests-phase1, D1).
// `youFollow`: si el dueño ya sigue a esa persona (`accepted`) o se lo pidió (`pending`).
export const FollowRequestsPageResponseSchema = z.object({
  users: z.array(
    UserSummarySchema.extend({
      requestedAt: z.string(),
      youFollow: z.enum(["accepted", "pending"]).nullable(),
      // Contexto para decidir (enrich-follow-requests-context, D1–D2).
      followedByYourFollows: z.number().int(),
      sharedAlbums: z.number().int().nullable(),
    }),
  ),
  hasNext: z.boolean(),
  nextCursor: z.string().nullable(),
  total: z.number().int(),
});
export type FollowRequestsPageResponse = z.infer<typeof FollowRequestsPageResponseSchema>;
export type FollowRequestItem = FollowRequestsPageResponse["users"][number];

// Solicitudes enviadas y pendientes (openspec: add-follow-requests-sent-and-bulk, D2).
export const SentRequestsPageResponseSchema = z.object({
  users: z.array(UserSummarySchema.extend({ requestedAt: z.string() })),
  hasNext: z.boolean(),
  nextCursor: z.string().nullable(),
  total: z.number().int(),
});
export type SentRequestsPageResponse = z.infer<typeof SentRequestsPageResponseSchema>;

export const ApproveAllResponseSchema = z.object({ approved: z.number().int() });

export const UserListResponseSchema = z.object({
  users: z.array(UserSummarySchema),
  page: z.number().int(),
  pageSize: z.number().int(),
  hasNext: z.boolean(),
});
export type UserListResponse = z.infer<typeof UserListResponseSchema>;

export const UserSearchResponseSchema = z.object({
  users: z.array(UserSearchResultSchema),
  page: z.number().int(),
  pageSize: z.number().int(),
  hasNext: z.boolean(),
});

export const MutualFollowersResponseSchema = z.object({
  users: z.array(UserSummarySchema),
  totalCount: z.number().int(),
  page: z.number().int(),
  pageSize: z.number().int(),
  hasNext: z.boolean(),
});
export type MutualFollowersResponse = z.infer<typeof MutualFollowersResponseSchema>;
export type UserSearchResponse = z.infer<typeof UserSearchResponseSchema>;

export const PublicProfileSchema = z.object({
  id: z.uuid(),
  username: z.string(),
  displayName: z.string().nullable(),
  profileVisibility: ProfileVisibilitySchema,
  relation: FollowRelationSchema,
  blockedByMe: z.boolean(),
  accessible: z.boolean(),
});
export type PublicProfile = z.infer<typeof PublicProfileSchema>;

export const PublicProfileResponseSchema = z.object({ user: PublicProfileSchema });
export type PublicProfileResponse = z.infer<typeof PublicProfileResponseSchema>;

// Audiencia por defecto del contenido nuevo (spec default-audience): `null` =
// "según el tipo". Mismo conjunto cerrado que la audiencia de cada contenido.
export const DefaultAudienceSchema = z.enum(AUDIENCES);
export type DefaultAudience = z.infer<typeof DefaultAudienceSchema>;

// "Aplicar a lo existente" (spec default-audience): aquí la audiencia es
// obligatoria y nunca `null`, porque "según el tipo" no es un valor único que
// se pueda aplicar a todo.
export const ApplyAudienceRequestSchema = z.object({ audience: DefaultAudienceSchema });
export type ApplyAudienceRequest = z.infer<typeof ApplyAudienceRequestSchema>;

const ChangeCountSchema = z.number().int().nonnegative();

export const ApplyAudienceResultSchema = z.object({
  audience: DefaultAudienceSchema,
  favorites: ChangeCountSchema,
  diary: ChangeCountSchema,
  lists: ChangeCountSchema,
  collection: ChangeCountSchema,
  concerts: ChangeCountSchema,
});
export type ApplyAudienceResult = z.infer<typeof ApplyAudienceResultSchema>;

export const ApplyAudiencePreviewSchema = ApplyAudienceResultSchema.extend({
  highlighted: z.object({
    pinnedLists: ChangeCountSchema,
    highlightedDiary: ChangeCountSchema,
  }),
});
export type ApplyAudiencePreview = z.infer<typeof ApplyAudiencePreviewSchema>;

export const OwnProfileSchema = z.object({
  id: z.uuid(),
  username: z.string(),
  displayName: z.string().nullable(),
  email: z.email(),
  profileVisibility: ProfileVisibilitySchema,
  defaultAudience: DefaultAudienceSchema.nullable(),
});
export type OwnProfile = z.infer<typeof OwnProfileSchema>;

export const OwnProfileResponseSchema = z.object({ user: OwnProfileSchema });
export type OwnProfileResponse = z.infer<typeof OwnProfileResponseSchema>;

export const UpdateProfileVisibilityRequestSchema = z.object({
  profileVisibility: ProfileVisibilitySchema,
});
export type UpdateProfileVisibilityRequest = z.infer<typeof UpdateProfileVisibilityRequestSchema>;

export const FollowActionSchema = z.enum(["following", "requested", "none"]);
export type FollowAction = z.infer<typeof FollowActionSchema>;

export const FollowResponseSchema = z.object({ relation: FollowActionSchema });
export type FollowResponse = z.infer<typeof FollowResponseSchema>;

// --- Seguir artista (cambio add-artist-following) ---

export const ArtistFollowResponseSchema = z.object({ following: z.boolean() });
export type ArtistFollowResponse = z.infer<typeof ArtistFollowResponseSchema>;

// Marcas del usuario sobre un disco (openspec: extend-album-quick-actions).
export const ReleaseGroupMarksSchema = z.object({
  listened: z.boolean(),
  stars: z.number().nullable(),
  detailedScore: z.number().int().nullable(),
  favorite: z.boolean(),
  pending: z.boolean(),
  lists: z.array(
    z.object({ listId: z.string(), itemId: z.string().nullable(), kind: z.enum(["standard", "custom_journey"]), title: z.string() }),
  ),
});
export type ReleaseGroupMarks = z.infer<typeof ReleaseGroupMarksSchema>;

// Marcas del usuario sobre un artista, álbum o canción (openspec: add-header-quick-actions). Las
// pide el diálogo de acciones rápidas del Header para no alternar una marca por accidente.
// `pending` es `null` para canciones: Pendiente no las admite.
export const TargetMarksSchema = z.object({
  favorite: z.boolean(),
  pending: z.boolean().nullable(),
  stars: z.number().nullable(),
  detailedScore: z.number().int().nullable(),
});
export type TargetMarks = z.infer<typeof TargetMarksSchema>;

export const FollowedArtistSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  type: z.string(),
  photoUrl: z.string().nullable(),
  // Carátula de respaldo de un artista sin foto (add-artist-portrait-fallback); se pinta como carátula.
  coverUrl: z.string().nullable().optional(),
  // Solo en `/me/artists` (refine-artists-page-phase1): el menú ofrece marcar o quitar el favorito según el estado.
  favorite: z.boolean().optional(),
  // Solo en `/me/artists` (redesign-artists-toolbar): segmentos, orden por último lanzamiento y, en la Fase 3, la fila.
  followedAt: z.string().optional(),
  // Fila de `/me/artists` (redesign-artists-rows): país ISO para la línea de detalle.
  country: z.string().nullable().optional(),
  news: z.lazy(() => FollowedArtistReleaseSchema).nullable().optional(),
  latestRelease: z.lazy(() => FollowedArtistReleaseSchema).nullable().optional(),
});

export const FollowedArtistReleaseSchema = z.object({
  title: z.string(),
  date: z.string().nullable(),
  year: z.number().int().nullable(),
  releaseGroupId: z.uuid().nullable(),
});
export type FollowedArtistRelease = z.infer<typeof FollowedArtistReleaseSchema>;
export type FollowedArtistDto = z.infer<typeof FollowedArtistSchema>;

export const FollowedArtistsResponseSchema = z.object({
  artists: z.array(FollowedArtistSchema),
  page: z.number().int(),
  pageSize: z.number().int(),
  hasNext: z.boolean(),
});
export type FollowedArtistsResponse = z.infer<typeof FollowedArtistsResponseSchema>;

// --- Perfil enriquecido (cambio redesign-user-profile) ---

export const ProfileLinkKindSchema = z.enum(PROFILE_LINK_KINDS);
export type ProfileLinkKind = z.infer<typeof ProfileLinkKindSchema>;

export const ProfileLinkSchema = z.object({
  id: z.uuid(),
  kind: ProfileLinkKindSchema,
  url: z.url().max(PROFILE_IDENTITY_LIMITS.linkUrl),
  position: z.number().int().nonnegative(),
});
export type ProfileLink = z.infer<typeof ProfileLinkSchema>;

// Identidad extendida visible en las tres vistas del perfil (incluida la
// privada sin autorización). No incluye email ni datos de autenticación.
export const ExtendedIdentitySchema = z.object({
  id: z.uuid(),
  username: z.string(),
  displayName: z.string().nullable(),
  profileVisibility: ProfileVisibilitySchema,
  bio: z.string().max(PROFILE_IDENTITY_LIMITS.bio).nullable(),
  // `pronouns` es el texto libre de "Otro"; `pronounSet`, la clave de la lista
  // cerrada (spec profile-personal-info). Nunca vienen los dos.
  pronouns: z.string().max(PROFILE_IDENTITY_LIMITS.pronouns).nullable(),
  pronounSet: z.enum(PRONOUN_SETS).nullable(),
  country: z.string().length(PROFILE_IDENTITY_LIMITS.country).nullable(),
  location: z.string().max(PROFILE_IDENTITY_LIMITS.location).nullable(),
  timezone: z.string().max(PROFILE_IDENTITY_LIMITS.timezone).nullable(),
  memberSince: z.string(),
  links: z.array(ProfileLinkSchema),
  followerCount: z.number().int().nonnegative(),
  followingCount: z.number().int().nonnegative(),
});
export type ExtendedIdentity = z.infer<typeof ExtendedIdentitySchema>;

// Campo de texto opcional de identidad: null o cadena recortada dentro del
// límite. La cadena vacía se normaliza a null en el servicio.
const identityText = (max: number) =>
  z.string().trim().max(max, `El texto supera el máximo de ${max} caracteres`).nullable();

// La zona horaria es un identificador IANA de la lista (spec profile-identity,
// "Campos de identidad extendida"); vacía o `null` la borra.
const timezoneField = identityText(PROFILE_IDENTITY_LIMITS.timezone).refine(
  (value) => value === null || value === "" || isValidTimezone(value),
  "La zona horaria no es válida",
);

// El país es un código de la lista cerrada (spec profile-personal-info, "País del
// perfil"): en mayúsculas, sin nombres ni texto libre; vacío o `null` lo borra.
const countryField = z
  .string()
  .trim()
  .nullable()
  .refine((value) => value === null || value === "" || isValidCountry(value), "El país no es válido");

// Pronombres (spec profile-personal-info, "Pronombres"): una clave de la lista, `other`
// (con el texto en `pronouns`) o `null` para no especificar ninguno.
const pronounChoiceField = z.enum([...PRONOUN_SETS, "other"]).nullable();

// `other` exige el texto y una clave de la lista (o ninguno) no admite texto libre:
// la combinación de los dos es siempre un error.
function checkPronounChoice(
  value: { pronounSet?: string | null; pronouns?: string | null },
  ctx: z.RefinementCtx,
) {
  if (value.pronounSet === undefined) return;
  const text = (value.pronouns ?? "").trim();
  if (value.pronounSet === "other" && text === "") {
    ctx.addIssue({ code: "custom", path: ["pronouns"], message: "Escribe tus pronombres" });
  } else if (value.pronounSet !== "other" && text !== "") {
    ctx.addIssue({
      code: "custom",
      path: ["pronouns"],
      message: "El texto libre solo se usa con la opción «Otro»",
    });
  }
}

export const UpdateProfileIdentityRequestSchema = z
  .object({
    bio: identityText(PROFILE_IDENTITY_LIMITS.bio).optional(),
    pronouns: identityText(PROFILE_IDENTITY_LIMITS.pronouns).optional(),
    pronounSet: pronounChoiceField.optional(),
    country: countryField.optional(),
    location: identityText(PROFILE_IDENTITY_LIMITS.location).optional(),
    timezone: timezoneField.optional(),
    // Mostrar la hora local en la Placa; el servicio exige que haya zona.
    showLocalTime: z.boolean().optional(),
  })
  .superRefine(checkPronounChoice);
export type UpdateProfileIdentityRequest = z.infer<typeof UpdateProfileIdentityRequestSchema>;

// Un enlace del perfil tal como lo envía el cliente: el tipo y lo que la persona
// escribió (`value`). Para los tipos por usuario es el usuario o un enlace del
// sitio; para sitio web/enlace, una URL con o sin esquema. El servidor lo
// normaliza a la `url` canónica con las reglas de `src/lib/profile-links.ts`
// (spec profile-identity, "Enlaces de red social por nombre de usuario" y
// "Enlace con esquema implícito"). Aquí solo se valida, sin
// transformar, para que el tipo de entrada y el de salida coincidan.
export const ProfileLinkInputSchema = z
  .object({
    kind: ProfileLinkKindSchema,
    value: z.string().max(PROFILE_IDENTITY_LIMITS.linkUrl, "El valor supera el máximo de 400 caracteres"),
  })
  .superRefine((link, ctx) => {
    const result = normalizeLinkInput(link.kind, link.value);
    if (!result.ok) {
      ctx.addIssue({ code: "custom", path: ["value"], message: result.reason });
    } else if (result.url.length > PROFILE_IDENTITY_LIMITS.linkUrl) {
      ctx.addIssue({ code: "custom", path: ["value"], message: "La URL supera el máximo de 400 caracteres" });
    }
  });
export type ProfileLinkInput = z.infer<typeof ProfileLinkInputSchema>;

export const ReplaceProfileLinksRequestSchema = z.object({
  links: z.array(ProfileLinkInputSchema).max(PROFILE_MAX_LINKS, "Máximo 5 enlaces"),
});
export type ReplaceProfileLinksRequest = z.infer<typeof ReplaceProfileLinksRequestSchema>;

export const ProfileLinksResponseSchema = z.object({ links: z.array(ProfileLinkSchema) });
export type ProfileLinksResponse = z.infer<typeof ProfileLinksResponseSchema>;

// PATCH /api/me/profile acepta un subconjunto: visibilidad y/o campos de
// identidad. `UpdateProfileVisibilityRequestSchema` se mantiene para los
// clientes que solo tocan la visibilidad.
// --- Huella de gusto (cambio redesign-user-profile) ---

export const TasteRidgePointSchema = z.object({
  label: z.string(),
  count: z.number().int().nonnegative(),
});

export const RatingCurvePointSchema = z.object({
  stars: z.number(),
  count: z.number().int().nonnegative(),
});

export const GenreRidgePointSchema = z.object({
  family: z.string(),
  count: z.number().int().nonnegative(),
  topGenres: z.array(z.object({ slug: z.string(), name: z.string(), nameEs: z.string().nullable() })),
  declared: z.boolean().optional(),
});

export const TasteFingerprintSchema = z.object({
  ratingsVisible: z.boolean(),
  ratingCurve: z.array(RatingCurvePointSchema).nullable(),
  totalRatings: z.number().int().nonnegative(),
  decades: z.array(TasteRidgePointSchema),
  /** Sonidos y otras formas; las escenas van aparte (split-genres-sound-and-scenes-phase3). */
  genres: z.array(GenreRidgePointSchema),
  scenes: z.array(GenreRidgePointSchema),
  declaredMissing: z.array(z.string()),
  genreDataAvailable: z.boolean(),
  split: z.object({
    ratedArtists: z.number().int().nonnegative(),
    ratedAlbums: z.number().int().nonnegative(),
    ratedSongs: z.number().int().nonnegative(),
    collection: z.number().int().nonnegative(),
    lists: z.number().int().nonnegative(),
  }),
  summary: z.array(z.string()),
});
export type TasteFingerprintDto = z.infer<typeof TasteFingerprintSchema>;

export const TasteFingerprintResponseSchema = z.object({
  fingerprint: TasteFingerprintSchema.nullable(),
});
export type TasteFingerprintResponse = z.infer<typeof TasteFingerprintResponseSchema>;

// --- En rotación (cambio add-profile-in-rotation) ---

export const InRotationSongSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  artistName: z.string().nullable(),
});

export const InRotationAlbumSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  artistName: z.string().nullable(),
  coverThumbUrl: z.string().nullable(),
});

export const InRotationSchema = z.object({
  songs: z.array(InRotationSongSchema),
  albums: z.array(InRotationAlbumSchema),
});
export type InRotationDto = z.infer<typeof InRotationSchema>;

export const InRotationResponseSchema = z.object({
  inRotation: InRotationSchema.nullable(),
});
export type InRotationResponse = z.infer<typeof InRotationResponseSchema>;

// --- Destacados e himno (cambio redesign-user-profile) ---

export const ShowcaseEntityTypeSchema = SocialTargetTypeSchema;

export const ShowcaseEntitySchema = z.object({
  type: ShowcaseEntityTypeSchema,
  id: z.uuid(),
  title: z.string(),
  artistName: z.string().nullable(),
  coverThumbUrl: z.string().nullable(),
});
export type ShowcaseEntityDto = z.infer<typeof ShowcaseEntitySchema>;

export const PinnedItemSchema = z.object({
  id: z.uuid(),
  note: z.string().max(PROFILE_IDENTITY_LIMITS.pinnedNote).nullable(),
  position: z.number().int().nonnegative(),
  entity: ShowcaseEntitySchema,
});

// Tarjeta de Identidad (openspec: rework-user-profile): proyección de
// artista/álbum definitorios + himno, ver `services/profiles/showcase.ts`.
export const IdentityCardSchema = z.object({
  artist: ShowcaseEntitySchema.nullable(),
  album: ShowcaseEntitySchema.nullable(),
  anthem: ShowcaseEntitySchema.nullable(),
});
export type IdentityCardDto = z.infer<typeof IdentityCardSchema>;

export const ShowcaseSchema = z.object({
  pinned: z.array(PinnedItemSchema),
  identityCard: IdentityCardSchema,
});
export type ShowcaseDto = z.infer<typeof ShowcaseSchema>;

export const ShowcaseResponseSchema = z.object({ showcase: ShowcaseSchema });
export type ShowcaseResponse = z.infer<typeof ShowcaseResponseSchema>;

// Previsualización de la Tarjeta de Identidad al pasar el cursor sobre un
// username (openspec: rework-user-profile, hover card). `identityCard` es
// `null` cuando `accessible` es `false` — perfil privado sin relación. `bio`
// se expone siempre (identidad extendida, misma regla que `Placa`).
export const IdentityCardPreviewSchema = z.object({
  id: z.uuid(),
  username: z.string(),
  displayName: z.string().nullable(),
  bio: z.string().nullable(),
  avatarUrl: z.string().nullable(),
  relation: FollowRelationSchema,
  viewerAuthenticated: z.boolean(),
  accessible: z.boolean(),
  identityCard: IdentityCardSchema.nullable(),
});
export type IdentityCardPreviewDto = z.infer<typeof IdentityCardPreviewSchema>;

export const IdentityCardPreviewResponseSchema = z.object({ preview: IdentityCardPreviewSchema });
export type IdentityCardPreviewResponse = z.infer<typeof IdentityCardPreviewResponseSchema>;

// Marcar/desmarcar un destacado como "me define" (openspec: rework-user-profile)
// opera sobre la entidad, no sobre el id de la fila de destacado — así el
// editor puede marcar un destacado recién agregado al borrador. Nunca una
// canción: esa función la cumple el himno.
export const DefiningTargetRequestSchema = z.object({
  type: z.enum(["artist", "release-group"]),
  id: z.uuid(),
});
export type DefiningTargetRequest = z.infer<typeof DefiningTargetRequestSchema>;

// --- Onboarding de dos puertas (cambio add-two-door-onboarding) ---

export const OnboardingRequestSchema = z.object({
  albumReleaseGroupIds: z.array(z.uuid()).max(ONBOARDING_MAX_ALBUMS),
});
export type OnboardingRequest = z.infer<typeof OnboardingRequestSchema>;

export const OnboardingResponseSchema = z.object({
  onboardedAt: z.string(),
});
export type OnboardingResponse = z.infer<typeof OnboardingResponseSchema>;

// «De tu estantería» en el paso 2 de la bienvenida (openspec: redesign-welcome-phase3).
export const SuggestedArtistsResponseSchema = z.object({
  artists: z.array(
    z.object({ id: z.uuid(), name: z.string(), disambiguation: z.string().nullable(), albumCount: z.number().int() }),
  ),
});
export type SuggestedArtistsResponse = z.infer<typeof SuggestedArtistsResponseSchema>;

// --- Valoraciones destacadas (openspec: rework-user-profile) ---

export const RatingHighlightSchema = z.object({
  id: z.uuid(),
  stars: z.string(),
  detailedScore: z.number().int().nullable(),
  entity: ShowcaseEntitySchema,
});
export type RatingHighlightDto = z.infer<typeof RatingHighlightSchema>;

export const RatingHighlightsResponseSchema = z.object({
  highlights: z.array(RatingHighlightSchema),
});
export type RatingHighlightsResponse = z.infer<typeof RatingHighlightsResponseSchema>;

// --- Afinidad (cambio redesign-user-profile) ---

export const ProfileAffinitySchema = z.object({
  sharedFavorites: z.array(ShowcaseEntitySchema),
  sharedHighRatings: z.array(ShowcaseEntitySchema),
  sharedFollowedArtists: z.array(ShowcaseEntitySchema),
  mutualFollowers: z.number().int().nonnegative(),
});
export type ProfileAffinityDto = z.infer<typeof ProfileAffinitySchema>;

export const ProfileAffinityResponseSchema = z.object({
  affinity: ProfileAffinitySchema.nullable(),
});
export type ProfileAffinityResponse = z.infer<typeof ProfileAffinityResponseSchema>;

export const PinnedItemInputSchema = z.object({
  type: ShowcaseEntityTypeSchema,
  id: z.uuid(),
  note: z
    .string()
    .trim()
    .max(PROFILE_IDENTITY_LIMITS.pinnedNote, "La nota supera el máximo de 120 caracteres")
    .nullable()
    .optional(),
});
export type PinnedItemInput = z.infer<typeof PinnedItemInputSchema>;

export const ReplacePinnedRequestSchema = z.object({
  items: z.array(PinnedItemInputSchema).max(PROFILE_MAX_PINNED, "Máximo 4 destacados"),
});
export type ReplacePinnedRequest = z.infer<typeof ReplacePinnedRequestSchema>;

export const SetAnthemRequestSchema = z.object({ recordingId: z.uuid() });
export type SetAnthemRequest = z.infer<typeof SetAnthemRequestSchema>;

export const UpdateOwnProfileRequestSchema = z
  .object({
    profileVisibility: ProfileVisibilitySchema.optional(),
    displayName: identityText(PROFILE_IDENTITY_LIMITS.displayName).optional(),
    defaultAudience: DefaultAudienceSchema.nullable().optional(),
    bio: identityText(PROFILE_IDENTITY_LIMITS.bio).optional(),
    pronouns: identityText(PROFILE_IDENTITY_LIMITS.pronouns).optional(),
    pronounSet: pronounChoiceField.optional(),
    country: countryField.optional(),
    location: identityText(PROFILE_IDENTITY_LIMITS.location).optional(),
    timezone: timezoneField.optional(),
    showLocalTime: z.boolean().optional(),
  })
  .superRefine(checkPronounChoice)
  .refine((value) => Object.keys(value).length > 0, {
    message: "No hay nada para actualizar",
  });
export type UpdateOwnProfileRequest = z.infer<typeof UpdateOwnProfileRequestSchema>;

// Respuestas 204 sin body (aprovechar, rechazar, eliminar seguidor).
export const NoContentSchema = z.null();

/** `PUT`/`DELETE /api/me/avatar`: la URL de la foto de perfil resultante. */
export const AvatarResponseSchema = z.object({ avatarUrl: z.string().nullable() });
