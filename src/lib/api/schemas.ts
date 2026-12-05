import { z } from "zod";
import { MAX_PAGE } from "./pagination";
import { routing } from "@/i18n/routing";
import { GENRE_SLUG_PATTERN } from "@/services/genres/slug";
import { LIST_THEMES } from "@/services/lists/types";
import {
  isSingleLine,
  isValidTimezone,
  LISTENING_FORMATS,
  MUSIC_IDENTITY_LIMITS,
  PROMPT_KEYS,
  SELF_ROLES,
} from "@/lib/music-identity";
import {
  ARTIST_PHOTO_ORIGINS,
  CATALOG_REPORT_CLOSABLE_RESOLVED_CODES,
  CATALOG_REPORT_DETAILS_MAX,
  CATALOG_REPORT_FIELDS,
  CATALOG_REPORT_KINDS,
  CATALOG_REPORT_NAME_MAX,
  CATALOG_REPORT_NOTE_MAX,
  CATALOG_REPORT_REJECTED_CODES,
  CATALOG_REPORT_RELEASE_TYPES,
  CATALOG_REPORT_RESOLVED_CODES,
  CATALOG_REPORT_STATUSES,
  CATALOG_REPORT_URL_MAX,
  CATALOG_REPORT_YEAR_MAX,
  CATALOG_REPORT_YEAR_MIN,
  PHOTO_SUGGESTION_LINK_MAX,
} from "@/lib/catalog-reports";
import {
  isValidReleaseDate,
  MANUAL_RELEASE_TITLE_MAX,
  MANUAL_TRACKS_MAX,
  MANUAL_TRACK_SECONDS_MAX,
  MANUAL_TRACK_TITLE_MAX,
} from "@/lib/manual-releases";
import { isValidCountry, PRONOUN_SETS } from "@/lib/personal-info";
import { normalizeLinkInput } from "@/lib/profile-links";
import {
  PASSWORD_MAX,
  PASSWORD_MIN,
  USERNAME_MAX,
  USERNAME_MIN,
  USERNAME_REGEX,
} from "@/services/auth/account-rules";
import {
  AUDIENCES,
  PROFILE_VISIBILITIES,
  FOLLOW_RELATIONS,
  PROFILE_LINK_KINDS,
  PROFILE_IDENTITY_LIMITS,
  PROFILE_MAX_LINKS,
  PROFILE_MAX_PINNED,
  ONBOARDING_MAX_ALBUMS,
} from "@/services/social/types";
import {
  DIARY_AUDIENCES,
  LISTEN_CONTEXTS,
  LISTEN_REACTIONS,
} from "@/services/diary/types";

// Espejo runtime de docs/04-api/contracts.md y docs/04-api/errors.md.
// Ningún componente debe confiar en ArtistRow/ReleaseGroupRow de db/schema.ts
// para datos que cruzaron la red — ver docs/02-architecture/frontend-plan/03-best-practices.md.

export const ArtistSchema = z.object({
  id: z.uuid(),
  mbid: z.uuid().nullable(),
  type: z.enum(["person", "group", "various", "unknown"]),
  name: z.string(),
  /** Desambiguación de MusicBrainz (antes `bio`): distingue homónimos, no es una biografía. */
  disambiguation: z.string().nullable(),
  /** Miniatura de la foto de Commons; su crédito va en los campos `photo*`. */
  photoUrl: z.string().nullable(),
  createdAt: z.string(),
  discographySyncedAt: z.string().nullable(),
  discographyCompleteAt: z.string().nullable().optional(),
  // Resincronización (openspec: refresh-discography-on-new-releases); internos, la UI no los usa.
  discographyMbTotal: z.number().int().nullable().optional(),
  discographyCheckedAt: z.string().nullable().optional(),
  discographyRefreshRequestedAt: z.string().nullable().optional(),
  membershipsSyncedAt: z.string().nullable(),
  // Alineación con períodos (openspec: add-artist-lineup-data).
  lineupSyncedAt: z.string().nullable().optional(),
  // Ficha y perfil (openspec: enrich-artist-profile). Fechas con la precisión de MusicBrainz.
  country: z.string().nullable().optional(),
  beginAreaName: z.string().nullable().optional(),
  endAreaName: z.string().nullable().optional(),
  lifeBegin: z.string().nullable().optional(),
  lifeEnd: z.string().nullable().optional(),
  lifeEnded: z.boolean().nullable().optional(),
  wikidataId: z.string().nullable().optional(),
  profileSyncedAt: z.string().nullable().optional(),
  wikimediaSyncedAt: z.string().nullable().optional(),
  photoFile: z.string().nullable().optional(),
  photoAuthor: z.string().nullable().optional(),
  photoLicense: z.string().nullable().optional(),
  photoLicenseUrl: z.string().nullable().optional(),
  photoSourceUrl: z.string().nullable().optional(),
  photoBlockedAt: z.string().nullable().optional(),
  /** `curated`: la foto la eligió quien cura a partir de una sugerencia (openspec: add-artist-photo-suggestions). */
  photoOrigin: z.enum(ARTIST_PHOTO_ORIGINS).optional(),
});
export type Artist = z.infer<typeof ArtistSchema>;

export const ReleaseGroupCategorySchema = z.enum([
  "studio",
  "single_ep",
  "compilation",
  "live_other",
]);
export type ReleaseGroupCategory = z.infer<typeof ReleaseGroupCategorySchema>;

export const ReleaseGroupSchema = z.object({
  id: z.uuid(),
  mbid: z.uuid().nullable(),
  title: z.string(),
  category: ReleaseGroupCategorySchema,
  // Fecha de lanzamiento canónica del release-group (openspec:
  // canonicalize-release-group). `firstReleaseDate` solo con precisión
  // diaria; `firstReleaseYear` con cualquier año conocido. Es la fecha del
  // ÁLBUM, distinta de `release.releaseDate` (fecha de la edición ingerida).
  firstReleaseDate: z.string().nullable(),
  firstReleaseYear: z.number().int().nullable(),
  createdAt: z.string(),
  // Carátula conocida y estado de resolución (openspec: mirror-cover-art).
  // `coverResolved` es verdadero cuando la resolución ya se puede usar sin
  // consultar Cover Art Archive: URL conocida, ausencia confirmada dentro de
  // la ventana de negativos o carátula retirada. `AlbumCard` usa
  // `coverThumbUrl` en la carga inicial solo si `coverResolved` es verdadero.
  coverThumbUrl: z.string().nullable(),
  coverResolved: z.boolean(),
});
export type ReleaseGroup = z.infer<typeof ReleaseGroupSchema>;

export const ArtistMembershipSchema = z.object({
  artistId: z.uuid(),
  name: z.string(),
  type: z.enum(["person", "group", "various", "unknown"]),
  role: z.string().nullable(),
  joinedOn: z.string().nullable(),
  leftOn: z.string().nullable(),
});
export type ArtistMembership = z.infer<typeof ArtistMembershipSchema>;

// Espejo runtime de la búsqueda por tipo (src/services/catalog/search/types.ts,
// openspec: redesign-scoped-search) — contrato de GET /api/catalog/search.
const CatalogArtistTypeSchema = z.enum(["person", "group", "various", "unknown"]);

export const ArtistSearchResultSchema = z.object({
  kind: z.literal("artist"),
  id: z.uuid(),
  mbid: z.uuid().nullable(),
  name: z.string(),
  disambiguation: z.string().nullable(),
  artistType: CatalogArtistTypeSchema,
  country: z.string().nullable(),
  cached: z.boolean(),
  exact: z.boolean(),
  photoUrl: z.string().nullable().optional(),
  beginYear: z.number().int().nullable().optional(),
  endYear: z.number().int().nullable().optional(),
  discCount: z.number().int().nullable().optional(),
  beginArea: z.string().nullable().optional(),
  activeFrom: z.number().int().nullable().optional(),
  activeTo: z.number().int().nullable().optional(),
  memberOf: z.object({ id: z.uuid(), name: z.string(), more: z.number().int() }).nullable().optional(),
});
export type ArtistSearchResult = z.infer<typeof ArtistSearchResultSchema>;

export const AlbumSearchResultSchema = z.object({
  kind: z.literal("release-group"),
  id: z.uuid(),
  mbid: z.uuid().nullable(),
  title: z.string(),
  artistName: z.string().nullable(),
  category: ReleaseGroupCategorySchema,
  year: z.number().int().nullable(),
  cached: z.boolean(),
  coverThumbUrl: z.string().nullable(),
  coverResolved: z.boolean(),
  community: z.object({ average: z.number().nullable(), count: z.number().int() }).optional(),
  yourStars: z.number().nullable().optional(),
  genre: z.object({ slug: z.string(), name: z.string(), nameEs: z.string().nullable() }).nullable().optional(),
  artistCountry: z.string().nullable().optional(),
});
export type AlbumSearchResult = z.infer<typeof AlbumSearchResultSchema>;

export const SongAlbumSchema = z.object({
  id: z.uuid(),
  mbid: z.uuid().nullable(),
  title: z.string(),
  category: ReleaseGroupCategorySchema,
  year: z.number().int().nullable(),
  coverThumbUrl: z.string().nullable(),
  coverResolved: z.boolean(),
});
export type SongAlbum = z.infer<typeof SongAlbumSchema>;

/** Álbum de solo texto de una canción del modo de elección (openspec: add-pick-song-release-context). */
export const SongReleaseContextSchema = z.object({ title: z.string(), year: z.number().int().nullable() });
export type SongReleaseContext = z.infer<typeof SongReleaseContextSchema>;

export const SongGroupResultSchema = z.object({
  kind: z.literal("song"),
  key: z.string(),
  title: z.string(),
  artistName: z.string().nullable(),
  recordingId: z.uuid().nullable(),
  mbid: z.uuid().nullable(),
  albums: z.array(SongAlbumSchema),
  releaseContext: SongReleaseContextSchema.nullable().optional(),
  query: z.string(),
  durationSec: z.number().int().nullable().optional(),
});
export type SongGroupResult = z.infer<typeof SongGroupResultSchema>;

const SearchRefineHintSchema = z.object({
  total: z.number().int(),
  artists: z.array(z.string()),
});
export type SearchRefineHint = z.infer<typeof SearchRefineHintSchema>;

const SongInterpretationSchema = z.object({
  song: z.string(),
  artistName: z.string().nullable(),
});
export type SongInterpretation = z.infer<typeof SongInterpretationSchema>;

export const ArtistSearchResponseSchema = z.object({
  type: z.literal("artist"),
  results: z.array(ArtistSearchResultSchema),
  remoteFailed: z.boolean(),
  total: z.number().int().nullable().optional(),
  nextOffset: z.number().int().nullable().optional(),
  catalogOnly: z.boolean().optional(),
});
export type ArtistSearchResponse = z.infer<typeof ArtistSearchResponseSchema>;

export const AlbumSearchResponseSchema = z.object({
  type: z.literal("album"),
  results: z.array(AlbumSearchResultSchema),
  remoteFailed: z.boolean(),
  total: z.number().int().nullable(),
  nextOffset: z.number().int().nullable(),
  refine: SearchRefineHintSchema.nullable(),
  catalogOnly: z.boolean().optional(),
});
export type AlbumSearchResponse = z.infer<typeof AlbumSearchResponseSchema>;

export const SongSearchResponseSchema = z.object({
  type: z.literal("song"),
  results: z.array(SongGroupResultSchema),
  remoteFailed: z.boolean(),
  total: z.number().int().nullable(),
  nextOffset: z.number().int().nullable(),
  interpretation: SongInterpretationSchema.nullable(),
  alternatives: z.array(SongInterpretationSchema.extend({ query: z.string() })),
  refine: SearchRefineHintSchema.nullable(),
});
export type SongSearchResponse = z.infer<typeof SongSearchResponseSchema>;

export const CatalogSearchResponseSchema = z.discriminatedUnion("type", [
  ArtistSearchResponseSchema,
  AlbumSearchResponseSchema,
  SongSearchResponseSchema,
]);
export type CatalogSearchResponse = z.infer<typeof CatalogSearchResponseSchema>;

// Sugerencias del buscador (GET /api/search/suggest, capacidad search-typeahead).
export const SearchSuggestionSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("artist"),
    id: z.uuid(),
    name: z.string(),
    artistType: CatalogArtistTypeSchema,
    disambiguation: z.string().nullable(),
  }),
  z.object({
    kind: z.literal("album"),
    id: z.uuid(),
    title: z.string(),
    artistName: z.string().nullable(),
    year: z.number().int().nullable(),
    // El servidor siempre la envía (redesign-welcome-phase1); opcional para quien no la necesita.
    category: ReleaseGroupCategorySchema.optional(),
    bridge: z.boolean(),
    coverThumbUrl: z.string().nullable(),
    coverResolved: z.boolean(),
  }),
  z.object({
    kind: z.literal("song"),
    id: z.uuid(),
    title: z.string(),
    artistName: z.string().nullable(),
  }),
  z.object({
    kind: z.literal("user"),
    id: z.uuid(),
    username: z.string(),
    displayName: z.string().nullable(),
    avatarUrl: z.string().nullable(),
  }),
]);
export type SearchSuggestion = z.infer<typeof SearchSuggestionSchema>;

export const SearchSuggestionsResponseSchema = z.object({
  suggestions: z.array(SearchSuggestionSchema),
});
export type SearchSuggestionsResponse = z.infer<typeof SearchSuggestionsResponseSchema>;

export const ArtistWithDiscographySchema = z.object({
  artist: ArtistSchema,
  releaseGroups: z.array(ReleaseGroupSchema),
  memberships: z.array(ArtistMembershipSchema),
});
export type ArtistWithDiscography = z.infer<typeof ArtistWithDiscographySchema>;

/** Discos propios de un artista para el modal de inicio del recorrido (`GET /api/catalog/artist/:id/journey-albums`). */
export const ArtistJourneyAlbumsResponseSchema = z.object({ albums: z.array(ReleaseGroupSchema) });

export const ReleaseSchema = z.object({
  id: z.uuid(),
  mbid: z.uuid().nullable(),
  releaseGroupId: z.uuid(),
  editionLabel: z.string(),
  releaseDate: z.string().nullable(),
  coverThumbUrl: z.string().nullable(),
});

export const TrackCreditSchema = z.object({
  artistId: z.uuid(),
  name: z.string(),
  role: z.enum(["primary", "featured"]),
  joinPhrase: z.string().nullable(),
});

export const VersionLinkSchema = z.object({ recordingId: z.uuid(), title: z.string() });

export const TrackSchema = z.object({
  recordingId: z.uuid(),
  position: z.number().int(),
  discNumber: z.number().int(),
  title: z.string(),
  durationSec: z.number().int().nullable(),
  credits: z.array(TrackCreditSchema),
});
export type Track = z.infer<typeof TrackSchema>;

/**
 * `GET /api/catalog/release-group/{id}/editions/{editionId}/extra-tracks` (openspec:
 * enrich-album-editions-and-credits): pistas que una edición agrega a la lista del álbum.
 */
export const ExtraTrackSchema = z.object({
  recordingId: z.uuid(),
  discNumber: z.number().int(),
  position: z.number().int(),
  title: z.string(),
  durationSec: z.number().int().nullable(),
  versionAttributes: z.array(z.string()),
  versionOf: VersionLinkSchema.nullable(),
});
export const ExtraTracksResponseSchema = z.object({ tracks: z.array(ExtraTrackSchema) });
export type ExtraTracksResponse = z.infer<typeof ExtraTracksResponseSchema>;

export const ReleaseWithTracksSchema = z.object({
  // `releaseGroup` es la obra (openspec: canonicalize-release-group): lleva
  // la categoría/tipo de obra y la fecha canónica del álbum. `release` sigue
  // siendo la edición representativa ingerida.
  releaseGroup: ReleaseGroupSchema,
  release: ReleaseSchema,
  cover: z.string().nullable(),
  tracks: z.array(TrackSchema),
});
export type ReleaseWithTracks = z.infer<typeof ReleaseWithTracksSchema>;

// Endpoint cover-only: solo la carátula del release-group, sin tracklist.
export const CoverSchema = z.object({
  cover: z.string().nullable(),
});
export type Cover = z.infer<typeof CoverSchema>;

// Catálogo de códigos de docs/04-api/errors.md — mantener sincronizado a mano.
export const ErrorCodeSchema = z.enum([
  "VALIDATION_ERROR",
  "ARTIST_NOT_FOUND",
  "ALBUM_NOT_FOUND",
  "RECORDING_NOT_FOUND",
  "NO_EDITIONS_FOUND",
  "EDITION_NOT_FOUND",
  "EDITION_IS_BOX",
  "AUTH_REQUIRED",
  "INVALID_CREDENTIALS",
  "USERNAME_TAKEN",
  "EMAIL_TAKEN",
  "RATE_LIMITED",
  "PERMISSION_DENIED",
  "INVALID_TARGET",
  "INVALID_RATING",
  "INVALID_COMMENT",
  "INVALID_TOPIC",
  "REPLIES_NOT_ALLOWED",
  "RATING_NOT_FOUND",
  "COMMENT_NOT_FOUND",
  "REVIEW_NOT_FOUND",
  "REVIEW_REQUIRES_RATING",
  "REVIEW_TARGET_NOT_SUPPORTED",
  "INTERNAL_ERROR",
  "EMAIL_TAKEN_BY_LOCAL",
  "OAUTH_CONFIG_MISSING",
  "OAUTH_STATE_INVALID",
  "OAUTH_CANCELLED",
  "OAUTH_CALLBACK_INVALID",
  "OAUTH_TOKEN_INVALID",
  "OAUTH_EMAIL_NOT_VERIFIED",
  "INVALID_RESET_TOKEN",
  "PASSWORD_REUSED",
  "EMAIL_CONFIG_MISSING",
  "INVALID_VERIFICATION_TOKEN",
  "EMAIL_ALREADY_VERIFIED",
  "USER_NOT_FOUND",
  "RELATION_INVALID",
  "REQUEST_NOT_FOUND",
  "BLOCKED",
  "LISTEN_ENTRY_NOT_FOUND",
  "DIARY_TARGET_INVALID",
  "FAVORITE_NOT_FOUND",
  "FAVORITE_TARGET_INVALID",
  "WANT_TO_LISTEN_TARGET_INVALID",
  "LIST_NOT_FOUND",
  "LIST_TARGET_INVALID",
  "LIST_ITEM_NOT_FOUND",
  "ARTIST_JOURNEY_NOT_FOUND",
  "CAMINO_NOT_FOUND",
  "COLLECTION_ENTRY_NOT_FOUND",
  "WANTED_ENTRY_NOT_FOUND",
  "CONCERT_NOT_FOUND",
  "SHARED_CONCERT_NOT_FOUND",
  "CONCERT_DUPLICATE",
  "CONCERT_IMPLAUSIBLE",
  "CONCERT_CREATE_NOT_ALLOWED",
  "CONCERT_CREATE_LIMIT",
  "CONCERT_MERGE_INVALID",
  "CONCERT_LINK_INVALID",
  "CONCERT_LINK_CONFLICT",
"MODERATION_REPORT_NOT_FOUND",
  "RESTRICTION_NOT_FOUND",
  "SOCIAL_SUSPENSION_ACTIVE",
  "GENRE_NOT_FOUND",
  "GENRE_VOTE_NO_INTERACTION",
  "MUSIC_IDENTITY_GENRES_FULL",
  "ROLE_REQUIRED",
  "REAUTH_REQUIRED",
  "USERNAME_CHANGE_COOLDOWN",
  "LAST_ACCESS_METHOD",
  "OAUTH_IDENTITY_TAKEN",
  "OAUTH_IDENTITY_MISMATCH",
  "SESSION_NOT_FOUND",
  "ACCOUNT_DELETION_BLOCKED",
  "IMAGE_UNSUPPORTED_FORMAT",
  "IMAGE_TOO_LARGE",
  "PAYLOAD_TOO_LARGE",
  "UNSUPPORTED_MEDIA_TYPE",
  "CSRF_ORIGIN_MISMATCH",
  "IMAGE_DIMENSIONS_EXCEEDED",
  "IMAGE_DIMENSIONS_INSUFFICIENT",
  "FEATURE_NOT_PUBLISHED",
  "FEATURE_NOT_ELIGIBLE",
  "FEATURED_NOT_FOUND",
  "FEATURED_ORDER_CONFLICT",
  "TEMPLATE_NOT_FOUND",
  "EMAIL_NOT_VERIFIED",
  "INVALID_UNSUBSCRIBE_TOKEN",
  "PROFILE_PRIVATE",
  "SHARE_TARGET_NOT_FOUND",
  "LAMINA_NOT_FOUND",
  "DISCOGRAPHY_NOT_FOUND",
  "YEAR_NOT_FOUND",
  // Reportes de datos del catálogo (openspec: add-catalog-data-reports).
  "CATALOG_REPORT_LIMIT",
  "CATALOG_REPORT_NOT_FOUND",
  "CATALOG_REPORT_CLOSED",
  "PHOTO_LINK_INVALID",
  "PHOTO_FILE_NOT_FOUND",
  "PHOTO_LICENSE_NOT_FREE",
  "PHOTO_FORMAT_UNSUPPORTED",
  "PHOTO_TOO_SMALL",
  "PHOTO_SOURCE_UNAVAILABLE",
  "PHOTO_PREVIEW_LIMIT",
  "PHOTO_NO_LONGER_VALID",
  "PHOTO_ALREADY_SET",
  "PHOTO_NOT_CURATED",
  "ARTIST_PHOTO_BLOCKED",
  "ARTIST_PHOTO_UNSUPPORTED",
  "CATALOG_REFRESH_UNAVAILABLE",
  // Discos cargados a mano (openspec: add-manual-releases).
  "MANUAL_RELEASE_NOT_MANUAL",
  "MANUAL_RELEASE_HAS_CONTENT",
  "MANUAL_LINK_ARTIST_MISMATCH",
  "MANUAL_LINK_HAS_CONTENT",
]);
export type ErrorCode = z.infer<typeof ErrorCodeSchema>;

export const RegisterRequestSchema = z.object({
  username: z
    .string()
    .trim()
    .min(USERNAME_MIN)
    .max(USERNAME_MAX)
    .regex(USERNAME_REGEX),
  email: z.email().transform((value) => value.toLowerCase()),
  password: z.string().min(PASSWORD_MIN).max(PASSWORD_MAX),
  // Casilla de los Términos del servicio (openspec: add-terms-acceptance): sin ella no hay alta.
  acceptTerms: z.literal(true),
  // Locale para el correo de verificación (change add-email-verification).
  locale: z.string().trim().max(10).optional(),
});
export type RegisterRequest = z.infer<typeof RegisterRequestSchema>;

export const LoginRequestSchema = z.object({
  identifier: z.string().trim().min(1).max(320),
  password: z.string().min(1).max(PASSWORD_MAX),
  // Mantener la sesión en el dispositivo (change add-keep-signed-in); ausente = sí.
  remember: z.boolean().optional(),
});
export type LoginRequest = z.infer<typeof LoginRequestSchema>;

// Recuperación de contraseña (change add-password-reset). El locale se valida
// de nuevo en el servidor contra los locales soportados; acá solo viaja como
// string opcional desde el formulario.
export const ForgotPasswordRequestSchema = z.object({
  email: z.email().max(320).transform((value) => value.toLowerCase()),
  locale: z.string().trim().max(10).optional(),
});
export type ForgotPasswordRequest = z.infer<typeof ForgotPasswordRequestSchema>;

export const ResetPasswordRequestSchema = z.object({
  token: z.string().trim().min(1).max(512),
  password: z.string().min(PASSWORD_MIN).max(PASSWORD_MAX),
});
export type ResetPasswordRequest = z.infer<typeof ResetPasswordRequestSchema>;

// Verificación de email (change add-email-verification).
export const VerifyEmailRequestSchema = z.object({
  token: z.string().trim().min(1).max(512),
});
export type VerifyEmailRequest = z.infer<typeof VerifyEmailRequestSchema>;

export const ResendEmailRequestSchema = z.object({
  locale: z.string().trim().max(10).optional(),
});
export type ResendEmailRequest = z.infer<typeof ResendEmailRequestSchema>;

export const OkResponseSchema = z.object({ ok: z.literal(true) });
export type OkResponse = z.infer<typeof OkResponseSchema>;

export const ReportContentRequestSchema = z.object({
  targetType: z.enum(["comment", "review", "user"]),
  targetId: z.uuid(),
  reason: z.string().trim().min(1).max(1000),
});
export type ReportContentRequest = z.infer<typeof ReportContentRequestSchema>;

export const ReportContentResponseSchema = z.object({
  report: z.object({ id: z.uuid() }).nullable(),
});

export const ModerationStatusSchema = z.enum(["pending", "resolved", "dismissed"]);
export const ModerationTargetTypeSchema = z.enum(["comment", "review", "list", "concert"]);
export const ModerationReportQuerySchema = z.object({
  status: ModerationStatusSchema.default("pending"),
  targetType: z.enum(["comment", "review", "user", "concert"]).optional(),
  page: z.coerce.number().int().min(1).max(MAX_PAGE).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});
export const ModerationActionRequestSchema = z.object({
  action: z.enum(["hide", "restore"]),
  reason: z.string().trim().min(1).max(1000),
});
export const ModerationReportStatusSchema = z.object({
  status: z.enum(["resolved", "dismissed"]),
});
export const SocialSuspensionRequestSchema = z
  .object({
    userId: z.uuid().optional(),
    identifier: z.string().trim().min(1).max(320).optional(),
    reason: z.string().trim().min(1).max(1000),
    expiresAt: z.coerce.date().refine((date) => date.getTime() > Date.now(), "La expiración debe ser futura"),
  })
  .refine((data) => Boolean(data.userId) !== Boolean(data.identifier), {
    message: "Se requiere userId o identifier",
    path: ["identifier"],
  });
export const EditorialListMutationResponseSchema = z.object({ ok: z.literal(true) });
/** Respuesta vacía de un `DELETE` con 204 (cuerpo nulo). */
export const NoContentResponseSchema = z.null();
export const ModerationActionResponseSchema = z.object({ ok: z.literal(true) });
export const ModerationReportSchema = z.object({
  id: z.uuid(),
  reason: z.string(),
  status: ModerationStatusSchema,
  createdAt: z.string(),
  targetType: z.enum(["comment", "review", "user", "concert"]),
  /** Motivo cerrado de un reporte de concierto (openspec: add-shared-concerts-phase2); `null` en los demás. */
  reasonCode: z.enum(["did_not_happen", "duplicate", "wrong_data"]).nullable(),
  reporter: z.object({ id: z.uuid(), username: z.string(), displayName: z.string().nullable() }),
  comment: z.object({ id: z.uuid().nullable(), body: z.string().nullable(), moderationStatus: z.string().nullable() }).nullable(),
  review: z.object({ id: z.uuid().nullable(), title: z.string().nullable(), body: z.string().nullable(), moderationStatus: z.string().nullable() }).nullable(),
  user: z.object({ id: z.uuid().nullable(), username: z.string().nullable(), displayName: z.string().nullable() }).nullable(),
  concert: z
    .object({
      id: z.uuid().nullable(),
      name: z.string().nullable(),
      eventDate: z.string().nullable(),
      status: z.string().nullable(),
      source: z.string().nullable(),
    })
    .nullable(),
});
export const ModerationReportsResponseSchema = z.object({
  reports: z.array(ModerationReportSchema),
  status: ModerationStatusSchema,
  page: z.number().int(),
  pageSize: z.number().int(),
  hasNext: z.boolean(),
});
export const EditorialListStateSchema = z.enum([
  "draft",
  "submitted",
  "published",
  "withdrawn",
  "personal",
]);
export type EditorialListState = z.infer<typeof EditorialListStateSchema>;

export const EditorialListSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  description: z.string().nullable(),
  audience: z.string(),
  moderationStatus: z.string(),
  isOfficial: z.boolean(),
  officialPublishedAt: z.string().nullable(),
  officialWithdrawnAt: z.string().nullable(),
  editorialSubmittedAt: z.string().nullable(),
  createdAt: z.string(),
  owner: z.object({ id: z.uuid(), username: z.string(), displayName: z.string().nullable() }),
  author: z
    .object({ id: z.uuid(), username: z.string(), displayName: z.string().nullable() })
    .nullable(),
  state: EditorialListStateSchema,
});
export const EditorialListsResponseSchema = z.object({ lists: z.array(EditorialListSchema) });
// --- Colecciones destacadas de /explore: consola editorial (openspec: manage-explore-featured-console) ---

export const FeaturedStatusSchema = z.enum([
  "in_rail",
  "beyond_limit",
  "scheduled",
  "expired",
  "withdrawn",
  "hidden",
  "not_public",
  "empty",
]);
export type FeaturedStatus = z.infer<typeof FeaturedStatusSchema>;

/** Familias de colección (migración 0071): toda colección destacada tiene una. */
export const CollectionFamilySchema = z.enum(["ephemeris", "awards", "releases", "discovery", "rankings"]);
export type CollectionFamilyValue = z.infer<typeof CollectionFamilySchema>;

export const FeaturedAdminRowSchema = z.object({
  listId: z.uuid(),
  title: z.string(),
  source: z.enum(["curated", "template"]),
  group: z.enum(["curated", "automatic"]),
  templateKey: z.string().nullable(),
  periodKey: z.string().nullable(),
  family: CollectionFamilySchema,
  rank: z.number().int(),
  weight: z.number().int(),
  startsAt: z.string(),
  expiresAt: z.string().nullable(),
  itemCount: z.number().int(),
  status: FeaturedStatusSchema,
  orderable: z.boolean(),
});
export type FeaturedAdminRow = z.infer<typeof FeaturedAdminRowSchema>;

export const FeaturedAdminResponseSchema = z.object({
  featured: z.array(FeaturedAdminRowSchema),
  eligible: z.array(z.object({ id: z.uuid(), title: z.string() })),
});
export type FeaturedAdminResponse = z.infer<typeof FeaturedAdminResponseSchema>;

const FeaturedWeightSchema = z.number().int().min(0).max(1000);
const IsoDateTimeSchema = z.iso.datetime({ offset: true });

export const FeatureListRequestSchema = z.object({
  listId: z.uuid(),
  family: CollectionFamilySchema,
  startsAt: IsoDateTimeSchema.optional(),
  expiresAt: IsoDateTimeSchema.nullable().optional(),
  weight: FeaturedWeightSchema.optional(),
});
export type FeatureListRequest = z.infer<typeof FeatureListRequestSchema>;

export const UpdateFeaturedScheduleRequestSchema = z
  .object({
    startsAt: IsoDateTimeSchema.optional(),
    expiresAt: IsoDateTimeSchema.nullable().optional(),
    weight: FeaturedWeightSchema.optional(),
  })
  .refine((changes) => Object.keys(changes).length > 0, { message: "No hay campos para actualizar" });
export type UpdateFeaturedScheduleRequest = z.infer<typeof UpdateFeaturedScheduleRequestSchema>;

/** Grupo del panel de la consola (ayuda para quien edita; el riel público es uno solo). */
export const FeaturedGroupSchema = z.enum(["curated", "automatic"]);
export type FeaturedGroup = z.infer<typeof FeaturedGroupSchema>;

// Una sola secuencia sobre los dos orígenes (ADR 0038): el cuerpo ya no lleva grupo.
export const ReorderFeaturedRequestSchema = z.object({
  listIds: z.array(z.uuid()).min(1).max(200),
});
export type ReorderFeaturedRequest = z.infer<typeof ReorderFeaturedRequestSchema>;

export const TemplateAdminRowSchema = z.object({
  key: z.string(),
  paused: z.boolean(),
  pausedAt: z.string().nullable(),
  lastRun: z
    .object({
      status: z.enum(["running", "succeeded", "failed"]),
      startedAt: z.string(),
      finishedAt: z.string().nullable(),
      itemCount: z.number().int().nullable(),
      error: z.string().nullable(),
    })
    .nullable(),
  lastSuccessAt: z.string().nullable(),
  lastItemCount: z.number().int().nullable(),
  nextDueAt: z.string().nullable(),
  current: z
    .object({ listId: z.uuid(), title: z.string(), periodKey: z.string(), inRail: z.boolean() })
    .nullable(),
});
export type TemplateAdminRow = z.infer<typeof TemplateAdminRowSchema>;
export const TemplatesAdminResponseSchema = z.object({ templates: z.array(TemplateAdminRowSchema) });
export type TemplatesAdminResponse = z.infer<typeof TemplatesAdminResponseSchema>;

export const SocialRestrictionSchema = z.object({
  id: z.uuid(),
  userId: z.uuid(),
  scope: z.literal("social_activity"),
  startsAt: z.string(),
  expiresAt: z.string().nullable(),
  reason: z.string(),
  revokedAt: z.string().nullable(),
  createdAt: z.string(),
  user: z.object({ username: z.string(), displayName: z.string().nullable() }),
});
export const SocialRestrictionsResponseSchema = z.object({ restrictions: z.array(SocialRestrictionSchema) });
export const SocialRestrictionMutationResponseSchema = z.object({
  restriction: z.object({ id: z.uuid() }),
});

export const AuthUserSchema = z.object({
  id: z.uuid(),
  username: z.string(),
  email: z.email(),
  displayName: z.string().nullable(),
  // Idioma preferido guardado en la cuenta (spec account-preferences); el login
  // lo usa para llevar a la persona a su idioma. Ausente/nulo = sin preferencia.
  locale: z.enum(routing.locales).nullable().optional(),
});
export type AuthUser = z.infer<typeof AuthUserSchema>;

export const AuthResponseSchema = z.object({ user: AuthUserSchema });
export type AuthResponse = z.infer<typeof AuthResponseSchema>;

export const LogoutResponseSchema = z.object({ ok: z.literal(true) });

export const RecordingSchema = z.object({
  id: z.uuid(),
  mbid: z.uuid().nullable(),
  title: z.string(),
  durationSec: z.number().int().nullable(),
});
export type Recording = z.infer<typeof RecordingSchema>;

export const RecordingCreditSchema = TrackCreditSchema;
export const ContainingAlbumSchema = z.object({
  releaseGroupId: z.uuid(),
  title: z.string(),
  category: z.string(),
  coverThumbUrl: z.string().nullable(),
  firstReleaseDate: z.string().nullable(),
  firstReleaseYear: z.number().int().nullable(),
});
export const RecordingAppearanceSchema = z.object({
  releaseId: z.uuid(),
  releaseGroupId: z.uuid(),
  albumTitle: z.string(),
  editionLabel: z.string(),
  releaseDate: z.string().nullable(),
  coverThumbUrl: z.string().nullable(),
  discNumber: z.number().int(),
  position: z.number().int(),
});
export const RecordingDetailSchema = z.object({
  recording: RecordingSchema,
  versionAttributes: z.array(z.string()),
  credits: z.array(RecordingCreditSchema),
  containingAlbums: z.array(ContainingAlbumSchema),
  appearances: z.array(RecordingAppearanceSchema),
  primaryArtist: z.object({ id: z.uuid(), name: z.string() }).nullable(),
});
export type RecordingDetailResponse = z.infer<typeof RecordingDetailSchema>;

export const SocialTargetSchema = z
  .object({
    artistId: z.uuid().optional(),
    releaseGroupId: z.uuid().optional(),
    recordingId: z.uuid().optional(),
  })
  .refine(
    (target) =>
      [target.artistId, target.releaseGroupId, target.recordingId].filter(
        Boolean,
      ).length === 1,
    { message: "Debe indicarse exactamente un objetivo" },
  );

// Al menos uno de los dos valores; con solo `detailedScore` el servidor deriva las
// estrellas (openspec: define-detailed-score, D4).
const hasRatingValue = (value: { stars?: number; detailedScore?: number }) =>
  value.stars !== undefined || value.detailedScore !== undefined;
const atLeastOneRatingValue = {
  message: "Se requiere al menos estrellas o puntaje detallado",
};

export const RatingRequestSchema = SocialTargetSchema.extend({
  stars: z.number().min(0.5).max(5).multipleOf(0.5).optional(),
  detailedScore: z.number().int().min(1).max(100).optional(),
}).refine(hasRatingValue, atLeastOneRatingValue);
export type RatingRequest = z.infer<typeof RatingRequestSchema>;
export const RatingMutationSchema = z
  .object({
    stars: z.number().min(0.5).max(5).multipleOf(0.5).optional(),
    detailedScore: z.number().int().min(1).max(100).optional(),
  })
  .refine(hasRatingValue, atLeastOneRatingValue);

// Tema de los comentarios de artista (add-artist-comment-topics). Mismo catálogo que el `CHECK`
// de la migración 0065 (`COMMENT_TOPICS` en `@/db/schema`).
export const CommentTopicSchema = z.enum(["start", "albums", "songs", "general"]);
export type CommentTopic = z.infer<typeof CommentTopicSchema>;

export const CommentRequestSchema = SocialTargetSchema.extend({
  body: z.string().trim().min(1).max(5000),
  // Opcional: en artista, por defecto `general`; en álbum/canción, el servicio lo rechaza.
  topic: z.string().optional(),
});
export type CommentRequest = z.infer<typeof CommentRequestSchema>;

export const SocialTargetTypeSchema = z.enum([
  "artist",
  "release-group",
  "recording",
]);
export type SocialTargetType = z.infer<typeof SocialTargetTypeSchema>;

export const RatingSchema = z.object({
  id: z.uuid(),
  stars: z.number(),
  detailedScore: z.number().int().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
  // Solo poblado por `getRatings` (lectura); ausente en las respuestas de
  // mutación (`upsertRating`), igual que los campos diary-only de
  // `ListenEntrySchema`.
  isHighlighted: z.boolean().optional(),
});
export const RatingMutationResponseSchema = z.object({ rating: RatingSchema });
export const RatingAggregateSchema = z.object({
  count: z.number().int(),
  averageStars: z.number().nullable(),
  averageDetailedScore: z.number().nullable(),
});
export const RatingsResponseSchema = z.object({
  own: RatingSchema.nullable(),
  aggregate: RatingAggregateSchema,
});
export type RatingsResponse = z.infer<typeof RatingsResponseSchema>;

export const CommentSchema = z.object({
  id: z.uuid(),
  user: z.object({
    id: z.uuid(),
    username: z.string(),
    displayName: z.string().nullable(),
    // Autoría de una cuenta desactivada (spec account-lifecycle): `username` viene vacío
    // y `displayName` nulo; la interfaz muestra «Cuenta desactivada», sin enlace.
    deactivated: z.boolean().optional(),
  }),
  body: z.string(),
  // Tema del comentario de artista; null en álbum y canción (add-artist-comment-topics).
  topic: CommentTopicSchema.nullable().default(null),
  // Respuestas (add-comment-replies): `parentId` es la raíz de una respuesta (null en una raíz);
  // `replyCount` cuenta las respuestas visibles de una raíz (0 en una respuesta y en álbum/canción).
  parentId: z.uuid().nullable().default(null),
  replyCount: z.number().int().default(0),
  createdAt: z.string(),
  // Likes (add-comment-likes): cifra visible (null bajo el umbral de 3) y si el visitante likeó.
  likeCount: z.number().int().nullable().default(null),
  likedByMe: z.boolean().default(false),
});
export const CommentLikeResponseSchema = z.object({
  liked: z.boolean(),
  likeCount: z.number().int().nullable(),
});
export const CommentMutationResponseSchema = z.object({
  comment: CommentSchema,
});
export const CommentsResponseSchema = z.object({
  comments: z.array(CommentSchema),
  page: z.number().int(),
  pageSize: z.number().int(),
  hasNext: z.boolean(),
});
export type CommentsResponse = z.infer<typeof CommentsResponseSchema>;

// Reseña (openspec: add-album-review). `title` opcional: se acepta ausente o
// cadena vacía y ambas se persisten como null. `stars`/`detailedScore`
// opcionales: cuando llegan, el servicio hace upsert del rating del autor
// (misma validación que el endpoint de rating). El rating no vive en la
// reseña; el listado lo trae por LEFT JOIN.
export const ReviewRequestSchema = z.object({
  // ausente, null o cadena vacía → null; en otro caso, 1–120 tras recortar
  title: z
    .string()
    .trim()
    .max(120)
    .nullish()
    .transform((value) => value || null),
  body: z.string().trim().min(1).max(10000),
  stars: z.number().min(0.5).max(5).multipleOf(0.5).optional(),
  detailedScore: z.number().int().min(1).max(100).optional(),
});
export type ReviewRequest = z.infer<typeof ReviewRequestSchema>;

// Para PATCH: todo opcional, con al menos un campo presente. `title` ausente
// lo deja como está; `title: null` (o cadena vacía) lo borra; un string lo
// reemplaza.
export const ReviewUpdateSchema = z
  .object({
    title: z
      .preprocess(
        (value) => (typeof value === "string" && value.trim() === "" ? null : value),
        z.union([z.string().trim().min(1).max(120), z.null()]),
      )
      .optional(),
    body: z.string().trim().min(1).max(10000).optional(),
    stars: z.number().min(0.5).max(5).multipleOf(0.5).optional(),
    detailedScore: z.number().int().min(1).max(100).optional(),
  })
  .refine((value) => Object.values(value).some((field) => field !== undefined), {
    message: "Debe enviarse al menos un campo",
  });
export type ReviewUpdate = z.infer<typeof ReviewUpdateSchema>;

export const ReviewSchema = z.object({
  id: z.uuid(),
  user: z.object({
    id: z.uuid(),
    username: z.string(),
    displayName: z.string().nullable(),
    // Ver `CommentSchema`: cuenta desactivada → sin nombre ni enlace.
    deactivated: z.boolean().optional(),
  }),
  title: z.string().nullable(),
  body: z.string(),
  rating: z
    .object({ stars: z.number(), detailedScore: z.number().int().nullable() })
    .nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Review = z.infer<typeof ReviewSchema>;

export const ReviewMutationResponseSchema = z.object({ review: ReviewSchema });

/** Orden del índice de reseñas de un objetivo (openspec: redesign-album-page). */
export const REVIEW_SORTS = ["recent", "best", "worst"] as const;
export const ReviewSortSchema = z.enum(REVIEW_SORTS);
export type ReviewSort = z.infer<typeof ReviewSortSchema>;

export const ReviewsResponseSchema = z.object({
  reviews: z.array(ReviewSchema),
  page: z.number().int(),
  pageSize: z.number().int(),
  hasNext: z.boolean(),
});
export type ReviewsResponse = z.infer<typeof ReviewsResponseSchema>;

export const ApiErrorSchema = z.object({
  error: z.string(),
  code: ErrorCodeSchema,
});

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

export const TasteFingerprintSchema = z.object({
  ratingsVisible: z.boolean(),
  ratingCurve: z.array(RatingCurvePointSchema).nullable(),
  totalRatings: z.number().int().nonnegative(),
  decades: z.array(TasteRidgePointSchema),
  genres: z.array(TasteRidgePointSchema),
  genreDataAvailable: z.boolean(),
  split: z.object({
    ratedArtists: z.number().int().nonnegative(),
    ratedAlbums: z.number().int().nonnegative(),
    ratedSongs: z.number().int().nonnegative(),
    collection: z.number().int().nonnegative(),
    lists: z.number().int().nonnegative(),
  }),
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

// --- Diario de escucha (Fase 5, cambio add-listen-diary-reactions) ---

export const ListenContextSchema = z.enum(LISTEN_CONTEXTS);
export type ListenContext = z.infer<typeof ListenContextSchema>;

// Taxonomía de reacción emocional. `null` (ausencia de dato) es distinto de
// `neutral` (elección explícita); los textos viven en i18n.
export const ListenReactionSchema = z.enum(LISTEN_REACTIONS);
export type ListenReaction = z.infer<typeof ListenReactionSchema>;

export const DiaryAudienceSchema = z.enum(DIARY_AUDIENCES);
export type DiaryAudience = z.infer<typeof DiaryAudienceSchema>;

export const ListenTargetSchema = z.object({
  type: SocialTargetTypeSchema,
  id: z.uuid(),
});
export type ListenTarget = z.infer<typeof ListenTargetSchema>;

export const ListenTargetInfoSchema = z.object({
  type: SocialTargetTypeSchema,
  id: z.uuid(),
  title: z.string(),
  subtitle: z.string().nullable(),
  // Nombre del artista principal cuando el objetivo es un álbum o una canción;
  // null para objetivos de tipo artista. Opcional: solo lo puebla el feed
  // (`listFeed`); el diario no lo necesita.
  artistName: z.string().nullable().optional(),
  // Id del artista acreditado, para enlazar `artistName` a su página (openspec:
  // add-feed-artist-link). Mismo criterio de opcionalidad que `artistName`.
  artistId: z.uuid().nullable().optional(),
  // Álbum que contiene esta grabación, cuando el objetivo es una canción
  // (openspec: add-feed-album-sweep) — alimenta la detección de "barrido de
  // álbum" en el cliente; no se muestra en la fila individual. Mismo criterio
  // de opcionalidad que `artistName`: solo lo puebla el feed.
  albumId: z.uuid().nullable().optional(),
  albumTitle: z.string().nullable().optional(),
  coverThumbUrl: z.string().nullable(),
});
export type ListenTargetInfo = z.infer<typeof ListenTargetInfoSchema>;

export const ListenEntrySchema = z.object({
  id: z.uuid(),
  listenContext: ListenContextSchema,
  body: z.string().nullable(),
  reaction: ListenReactionSchema.nullable(),
  audience: DiaryAudienceSchema,
  createdAt: z.string(),
  target: ListenTargetInfoSchema,
  // Destacada (openspec: rework-user-profile) — visible más allá de la
  // audiencia de la entrada, ver spec `listen-diary`. Opcional: solo lo
  // puebla el diario (mismo criterio que `artistName`/`albumId` más arriba,
  // que solo puebla el feed) — el feed no participa de este concepto.
  isHighlighted: z.boolean().optional(),
  // Si el objetivo está en Want to Listen del dueño (openspec: redesign-diary-page,
  // D4) — rotula la opción del menú de la fila. Solo lo puebla el diario propio.
  inWantToListen: z.boolean().optional(),
});
export type ListenEntry = z.infer<typeof ListenEntrySchema>;

export const CreateListenEntryRequestSchema = z.object({
  target: ListenTargetSchema,
});
export type CreateListenEntryRequest = z.infer<typeof CreateListenEntryRequestSchema>;

// Resumen de reacciones públicas de una canción para su página de detalle
// (cambio rebalance-catalog-detail-pages). Solo lectura, servido en el
// Server Component — sin endpoint.
export const RecordingReactionSummarySchema = z.object({
  total: z.number().int().nonnegative(),
  byReaction: z.record(ListenReactionSchema, z.number().int().nonnegative()),
  top: ListenReactionSchema.nullable(),
});
export type RecordingReactionSummaryDto = z.infer<typeof RecordingReactionSummarySchema>;

export const UpdateListenEntryRequestSchema = z
  .object({
    listenContext: ListenContextSchema.optional(),
    body: z.string().max(500).nullable().optional(),
    reaction: ListenReactionSchema.nullable().optional(),
    audience: DiaryAudienceSchema.optional(),
  })
  .refine((changes) => Object.keys(changes).length > 0, {
    message: "Debe indicarse al menos un campo a modificar",
  });
export type UpdateListenEntryRequest = z.infer<typeof UpdateListenEntryRequestSchema>;

export const ListenEntryResponseSchema = z.object({ entry: ListenEntrySchema });
export type ListenEntryResponse = z.infer<typeof ListenEntryResponseSchema>;

export const DiaryListResponseSchema = z.object({
  entries: z.array(ListenEntrySchema),
  page: z.number().int(),
  pageSize: z.number().int(),
  hasNext: z.boolean(),
});
export type DiaryListResponse = z.infer<typeof DiaryListResponseSchema>;

// Pares año/mes con al menos una escucha, para poblar los filtros de Año/Mes
// del diario (openspec: add-diary-date-navigation) — sin conteo, la
// Cronología tiene prohibido mostrar cuántas escuchas hay por mes.
export const DiaryMonthSchema = z.object({
  year: z.number().int(),
  month: z.number().int().min(1).max(12),
});
export type DiaryMonth = z.infer<typeof DiaryMonthSchema>;

export const DiaryMonthsResponseSchema = z.object({ months: z.array(DiaryMonthSchema) });
export type DiaryMonthsResponse = z.infer<typeof DiaryMonthsResponseSchema>;

export const AuthorSummarySchema = z.object({
  id: z.uuid(),
  username: z.string(),
  displayName: z.string().nullable(),
  // Foto de perfil ya resuelta (openspec: connect-avatar-upload). Opcional: solo
  // el feed la completa; el resto de superficies sigue mostrando la inicial.
  avatarUrl: z.string().nullable().optional(),
});
export type AuthorSummary = z.infer<typeof AuthorSummarySchema>;

export const FeedListenEntrySchema = ListenEntrySchema.extend({
  kind: z.literal("listen"),
  author: AuthorSummarySchema,
});
export type FeedListenEntry = z.infer<typeof FeedListenEntrySchema>;

export const BlockedResponseSchema = z.object({ blocked: z.boolean() });
export type BlockedResponse = z.infer<typeof BlockedResponseSchema>;

// ============================================================
// Favoritos (Fase 5, add-favorites-and-lists)
// ============================================================

export const FavoriteTargetSchema = ListenTargetSchema;
export type FavoriteTarget = z.infer<typeof FavoriteTargetSchema>;

export const FavoriteTargetInfoSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  // Ver ListenTargetInfoSchema.artistName — opcional, solo lo puebla el feed.
  artistName: z.string().nullable().optional(),
  // Ver ListenTargetInfoSchema.artistId.
  artistId: z.uuid().nullable().optional(),
  // Ver ListenTargetInfoSchema.albumId — solo lo puebla `listFeed`.
  albumId: z.uuid().nullable().optional(),
  albumTitle: z.string().nullable().optional(),
  coverThumbUrl: z.string().nullable(),
});
export type FavoriteTargetInfo = z.infer<typeof FavoriteTargetInfoSchema>;

export const FavoriteSchema = z.object({
  id: z.uuid(),
  targetType: SocialTargetTypeSchema,
  audience: DiaryAudienceSchema,
  createdAt: z.string(),
  target: FavoriteTargetInfoSchema,
});
export type Favorite = z.infer<typeof FavoriteSchema>;

export const CreateFavoriteRequestSchema = z.object({
  target: FavoriteTargetSchema,
  audience: DiaryAudienceSchema.optional(),
});
export type CreateFavoriteRequest = z.infer<typeof CreateFavoriteRequestSchema>;

export const RemoveFavoriteRequestSchema = z.object({
  target: FavoriteTargetSchema,
});
export type RemoveFavoriteRequest = z.infer<typeof RemoveFavoriteRequestSchema>;

// ============================================================
// Want to Listen (openspec: add-want-to-listen)
// ============================================================

// Acotado a artista y álbum — las canciones quedan fuera por decisión de
// producto (a diferencia de SocialTargetTypeSchema, que también admite
// "recording").
export const WantToListenTargetTypeSchema = z.enum(["artist", "release-group"]);
export type WantToListenTargetType = z.infer<typeof WantToListenTargetTypeSchema>;

export const WantToListenTargetSchema = z.object({
  type: WantToListenTargetTypeSchema,
  id: z.uuid(),
});
export type WantToListenTarget = z.infer<typeof WantToListenTargetSchema>;

export const WantToListenTargetInfoSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  coverThumbUrl: z.string().nullable(),
  // Artista principal acreditado del álbum; `null` para entradas de artista.
  artistName: z.string().nullable().optional(),
  artistId: z.uuid().nullable().optional(),
  // Año y categoría del álbum (openspec: redesign-want-to-listen-views); `null` para artistas.
  year: z.number().int().nullable().optional(),
  category: z.string().nullable().optional(),
});
export type WantToListenTargetInfo = z.infer<typeof WantToListenTargetInfoSchema>;

export const WantToListenEntrySchema = z.object({
  id: z.uuid(),
  targetType: WantToListenTargetTypeSchema,
  createdAt: z.string(),
  target: WantToListenTargetInfoSchema,
});
export type WantToListenEntry = z.infer<typeof WantToListenEntrySchema>;

export const CreateWantToListenRequestSchema = z.object({
  target: WantToListenTargetSchema,
});
export type CreateWantToListenRequest = z.infer<typeof CreateWantToListenRequestSchema>;

export const RemoveWantToListenRequestSchema = z.object({
  target: WantToListenTargetSchema,
});
export type RemoveWantToListenRequest = z.infer<typeof RemoveWantToListenRequestSchema>;

export const WantToListenMutationResponseSchema = z.object({
  entry: WantToListenEntrySchema.nullable(),
});
export type WantToListenMutationResponse = z.infer<typeof WantToListenMutationResponseSchema>;

// Orden del listado propio (openspec: redesign-want-to-listen-toolbar): `recent` es el de siempre.
export const WANT_TO_LISTEN_SORTS = ["recent", "oldest", "alpha"] as const;
export const WantToListenSortSchema = z.enum(WANT_TO_LISTEN_SORTS);
export type WantToListenSort = z.infer<typeof WantToListenSortSchema>;

// Filtros opcionales del listado propio, aplicados en el servidor sobre toda la lista.
export const WantToListenFiltersSchema = z.object({
  type: WantToListenTargetTypeSchema.optional(),
  sort: WantToListenSortSchema.optional(),
});
export type WantToListenFilters = z.infer<typeof WantToListenFiltersSchema>;

// Cantidad de entradas propias por tipo, calculada sin el filtro de tipo (faceta).
export const WantToListenCountsSchema = z.object({
  artist: z.number().int().nonnegative(),
  "release-group": z.number().int().nonnegative(),
});
export type WantToListenCounts = z.infer<typeof WantToListenCountsSchema>;

export const WantToListenListResponseSchema = z.object({
  items: z.array(WantToListenEntrySchema),
  page: z.number().int(),
  pageSize: z.number().int(),
  hasNext: z.boolean(),
  counts: WantToListenCountsSchema,
});
export type WantToListenListResponse = z.infer<typeof WantToListenListResponseSchema>;

// Cambio de audiencia: `{ id }` para un favorito, `{ ids }` para varios a la vez
// (mismo endpoint PATCH). El tope de 50 acota el tamaño de la request y del
// rollback optimista del cliente.
export const UpdateFavoriteAudienceRequestSchema = z.union([
  z.object({ id: z.uuid(), audience: DiaryAudienceSchema }),
  z.object({ ids: z.array(z.uuid()).min(1).max(50), audience: DiaryAudienceSchema }),
]);
export type UpdateFavoriteAudienceRequest = z.infer<typeof UpdateFavoriteAudienceRequestSchema>;

export const FavoriteMutationResponseSchema = z.object({
  favorite: FavoriteSchema.nullable(),
});
export type FavoriteMutationResponse = z.infer<typeof FavoriteMutationResponseSchema>;

// Respuesta del cambio de audiencia en lote: los ids de los favoritos propios
// efectivamente actualizados (los ajenos o inexistentes del conjunto se ignoran).
export const FavoritesAudienceBulkResponseSchema = z.object({
  updatedIds: z.array(z.uuid()),
});
export type FavoritesAudienceBulkResponse = z.infer<typeof FavoritesAudienceBulkResponseSchema>;

export const FAVORITE_SORTS = ["recent", "alpha", "artist"] as const;
export const FavoriteSortSchema = z.enum(FAVORITE_SORTS);
export type FavoriteSort = z.infer<typeof FavoriteSortSchema>;

// Filtros del listado propio de favoritos, todos opcionales y combinables,
// aplicados en el servidor sobre el conjunto completo (mismo patrón que /me/lists).
export const FavoritesFiltersSchema = z.object({
  q: z.string().trim().min(1).max(100).optional(),
  type: SocialTargetTypeSchema.optional(),
  audience: DiaryAudienceSchema.optional(),
  sort: FavoriteSortSchema.optional(),
});
export type FavoritesFilters = z.infer<typeof FavoritesFiltersSchema>;

// Conteo de favoritos propios por tipo de entidad, sobre el conjunto completo.
export const FavoriteCountsSchema = z.object({
  artist: z.number().int().nonnegative(),
  "release-group": z.number().int().nonnegative(),
  recording: z.number().int().nonnegative(),
});
export type FavoriteCounts = z.infer<typeof FavoriteCountsSchema>;

// Cantidad de favoritos propios por audiencia, calculada sin el filtro de audiencia (faceta: cada audiencia
// sigue mostrando su cantidad). Solo la lista propia la lleva (openspec: redesign-favorites-summary-toolbar).
export const FavoriteAudienceFacetSchema = z.object({
  private: z.number().int().nonnegative(),
  followers: z.number().int().nonnegative(),
  public: z.number().int().nonnegative(),
});
export type FavoriteAudienceFacet = z.infer<typeof FavoriteAudienceFacetSchema>;

export const FavoritesListResponseSchema = z.object({
  favorites: z.array(FavoriteSchema),
  page: z.number().int(),
  pageSize: z.number().int(),
  hasNext: z.boolean(),
  counts: FavoriteCountsSchema,
  facets: z.object({ audience: FavoriteAudienceFacetSchema }).optional(),
});
export type FavoritesListResponse = z.infer<typeof FavoritesListResponseSchema>;

// ============================================================
// Listas (Fase 5, add-favorites-and-lists)
// ============================================================

export const ListEntityTypeSchema = z.enum(["artist", "release-group", "recording"]);
export type ListEntityType = z.infer<typeof ListEntityTypeSchema>;

export const ListTargetSchema = z.object({
  type: ListEntityTypeSchema,
  id: z.uuid(),
});
export type ListTarget = z.infer<typeof ListTargetSchema>;

// Tema y "sobre qué" de una lista (openspec: add-list-themes-phase1). Vocabulario cerrado en LIST_THEMES.
export const ListThemeSchema = z.enum(LIST_THEMES);
export type ListTheme = z.infer<typeof ListThemeSchema>;

export const ListSubjectSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("artist"), id: z.uuid(), name: z.string() }),
  z.object({
    type: z.literal("genre"),
    id: z.uuid(),
    slug: z.string(),
    name: z.string(),
    nameEs: z.string().nullable(),
  }),
]);
export type ListSubject = z.infer<typeof ListSubjectSchema>;

export const UserListSummarySchema = z.object({
  id: z.uuid(),
  entityType: ListEntityTypeSchema,
  title: z.string(),
  description: z.string().nullable(),
  audience: DiaryAudienceSchema,
  theme: ListThemeSchema.nullable(),
  subject: ListSubjectSchema.nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
  itemCount: z.number().int(),
  coverThumbs: z.array(z.string()),
  pinned: z.boolean(),
  saved: z.boolean().optional(),
  following: z.boolean().optional(),
});
export type UserListSummary = z.infer<typeof UserListSummarySchema>;

export const ListSortSchema = z.enum(["recent", "alpha"]);
export type ListSort = z.infer<typeof ListSortSchema>;

export const UserListItemSchema = z.object({
  id: z.uuid(),
  position: z.number().int(),
  target: FavoriteTargetInfoSchema,
});
export type UserListItem = z.infer<typeof UserListItemSchema>;

export const UserListDetailSchema = UserListSummarySchema.extend({
  items: z.array(UserListItemSchema),
});
export type UserListDetail = z.infer<typeof UserListDetailSchema>;

// Láminas Top N (openspec: add-top-n-lamina-phase1).
export const LaminaFormatSchema = z.enum(["top5", "top10", "grid9"]);
export const LaminaEntityTypeSchema = z.enum(["release-group", "recording"]);

export const LaminaItemSchema = z.object({
  id: z.uuid(),
  position: z.number().int(),
  target: z.object({ id: z.uuid(), title: z.string(), artistName: z.string().nullable(), coverThumbUrl: z.string().nullable() }),
  score: z.object({ stars: z.string(), detailedScore: z.number().int().nullable() }).nullable(),
});

export const LaminaDetailSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  format: LaminaFormatSchema,
  entityType: LaminaEntityTypeSchema,
  audience: DiaryAudienceSchema,
  updatedAt: z.string(),
  showScores: z.boolean(),
  items: z.array(LaminaItemSchema),
});
export type LaminaDetail = z.infer<typeof LaminaDetailSchema>;
export type LaminaItem = z.infer<typeof LaminaItemSchema>;

export const LaminaMutationResponseSchema = z.object({ lamina: LaminaDetailSchema });

export const CreateLaminaRequestSchema = z.object({
  title: z.string().trim().min(1).max(100),
  format: LaminaFormatSchema,
  entityType: LaminaEntityTypeSchema,
  audience: DiaryAudienceSchema.optional(),
  // Ítems que eligió desde una fuente (openspec: add-top-n-lamina-phase2): una Lámina así nace privada.
  targetIds: z.array(z.uuid()).min(1).max(10).optional(),
});

export const UpdateLaminaRequestSchema = z
  .object({
    title: z.string().trim().min(1).max(100).optional(),
    format: LaminaFormatSchema.optional(),
    audience: DiaryAudienceSchema.optional(),
    showScores: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0);
export type UpdateLaminaRequest = z.infer<typeof UpdateLaminaRequestSchema>;

export const AddLaminaItemRequestSchema = z.union([
  z.object({ targetId: z.uuid() }),
  z.object({ targetIds: z.array(z.uuid()).min(1).max(10) }),
]);
export const ReorderLaminaRequestSchema = z.object({ itemIds: z.array(z.uuid()).max(10) });

// Tier list (openspec: add-tier-list-lamina-phase1). Seis niveles de S a E y la bandeja, que solo recibe el dueño.
const TierLabelSchema = z.string().trim().min(1).max(12);
export const TierListDetailSchema = z.object({
  id: z.uuid(),
  kind: z.literal("tier"),
  title: z.string(),
  entityType: LaminaEntityTypeSchema,
  audience: DiaryAudienceSchema,
  updatedAt: z.string(),
  showScores: z.boolean(),
  labels: z.array(z.string()).length(6),
  tiers: z.array(z.array(LaminaItemSchema)).length(6),
  tray: z.array(LaminaItemSchema),
});
export type TierListDetail = z.infer<typeof TierListDetailSchema>;
export type TierListItem = LaminaItem;

export const TierListMutationResponseSchema = z.object({ tierList: TierListDetailSchema });

export const CreateTierListRequestSchema = z.object({
  kind: z.literal("tier"),
  title: z.string().trim().min(1).max(100),
  // Discos o canciones (add-tier-list-lamina-phase2). El servicio rechaza una fuente que no corresponde al tipo.
  entityType: LaminaEntityTypeSchema,
  source: z.discriminatedUnion("type", [
    z.object({ type: z.literal("discography"), artistId: z.uuid() }),
    z.object({ type: z.literal("album"), releaseGroupId: z.uuid() }),
    // Lo elegido en la vista previa de tus valoraciones o de una lista; la nota la lee el servidor.
    z.object({ type: z.literal("picked"), targetIds: z.array(z.uuid()).min(1).max(50) }),
    // "Arma la tuya" desde otra tier list (add-tier-list-lamina-phase3): el servidor la lee con las reglas de su página pública.
    z.object({ type: z.literal("lamina"), id: z.uuid(), copyLabels: z.boolean().default(false) }),
  ]),
});

export const UpdateTierListRequestSchema = z
  .object({
    title: z.string().trim().min(1).max(100).optional(),
    audience: DiaryAudienceSchema.optional(),
    showScores: z.boolean().optional(),
    tierLabels: z.array(TierLabelSchema).length(6).optional(),
  })
  .refine((value) => Object.keys(value).length > 0);
export type UpdateTierListRequest = z.infer<typeof UpdateTierListRequestSchema>;

export const ArrangeTierListRequestSchema = z.object({
  tiers: z.array(z.array(z.uuid()).max(50)).length(6),
  tray: z.array(z.uuid()).max(50),
});
export type ArrangeTierListRequest = z.infer<typeof ArrangeTierListRequestSchema>;

// Fuentes de una Lámina (openspec: add-top-n-lamina-phase2).
export const LaminaSourceSchema = z.enum(["ratings", "favorites", "list"]);
export type LaminaSource = z.infer<typeof LaminaSourceSchema>;

const LaminaYearParam = z.coerce.number().int().min(1000).max(2200);

// Preferencias del dueño en su discografía (openspec: add-discography-lamina-phase2).
export const DiscographyPreferenceRequestSchema = z.object({
  sections: z.array(z.enum(["live", "compilations"])).max(2),
  view: z.enum(["disc", "song"]),
});
export const DiscographyPreferenceResponseSchema = z.object({ preference: DiscographyPreferenceRequestSchema });

export const LaminaSourceQuerySchema = z.object({ source: LaminaSourceSchema, entityType: LaminaEntityTypeSchema });

export const LaminaCandidatesQuerySchema = LaminaSourceQuerySchema.extend({
  year: LaminaYearParam.optional(),
  decade: LaminaYearParam.optional(),
  listenYear: LaminaYearParam.optional(),
  genre: z.string().min(1).max(120).optional(),
  artist: z.uuid().optional(),
  list: z.uuid().optional(),
  // La tier list ve hasta 50 (add-tier-list-lamina-phase2); el Top N sigue con 30 por defecto.
  limit: z.coerce.number().int().min(1).max(50).optional(),
});

export const LaminaCandidateSchema = LaminaItemSchema.pick({ target: true, score: true });
export type LaminaCandidate = z.infer<typeof LaminaCandidateSchema>;
export const LaminaCandidatesResponseSchema = z.object({ candidates: z.array(LaminaCandidateSchema) });

export const LaminaSourceOptionsSchema = z.object({
  years: z.array(z.number().int()),
  decades: z.array(z.number().int()),
  listenYears: z.array(z.number().int()),
  genres: z.array(z.object({ slug: z.string(), name: z.string(), nameEs: z.string().nullable(), itemCount: z.number().int() })),
  artists: z.array(z.object({ id: z.uuid(), name: z.string(), itemCount: z.number().int() })),
  lists: z.array(z.object({ id: z.uuid(), title: z.string(), itemCount: z.number().int() })),
});
export type LaminaSourceOptions = z.infer<typeof LaminaSourceOptionsSchema>;

// Un "sobre" es un artista o un género, nunca los dos con valor.
const subjectFields = {
  subjectArtistId: z.uuid().nullable().optional(),
  subjectGenreId: z.uuid().nullable().optional(),
};
const singleSubject = (value: { subjectArtistId?: string | null; subjectGenreId?: string | null }) =>
  !(value.subjectArtistId && value.subjectGenreId);

export const CreateListRequestSchema = z
  .object({
    entityType: ListEntityTypeSchema,
    title: z.string().trim().min(1).max(100),
    description: z.string().trim().max(500).nullable().optional(),
    audience: DiaryAudienceSchema.optional(),
    // Obligatorio al crear (openspec: add-list-themes-phase1).
    theme: ListThemeSchema,
    ...subjectFields,
  })
  .refine(singleSubject, { message: "Una lista trata sobre un artista o un género, no ambos" });
export type CreateListRequest = z.infer<typeof CreateListRequestSchema>;

export const UpdateListRequestSchema = z
  .object({
    title: z.string().trim().min(1).max(100).optional(),
    description: z.string().trim().max(500).nullable().optional(),
    audience: DiaryAudienceSchema.optional(),
    // Se puede cambiar, nunca volver a null (openspec: add-list-themes-phase1).
    theme: ListThemeSchema.optional(),
    ...subjectFields,
  })
  .refine((changes) => Object.keys(changes).length > 0, {
    message: "Debe indicarse al menos un campo a modificar",
  })
  .refine(singleSubject, { message: "Una lista trata sobre un artista o un género, no ambos" });
export type UpdateListRequest = z.infer<typeof UpdateListRequestSchema>;

export const AddListItemRequestSchema = z.object({
  target: ListTargetSchema,
});
export type AddListItemRequest = z.infer<typeof AddListItemRequestSchema>;

export const ReorderListItemsRequestSchema = z.object({
  itemIds: z.array(z.uuid()).min(1),
});
export type ReorderListItemsRequest = z.infer<typeof ReorderListItemsRequestSchema>;

export const CreateEditorialDraftRequestSchema = z.object({
  entityType: ListEntityTypeSchema,
  title: z.string().trim().min(1).max(100),
  description: z.string().trim().max(500).nullable().optional(),
});
export type CreateEditorialDraftRequest = z.infer<typeof CreateEditorialDraftRequestSchema>;

export const UpdateEditorialDraftRequestSchema = z
  .object({
    title: z.string().trim().min(1).max(100).optional(),
    description: z.string().trim().max(500).nullable().optional(),
  })
  .refine((changes) => Object.keys(changes).length > 0, {
    message: "No hay campos para actualizar",
  });
export type UpdateEditorialDraftRequest = z.infer<typeof UpdateEditorialDraftRequestSchema>;

export const ListMutationResponseSchema = z.object({ list: UserListDetailSchema });
export type ListMutationResponse = z.infer<typeof ListMutationResponseSchema>;

export const ListsListResponseSchema = z.object({
  lists: z.array(UserListSummarySchema),
  page: z.number().int(),
  pageSize: z.number().int(),
  hasNext: z.boolean(),
});
export type ListsListResponse = z.infer<typeof ListsListResponseSchema>;

// Cuántas listas hay de cada tipo, contadas sin filtros (openspec: redesign-me-lists-toolbar, D1).
export const ListTypeCountsSchema = z.object({
  artist: z.number().int(),
  "release-group": z.number().int(),
  recording: z.number().int(),
});
export type ListTypeCounts = z.infer<typeof ListTypeCountsSchema>;

// Listas propias (`/me/lists`): la página, más las cifras por tipo para los segmentos y el total de la pestaña.
export const MyListsResponseSchema = ListsListResponseSchema.extend({
  counts: ListTypeCountsSchema,
  /** Listas propias sin tema, para el aviso de clasificación (openspec: add-list-themes-phase1). */
  unthemedCount: z.number().int(),
});
export type MyListsResponse = z.infer<typeof MyListsResponseSchema>;

// Listado de las listas visibles de un perfil: además de la página trae el
// total real bajo los mismos filtros (el estante del perfil muestra solo las
// primeras y necesita saber cuántas quedan).
export const UserListsResponseSchema = ListsListResponseSchema.extend({
  totalCount: z.number().int(),
});
export type UserListsResponse = z.infer<typeof UserListsResponseSchema>;

// --- Guardar / seguir listas ajenas (rework-lists-section) ---

const ListOwnerSchema = z.object({
  id: z.uuid(),
  username: z.string(),
  displayName: z.string().nullable(),
});

export const SaveListRequestSchema = z.object({
  listId: z.uuid(),
  following: z.boolean().optional(),
});
export type SaveListRequest = z.infer<typeof SaveListRequestSchema>;

export const SavedListSummarySchema = z.object({
  id: z.uuid(),
  entityType: ListEntityTypeSchema,
  title: z.string(),
  description: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
  itemCount: z.number().int(),
  coverThumbs: z.array(z.string()),
  owner: ListOwnerSchema,
  following: z.boolean(),
  // Tracking de progreso propio (openspec: add-camino), solo relevante para
  // listas de álbumes (`entityType = 'release-group'`) — ver capability
  // `list-saves`, Requirement "Trackear el progreso propio sobre una lista
  // ajena".
  tracking: z.boolean(),
  unavailable: z.boolean(),
  // Plantilla y período si la lista es una colección generada (openspec: localize-collection-titles): con ellos
  // el cliente muestra el título del idioma y enlaza a la ruta de colecciones.
  generated: z.object({ templateKey: z.string(), periodKey: z.string() }).nullable().optional(),
});
export type SavedListSummary = z.infer<typeof SavedListSummarySchema>;

export const SavedListMutationResponseSchema = z.object({ list: SavedListSummarySchema });
export type SavedListMutationResponse = z.infer<typeof SavedListMutationResponseSchema>;

export const SavedListsResponseSchema = z.object({
  lists: z.array(SavedListSummarySchema),
  page: z.number().int(),
  pageSize: z.number().int(),
  hasNext: z.boolean(),
  counts: ListTypeCountsSchema,
});
export type SavedListsResponse = z.infer<typeof SavedListsResponseSchema>;

export const DiscoverListSummarySchema = z.object({
  id: z.uuid(),
  entityType: ListEntityTypeSchema,
  title: z.string(),
  description: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
  itemCount: z.number().int(),
  coverThumbs: z.array(z.string()),
  owner: ListOwnerSchema,
  theme: ListThemeSchema.nullable(),
  subject: ListSubjectSchema.nullable(),
  isOfficial: z.boolean(),
  saved: z.boolean(),
  following: z.boolean(),
  /** El lector es el dueño de esta lista. Siempre `false` en /lists (que ya
   * excluye las listas propias del lector); relevante en "Mostrar en listas",
   * donde sí pueden aparecer, para ocultar la acción Guardar sobre ellas. */
  isOwn: z.boolean(),
  /** Conteo agregado de guardados. Presente en la sección "Populares" de /lists. */
  saveCount: z.number().int().optional(),
  // Plantilla y período si la lista es una colección generada (openspec: redesign-lists-page, D2): la tarjeta enlaza a la
  // ruta de colecciones y muestra el título del idioma, igual que una lista guardada.
  generated: z.object({ templateKey: z.string(), periodKey: z.string() }).nullable().optional(),
  /** Primeros nombres de la lista; solo en "Destacadas" (portada de una destacada única, redesign-lists-page D7). */
  previewNames: z.array(z.string()).optional(),
});
export type DiscoverListSummary = z.infer<typeof DiscoverListSummarySchema>;

export const DiscoverListsResponseSchema = z.object({
  lists: z.array(DiscoverListSummarySchema),
  page: z.number().int(),
  pageSize: z.number().int(),
  hasNext: z.boolean(),
});
export type DiscoverListsResponse = z.infer<typeof DiscoverListsResponseSchema>;

/** Sección "Destacadas" de /lists: rail acotado, sin paginación. */
export const FeaturedListsResponseSchema = z.object({
  lists: z.array(DiscoverListSummarySchema),
});
export type FeaturedListsResponse = z.infer<typeof FeaturedListsResponseSchema>;

// ============================================================
// Recorrido de artista (openspec: add-artist-journey)
// ============================================================

// Exactamente tres estados, derivados en el servidor — sin un cuarto estado
// "pendiente" (docs/00-product/product_philosophy.md §6.4.1).
export const ArtistJourneyStateSchema = z.enum(["in_progress", "complete", "archived"]);
export type ArtistJourneyState = z.infer<typeof ArtistJourneyStateSchema>;

export const ArtistJourneyAlbumSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  category: ReleaseGroupCategorySchema,
  firstReleaseYear: z.number().int().nullable(),
  coverThumbUrl: z.string().nullable(),
  selected: z.boolean(),
  listened: z.boolean(),
});
export type ArtistJourneyAlbum = z.infer<typeof ArtistJourneyAlbumSchema>;

export const ArtistJourneyDetailSchema = z.object({
  artistId: z.uuid(),
  state: ArtistJourneyStateSchema,
  activatedAt: z.string(),
  progress: z.object({
    selectedCount: z.number().int().nonnegative(),
    listenedCount: z.number().int().nonnegative(),
  }),
  albums: z.array(ArtistJourneyAlbumSchema),
});
export type ArtistJourneyDetail = z.infer<typeof ArtistJourneyDetailSchema>;

export const ArtistJourneyDetailResponseSchema = z.object({
  journey: ArtistJourneyDetailSchema.nullable(),
});
export type ArtistJourneyDetailResponse = z.infer<typeof ArtistJourneyDetailResponseSchema>;

// Artistas con recorrido propio, por lote (openspec: batch-artist-journey-status).
export const ArtistJourneyStatusResponseSchema = z.object({
  journeyArtistIds: z.array(z.uuid()),
});
export type ArtistJourneyStatusResponse = z.infer<typeof ArtistJourneyStatusResponseSchema>;

// El modal de gestión edita un borrador local (sin llamar al servidor por
// cada casillero) y "Guardar" envía de una vez el conjunto final completo de
// álbumes seleccionados (rediseño de modal — guardado en lote, 2026-09).
export const SetArtistJourneySelectionRequestSchema = z.object({
  releaseGroupIds: z.array(z.uuid()),
});
export type SetArtistJourneySelectionRequest = z.infer<typeof SetArtistJourneySelectionRequestSchema>;

// Siguiente disco sin escuchar de una selección y fecha de la última escucha (openspec: redesign-progress-views, D1).
// Nombra un disco, nunca cuántos faltan (§6.4.1).
export const NextUpAlbumSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  artistName: z.string().nullable(),
  year: z.number().int().nullable(),
});
export type NextUpAlbum = z.infer<typeof NextUpAlbumSchema>;

export const ArtistJourneySummarySchema = z.object({
  artistId: z.uuid(),
  artistName: z.string(),
  artistPhotoUrl: z.string().nullable(),
  state: ArtistJourneyStateSchema,
  // Progreso (selección vs. escuchados): se usa para una barra discreta sin
  // fracción numérica visible — nunca como texto "X de Y" fuera de la
  // página de gestión (§6.4.1, product_philosophy.md).
  progress: z.object({
    selectedCount: z.number().int().nonnegative(),
    listenedCount: z.number().int().nonnegative(),
  }),
  updatedAt: z.string(),
  nextUp: NextUpAlbumSchema.nullable(),
  lastListenedAt: z.string().nullable(),
});
export type ArtistJourneySummary = z.infer<typeof ArtistJourneySummarySchema>;

// ============================================================
// Camino (openspec: add-camino)
// ============================================================

// Mismos tres estados que artist-journey, derivados en el servidor — sin
// persistir un cuarto estado "pendiente".
export const CaminoStateSchema = z.enum(["in_progress", "complete", "archived"]);
export type CaminoState = z.infer<typeof CaminoStateSchema>;

export const CaminoAlbumSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  artistName: z.string().nullable(),
  firstReleaseYear: z.number().int().nullable(),
  coverThumbUrl: z.string().nullable(),
  listened: z.boolean(),
});
export type CaminoAlbum = z.infer<typeof CaminoAlbumSchema>;

export const CaminoDetailSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  description: z.string().nullable(),
  audience: DiaryAudienceSchema,
  state: CaminoStateSchema,
  createdAt: z.string(),
  updatedAt: z.string(),
  progress: z.object({
    selectedCount: z.number().int().nonnegative(),
    listenedCount: z.number().int().nonnegative(),
  }),
  albums: z.array(CaminoAlbumSchema),
});
export type CaminoDetail = z.infer<typeof CaminoDetailSchema>;

export const CaminoDetailResponseSchema = z.object({ camino: CaminoDetailSchema });
export type CaminoDetailResponse = z.infer<typeof CaminoDetailResponseSchema>;

export const CreateCaminoRequestSchema = z.object({
  title: z.string().trim().min(1).max(100),
  description: z.string().trim().max(500).nullable().optional(),
  audience: DiaryAudienceSchema.optional(),
});
export type CreateCaminoRequest = z.infer<typeof CreateCaminoRequestSchema>;

export const AddCaminoAlbumRequestSchema = z.object({ releaseGroupId: z.uuid() });
export type AddCaminoAlbumRequest = z.infer<typeof AddCaminoAlbumRequestSchema>;

export const CaminoSummarySchema = z.object({
  id: z.uuid(),
  title: z.string(),
  // Solo lo puebla el listado propio: el menú de la tarjeta ofrece Compartir si es público.
  audience: z.string().optional(),
  state: CaminoStateSchema,
  progress: z.object({
    selectedCount: z.number().int().nonnegative(),
    listenedCount: z.number().int().nonnegative(),
  }),
  coverThumbUrl: z.string().nullable(),
  updatedAt: z.string(),
  nextUp: NextUpAlbumSchema.nullable(),
  lastListenedAt: z.string().nullable(),
});
export type CaminoSummary = z.infer<typeof CaminoSummarySchema>;

// Listas ajenas sobre las que el usuario activó tracking de progreso
// (Requirement "Trackear el progreso propio sobre una lista ajena" de
// list-saves), para la superficie combinada `/me/caminos`.
export const TrackedListSummarySchema = z.object({
  id: z.uuid(),
  title: z.string(),
  coverThumbUrl: z.string().nullable(),
  kind: z.enum(["standard", "custom_journey"]),
  owner: ListOwnerSchema,
  state: CaminoStateSchema,
  progress: z.object({
    selectedCount: z.number().int().nonnegative(),
    listenedCount: z.number().int().nonnegative(),
  }),
  updatedAt: z.string(),
  generated: z.object({ templateKey: z.string(), periodKey: z.string() }).nullable().optional(),
  nextUp: NextUpAlbumSchema.nullable(),
  lastListenedAt: z.string().nullable(),
});
export type TrackedListSummary = z.infer<typeof TrackedListSummarySchema>;

// Listado combinado de /me/caminos (Requirement "Listado propio en
// /me/caminos"): Caminos dinámicos propios + listas ajenas trackeadas, cada
// grupo distinguible por el cliente sin ambigüedad.
export const MyCaminosResponseSchema = z.object({
  caminos: z.array(CaminoSummarySchema),
  trackedLists: z.array(TrackedListSummarySchema),
});
export type MyCaminosResponse = z.infer<typeof MyCaminosResponseSchema>;

export const SetListTrackingRequestSchema = z.object({ tracking: z.boolean() });
export type SetListTrackingRequest = z.infer<typeof SetListTrackingRequestSchema>;

// Descubrimiento público de Caminos populares (capability camino-discovery),
// ordenado por conteo de trackeo activo — no por guardado simple.
export const CaminoDiscoverySummarySchema = z.object({
  id: z.uuid(),
  title: z.string(),
  kind: z.enum(["standard", "custom_journey"]),
  owner: ListOwnerSchema,
  itemCount: z.number().int(),
  coverThumbs: z.array(z.string()),
  trackingCount: z.number().int().nonnegative(),
});
export type CaminoDiscoverySummary = z.infer<typeof CaminoDiscoverySummarySchema>;

// Estante "Caminos" del perfil (Nivel 2) y su página dedicada
// `/users/[username]/caminos`.
export const CaminoProfileSummarySchema = z.object({
  id: z.uuid(),
  title: z.string(),
  state: CaminoStateSchema,
  progress: z.object({
    selectedCount: z.number().int().nonnegative(),
    listenedCount: z.number().int().nonnegative(),
  }),
  itemCount: z.number().int(),
  coverThumbs: z.array(z.string()),
  tracking: z.boolean(),
  /** Audiencia del Camino: el perfil la marca solo para su dueño (redesign-owner-profile-phase2). */
  audience: DiaryAudienceSchema,
});
export type CaminoProfileSummary = z.infer<typeof CaminoProfileSummarySchema>;

export const VisibleCaminosResponseSchema = z.object({
  caminos: z.array(CaminoProfileSummarySchema),
  page: z.number().int(),
  pageSize: z.number().int(),
  totalCount: z.number().int(),
});
export type VisibleCaminosResponse = z.infer<typeof VisibleCaminosResponseSchema>;

export const CaminoDiscoveryResponseSchema = z.object({
  caminos: z.array(CaminoDiscoverySummarySchema),
  page: z.number().int(),
  pageSize: z.number().int(),
  hasNext: z.boolean(),
});
export type CaminoDiscoveryResponse = z.infer<typeof CaminoDiscoveryResponseSchema>;

// Formato físico de colección y wishlist. Fuente de valores:
// src/services/collection/vocabulary.ts (mantener a mano). Declarado antes del
// feed porque sus entradas de colección y wishlist lo usan.
export const CollectionFormatSchema = z.enum(["vinyl", "cd", "cassette", "other"]);
export type CollectionFormatValue = z.infer<typeof CollectionFormatSchema>;

// ============================================================
// Feed (Fase 5, add-favorites-and-lists)
// ============================================================

// Tipos filtrables del feed (`?kind=`), compartidos por el servicio
// (`listFeed`), la ruta y el selector de `/me/feed`. "follow" y
// "follow-artist" no son filtrables (no tienen título de objetivo).
export const FEED_KINDS = [
  "listen",
  "favorite",
  "list",
  "rating",
  "comment",
  "review",
  "collection",
  "wanted",
  "camino",
] as const;
export type FeedKind = (typeof FEED_KINDS)[number];

// Tipos filtrables de la actividad de la comunidad ("Recientes" de `/activity`, `GET /api/activity/recent?kind=`):
// solo los que esa fuente compone (redesign-activity-page, D4).
export const COMMUNITY_ACTIVITY_KINDS = ["rating", "comment", "review"] as const;
export type CommunityActivityKind = (typeof COMMUNITY_ACTIVITY_KINDS)[number];

export const FeedFavoriteSchema = z.object({
  kind: z.literal("favorite"),
  id: z.uuid(),
  targetType: SocialTargetTypeSchema,
  audience: DiaryAudienceSchema,
  createdAt: z.string(),
  target: FavoriteTargetInfoSchema,
  author: AuthorSummarySchema,
});
export type FeedFavorite = z.infer<typeof FeedFavoriteSchema>;

export const FeedListEventSchema = z.object({
  kind: z.literal("list"),
  id: z.uuid(),
  event: z.enum(["created", "updated"]),
  audience: DiaryAudienceSchema,
  createdAt: z.string(),
  list: z.object({
    id: z.uuid(),
    title: z.string(),
    entityType: ListEntityTypeSchema,
    // Una Lámina va en la misma fuente que una lista, con su verbo y su destino.
    lamina: z.boolean().optional(),
  }),
  author: AuthorSummarySchema,
});
export type FeedListEvent = z.infer<typeof FeedListEventSchema>;

export const FeedTargetInfoSchema = z.object({
  type: SocialTargetTypeSchema,
  id: z.uuid(),
  title: z.string(),
  // Nombre del artista principal para objetivos de álbum o canción; null para
  // artista. Ver ListenTargetInfoSchema.artistName.
  artistName: z.string().nullable().optional(),
  // Ver ListenTargetInfoSchema.artistId.
  artistId: z.uuid().nullable().optional(),
  // Ver ListenTargetInfoSchema.albumId — solo lo puebla `rating` (feed.ts);
  // `comment`/`review` (que también usan este schema) no lo computan.
  albumId: z.uuid().nullable().optional(),
  albumTitle: z.string().nullable().optional(),
  coverThumbUrl: z.string().nullable(),
});
export type FeedTargetInfo = z.infer<typeof FeedTargetInfoSchema>;

export const FeedRatingSchema = z.object({
  kind: z.literal("rating"),
  id: z.uuid(),
  stars: z.string(),
  detailedScore: z.number().int().nullable(),
  createdAt: z.string(),
  target: FeedTargetInfoSchema,
  author: AuthorSummarySchema,
});
export type FeedRating = z.infer<typeof FeedRatingSchema>;

export const FeedCommentSchema = z.object({
  kind: z.literal("comment"),
  id: z.uuid(),
  body: z.string(),
  // Tema del comentario de artista (add-artist-comment-topics); null/ausente en álbum y canción.
  topic: CommentTopicSchema.nullish(),
  createdAt: z.string(),
  target: FeedTargetInfoSchema,
  author: AuthorSummarySchema,
});
export type FeedComment = z.infer<typeof FeedCommentSchema>;

// Reseña de álbum como entrada de feed (cambio rework-feed-tiers). Acto
// expresivo tier 1; `title` opcional como metadato secundario.
export const FeedReviewSchema = z.object({
  kind: z.literal("review"),
  id: z.uuid(),
  title: z.string().nullable(),
  body: z.string(),
  createdAt: z.string(),
  target: FeedTargetInfoSchema,
  author: AuthorSummarySchema,
});
export type FeedReview = z.infer<typeof FeedReviewSchema>;

// Tier 4 activado en la línea de tiempo principal (openspec:
// add-feed-kind-differentiation): sin objetivo de catálogo, el "objetivo" es
// la persona seguida.
export const FeedFollowSchema = z.object({
  kind: z.literal("follow"),
  id: z.uuid(),
  createdAt: z.string(),
  followedUser: AuthorSummarySchema,
  author: AuthorSummarySchema,
});
export type FeedFollow = z.infer<typeof FeedFollowSchema>;

// Tier 4, misma activación que FeedFollowSchema (openspec:
// add-artist-follow-feed-entry): sin objetivo de catálogo, el "objetivo" es
// el artista seguido. A diferencia de seguir a un usuario, no hay regla de
// visibilidad de perfil — un artista no tiene perfil privado.
export const FeedFollowArtistSchema = z.object({
  kind: z.literal("follow-artist"),
  id: z.uuid(),
  createdAt: z.string(),
  artist: z.object({ id: z.uuid(), name: z.string() }),
  author: AuthorSummarySchema,
});
export type FeedFollowArtist = z.infer<typeof FeedFollowArtistSchema>;

// Alta en la colección física (openspec: expand-feed-coverage): el objetivo es
// siempre un álbum. Sin `note` (es nota de inventario, no prosa del feed).
export const FeedCollectionSchema = z.object({
  kind: z.literal("collection"),
  id: z.uuid(),
  format: CollectionFormatSchema,
  audience: DiaryAudienceSchema,
  createdAt: z.string(),
  target: FeedTargetInfoSchema,
  author: AuthorSummarySchema,
});
export type FeedCollection = z.infer<typeof FeedCollectionSchema>;

// Alta en la wishlist, "En tu búsqueda" (openspec: expand-feed-coverage).
// `format: null` = "cualquier formato".
export const FeedWantedSchema = z.object({
  kind: z.literal("wanted"),
  id: z.uuid(),
  format: CollectionFormatSchema.nullable(),
  audience: DiaryAudienceSchema,
  createdAt: z.string(),
  target: FeedTargetInfoSchema,
  author: AuthorSummarySchema,
});
export type FeedWanted = z.infer<typeof FeedWantedSchema>;

// Camino creado o completado (openspec: expand-feed-coverage). `id` es el del
// Camino en ambos eventos; el completado se deriva en lectura.
export const FeedCaminoSchema = z.object({
  kind: z.literal("camino"),
  id: z.uuid(),
  event: z.enum(["created", "completed"]),
  audience: DiaryAudienceSchema,
  createdAt: z.string(),
  camino: z.object({ id: z.uuid(), title: z.string(), albumCount: z.number().int() }),
  author: AuthorSummarySchema,
});
export type FeedCamino = z.infer<typeof FeedCaminoSchema>;

export const FeedEntrySchema = z.discriminatedUnion("kind", [
  FeedListenEntrySchema,
  FeedFavoriteSchema,
  FeedListEventSchema,
  FeedRatingSchema,
  FeedCommentSchema,
  FeedReviewSchema,
  FeedFollowSchema,
  FeedFollowArtistSchema,
  FeedCollectionSchema,
  FeedWantedSchema,
  FeedCaminoSchema,
]);
export type FeedEntry = z.infer<typeof FeedEntrySchema>;

// Paginación por cursor (openspec: fix-db-high-priority): `nextCursor` opaco, `null` en la última página.
export const FeedResponseSchema = z.object({
  entries: z.array(FeedEntrySchema),
  pageSize: z.number().int(),
  nextCursor: z.string().nullable(),
  hasNext: z.boolean(),
});
export type FeedResponse = z.infer<typeof FeedResponseSchema>;

// "Tu rastro reciente" de Inicio: mismo contrato de paginación que el feed,
// pero sin favorite ni list (listMyRecentActivity no incluye esas fuentes).
export const RecentActivityEntrySchema = z.discriminatedUnion("kind", [
  FeedListenEntrySchema,
  FeedRatingSchema,
  FeedCommentSchema,
  FeedReviewSchema,
  FeedFollowSchema,
  FeedFollowArtistSchema,
  FeedCollectionSchema,
  FeedWantedSchema,
  FeedCaminoSchema,
]);
export type RecentActivityEntry = z.infer<typeof RecentActivityEntrySchema>;

export const RecentActivityResponseSchema = z.object({
  entries: z.array(RecentActivityEntrySchema),
  pageSize: z.number().int(),
  nextCursor: z.string().nullable(),
  hasNext: z.boolean(),
});
export type RecentActivityResponse = z.infer<typeof RecentActivityResponseSchema>;

// ============================================================
// Colección física (Fase 5, add-physical-collection)
// ============================================================

export const EditionAttributeSchema = z.enum([
  "limited-edition",
  "numbered",
  "first-press",
  "reissue",
  "remaster",
  "anniversary-edition",
  "deluxe-edition",
  "colored-vinyl",
  "picture-disc",
  "180g",
  "gatefold",
  "box-set",
  "regional-edition",
  "bonus-tracks",
  "extra-disc",
  "signed",
  "promo",
]);
export type EditionAttributeValue = z.infer<typeof EditionAttributeSchema>;

export const COLLECTION_NOTE_MAX = 140;

export const CollectionAlbumSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  coverThumbUrl: z.string().nullable(),
  artistId: z.uuid().nullable(),
  artistName: z.string().nullable(),
  /** Año de la primera publicación del álbum (aditivo en redesign-collection-views). */
  year: z.number().int().nullable().optional(),
});
export type CollectionAlbum = z.infer<typeof CollectionAlbumSchema>;

export const CollectionEntrySchema = z.object({
  id: z.uuid(),
  format: CollectionFormatSchema,
  attributes: z.array(EditionAttributeSchema),
  note: z.string().nullable(),
  audience: DiaryAudienceSchema,
  createdAt: z.string(),
  updatedAt: z.string(),
  album: CollectionAlbumSchema,
});
export type CollectionEntry = z.infer<typeof CollectionEntrySchema>;

export const CreateCollectionEntryRequestSchema = z.object({
  releaseGroupId: z.uuid(),
  format: CollectionFormatSchema,
  attributes: z.array(EditionAttributeSchema).max(EditionAttributeSchema.options.length).optional(),
  note: z.string().trim().max(COLLECTION_NOTE_MAX).nullable().optional(),
  audience: DiaryAudienceSchema.optional(),
});
export type CreateCollectionEntryRequest = z.infer<typeof CreateCollectionEntryRequestSchema>;

export const UpdateCollectionEntryRequestSchema = z
  .object({
    format: CollectionFormatSchema.optional(),
    attributes: z
      .array(EditionAttributeSchema)
      .max(EditionAttributeSchema.options.length)
      .optional(),
    note: z.string().trim().max(COLLECTION_NOTE_MAX).nullable().optional(),
    audience: DiaryAudienceSchema.optional(),
  })
  .refine((changes) => Object.keys(changes).length > 0, {
    message: "Debe indicarse al menos un campo a modificar",
  });
export type UpdateCollectionEntryRequest = z.infer<typeof UpdateCollectionEntryRequestSchema>;

export const CollectionEntryResponseSchema = z.object({ entry: CollectionEntrySchema });
export type CollectionEntryResponse = z.infer<typeof CollectionEntryResponseSchema>;

// Orden y agrupación del listado de colección, aplicados en el servidor sobre el
// conjunto completo (mismo patrón que /me/favorites y /me/lists). `group` solo
// afecta al ORDER BY: el cliente secciona la lista plana que llega.
export const COLLECTION_SORTS = ["recent", "alpha", "artist", "format"] as const;
export const CollectionSortSchema = z.enum(COLLECTION_SORTS);
export type CollectionSort = z.infer<typeof CollectionSortSchema>;

export const COLLECTION_GROUPINGS = ["none", "artist", "format", "date"] as const;
export const CollectionGroupingSchema = z.enum(COLLECTION_GROUPINGS);
export type CollectionGrouping = z.infer<typeof CollectionGroupingSchema>;

// Conteo de entradas propias por formato, para el encabezado-retrato. Se calcula
// sobre el conjunto tras aplicar `q` y `attribute`, pero ignorando el filtro de
// formato, de modo que el encabezado muestre siempre la distribución completa.
export const CollectionCountsSchema = z.object({
  vinyl: z.number().int().nonnegative(),
  cd: z.number().int().nonnegative(),
  cassette: z.number().int().nonnegative(),
  other: z.number().int().nonnegative(),
});
export type CollectionCounts = z.infer<typeof CollectionCountsSchema>;

export const CollectionListResponseSchema = z.object({
  entries: z.array(CollectionEntrySchema),
  page: z.number().int(),
  pageSize: z.number().int(),
  hasNext: z.boolean(),
  counts: CollectionCountsSchema,
  /** Copias del usuario sin ningún filtro. Solo la lectura propia lo trae (cifra de la pestaña Tengo). */
  total: z.number().int().nonnegative().optional(),
});
export type CollectionListResponse = z.infer<typeof CollectionListResponseSchema>;

// Cambio de audiencia en lote: `{ ids }` (1..50) + audiencia destino, sobre el
// endpoint PATCH /api/me/collection (nivel colección). El tope acota la request
// y el rollback optimista del cliente.
export const CollectionBulkAudienceRequestSchema = z.object({
  ids: z.array(z.uuid()).min(1).max(50),
  audience: DiaryAudienceSchema,
});
export type CollectionBulkAudienceRequest = z.infer<typeof CollectionBulkAudienceRequestSchema>;

// Respuesta del cambio en lote: los ids de las entradas propias efectivamente
// actualizadas (las ajenas o inexistentes del conjunto se ignoran).
export const CollectionAudienceBulkResponseSchema = z.object({
  updatedIds: z.array(z.uuid()),
});
export type CollectionAudienceBulkResponse = z.infer<typeof CollectionAudienceBulkResponseSchema>;

export const CollectionEntriesResponseSchema = z.object({
  entries: z.array(CollectionEntrySchema),
});
export type CollectionEntriesResponse = z.infer<typeof CollectionEntriesResponseSchema>;

// ============================================================
// Wishlist de colección (Fase 5, add-collection-wishlist)
// ============================================================

// A diferencia de CollectionEntry, format es opcional ("cualquier formato").
// La audiencia (migración 0061, expand-feed-coverage) solo decide si la
// entrada aparece en el feed de seguidos: no hay vista pública por username.
export const WantedEntrySchema = z.object({
  id: z.uuid(),
  format: CollectionFormatSchema.nullable(),
  attributes: z.array(EditionAttributeSchema),
  note: z.string().nullable(),
  audience: DiaryAudienceSchema,
  createdAt: z.string(),
  updatedAt: z.string(),
  /** Copias del mismo álbum en la colección ("Ya tienes"); solo el listado propio lo trae. */
  owned: z.array(z.object({ format: CollectionFormatSchema, attributes: z.array(EditionAttributeSchema) })).optional(),
  album: CollectionAlbumSchema,
});
export type WantedEntry = z.infer<typeof WantedEntrySchema>;

const WantedVariantSchema = z.object({
  format: CollectionFormatSchema.nullable().optional(),
  attributes: z.array(EditionAttributeSchema).max(EditionAttributeSchema.options.length).optional(),
  note: z.string().trim().max(COLLECTION_NOTE_MAX).nullable().optional(),
});

// Alta en lote: 1 a 10 variantes deseadas para un mismo álbum, en una sola
// transacción (todo o nada si alguna variante es inválida). `audience` es
// única para todo el lote; sin ella, el servidor resuelve la audiencia por
// defecto del usuario (spec default-audience).
export const AddWantedEntriesRequestSchema = z.object({
  releaseGroupId: z.uuid(),
  entries: z.array(WantedVariantSchema).min(1).max(10),
  audience: DiaryAudienceSchema.optional(),
});
export type AddWantedEntriesRequest = z.infer<typeof AddWantedEntriesRequestSchema>;

export const WantedEntriesResponseSchema = z.object({
  entries: z.array(WantedEntrySchema),
});
export type WantedEntriesResponse = z.infer<typeof WantedEntriesResponseSchema>;

// Edición: al menos un campo. `format: null` vuelve la entrada a "cualquier
// formato" (a diferencia de la colección, donde format nunca es null).
export const UpdateWantedEntryRequestSchema = z
  .object({
    format: CollectionFormatSchema.nullable().optional(),
    attributes: z
      .array(EditionAttributeSchema)
      .max(EditionAttributeSchema.options.length)
      .optional(),
    note: z.string().trim().max(COLLECTION_NOTE_MAX).nullable().optional(),
    audience: DiaryAudienceSchema.optional(),
  })
  .refine((changes) => Object.keys(changes).length > 0, {
    message: "Debe indicarse al menos un campo a modificar",
  });
export type UpdateWantedEntryRequest = z.infer<typeof UpdateWantedEntryRequestSchema>;

export const WantedEntryResponseSchema = z.object({ entry: WantedEntrySchema });
export type WantedEntryResponse = z.infer<typeof WantedEntryResponseSchema>;

export const WANTED_SORTS = ["recent", "alpha"] as const;
export const WantedSortSchema = z.enum(WANTED_SORTS);
export type WantedSort = z.infer<typeof WantedSortSchema>;

export const WantedListResponseSchema = z.object({
  entries: z.array(WantedEntrySchema),
  page: z.number().int(),
  pageSize: z.number().int(),
  hasNext: z.boolean(),
  /** Entradas de deseo del usuario sin ningún filtro (cifra de la pestaña Busco). */
  total: z.number().int().nonnegative(),
});
export type WantedListResponse = z.infer<typeof WantedListResponseSchema>;

// --- Cuenta y seguridad (change rework-account-settings, Fase 1) ---

// Sesión propia listada en Ajustes. Sin token ni hash; `deviceLabel` nulo se
// muestra como "Dispositivo desconocido".
export const SessionSummarySchema = z.object({
  id: z.uuid(),
  deviceLabel: z.string().nullable(),
  createdAt: z.string(),
  lastSeenAt: z.string().nullable(),
  current: z.boolean(),
});
export type SessionSummaryDto = z.infer<typeof SessionSummarySchema>;

export const SessionsResponseSchema = z.object({ sessions: z.array(SessionSummarySchema) });
export type SessionsResponse = z.infer<typeof SessionsResponseSchema>;

export const SessionIdParamSchema = z.uuid();

// Cambio de usuario (spec account-username). El formato lo valida el servicio
// con las mismas reglas del registro; el esquema solo acota el tamaño.
export const ChangeUsernameRequestSchema = z.object({ username: z.string().trim().min(1).max(64) });
export type ChangeUsernameRequest = z.infer<typeof ChangeUsernameRequestSchema>;

export const ChangeUsernameResponseSchema = z.object({
  username: z.string(),
  // Cuándo se puede volver a cambiar (ISO).
  nextChangeAt: z.string(),
});
export type ChangeUsernameResponse = z.infer<typeof ChangeUsernameResponseSchema>;

export const UsernameAvailabilityResponseSchema = z.object({
  valid: z.boolean(),
  available: z.boolean(),
  reason: z.enum(["too_short", "too_long", "invalid_chars", "current", "taken"]).nullable(),
});
export type UsernameAvailabilityResponse = z.infer<typeof UsernameAvailabilityResponseSchema>;

// Cambio de email (spec account-credentials): la contraseña es obligatoria en
// cuentas con contraseña (el servidor decide); en cuentas de Google no se envía.
export const RequestEmailChangeRequestSchema = z.object({
  newEmail: z.email().max(320),
  password: z.string().min(1).max(PASSWORD_MAX).optional(),
  locale: z.string().trim().max(10).optional(),
});
export type RequestEmailChangeRequest = z.infer<typeof RequestEmailChangeRequestSchema>;

export const PendingEmailChangeResponseSchema = z.object({
  pending: z.object({ newEmail: z.string(), expiresAt: z.string() }).nullable(),
});
export type PendingEmailChangeResponse = z.infer<typeof PendingEmailChangeResponseSchema>;

export const ConfirmEmailChangeRequestSchema = z.object({
  token: z.string().trim().min(1).max(512),
  locale: z.string().trim().max(10).optional(),
});
export type ConfirmEmailChangeRequest = z.infer<typeof ConfirmEmailChangeRequestSchema>;

// Contraseña (spec account-credentials). Mismas reglas de longitud del registro.
export const ChangePasswordRequestSchema = z.object({
  currentPassword: z.string().min(1).max(PASSWORD_MAX),
  newPassword: z.string().min(PASSWORD_MIN).max(PASSWORD_MAX),
  revokeOtherSessions: z.boolean().default(false),
  locale: z.string().trim().max(10).optional(),
});
export type ChangePasswordRequest = z.input<typeof ChangePasswordRequestSchema>;

export const CreatePasswordRequestSchema = z.object({
  newPassword: z.string().min(PASSWORD_MIN).max(PASSWORD_MAX),
  locale: z.string().trim().max(10).optional(),
});
export type CreatePasswordRequest = z.infer<typeof CreatePasswordRequestSchema>;

// Preferencias de la cuenta (spec account-preferences): hoy solo el idioma.
export const UpdatePreferencesRequestSchema = z.object({ locale: z.enum(routing.locales) });
export type UpdatePreferencesRequest = z.infer<typeof UpdatePreferencesRequestSchema>;

export const PreferencesResponseSchema = z.object({ locale: z.enum(routing.locales) });
export type PreferencesResponse = z.infer<typeof PreferencesResponseSchema>;

// --- Identidad musical (change rework-account-settings, Fase 2) ---

// Lista cerrada, con tope y sin repetidos (spec profile-music-identity).
const closedList = <T extends readonly [string, ...string[]]>(values: T, max: number) =>
  z
    .array(z.enum(values))
    .max(max, `Máximo ${max}`)
    .refine((items) => new Set(items).size === items.length, "Sin repetidos");

export const SelfRoleSchema = z.enum(SELF_ROLES);
// Un género es un slug de la taxonomía: aquí solo su formato; que exista como estilo visible lo
// verifica el servicio contra la base (openspec: show-genres, design D5).
export const GenreSchema = z.string().max(120).regex(GENRE_SLUG_PATTERN);
export const ListeningFormatSchema = z.enum(LISTENING_FORMATS);
export const PromptKeySchema = z.enum(PROMPT_KEYS);

// PUT /api/me/profile/music-identity: cualquier subconjunto de los tres campos; lo
// que se envía reemplaza al valor anterior (`[]` lo vacía).
export const UpdateMusicIdentityRequestSchema = z
  .object({
    selfRoles: closedList(SELF_ROLES, MUSIC_IDENTITY_LIMITS.selfRoles).optional(),
    genres: z
      .array(GenreSchema)
      .max(MUSIC_IDENTITY_LIMITS.genres, `Máximo ${MUSIC_IDENTITY_LIMITS.genres}`)
      .refine((items) => new Set(items).size === items.length, "Sin repetidos")
      .optional(),
    listeningFormats: closedList(LISTENING_FORMATS, MUSIC_IDENTITY_LIMITS.listeningFormats).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, { message: "No hay nada para actualizar" });
export type UpdateMusicIdentityRequest = z.infer<typeof UpdateMusicIdentityRequestSchema>;

export const MusicIdentityResponseSchema = z.object({
  selfRoles: z.array(SelfRoleSchema),
  genres: z.array(GenreSchema),
  listeningFormats: z.array(ListeningFormatSchema),
});
export type MusicIdentityResponse = z.infer<typeof MusicIdentityResponseSchema>;

// PUT/DELETE /api/me/profile/genres/{slug}: la lista de géneros resultante (openspec: redesign-genre-page).
export const IdentityGenresResponseSchema = z.object({ genres: z.array(GenreSchema) });
export type IdentityGenresResponse = z.infer<typeof IdentityGenresResponseSchema>;

// Respuesta de una pregunta del perfil: una línea, sin saltos, de 1 a 100 caracteres.
export const ProfilePromptInputSchema = z.object({
  promptKey: PromptKeySchema,
  answer: z
    .string()
    .trim()
    .min(1, "La respuesta no puede estar vacía")
    .max(MUSIC_IDENTITY_LIMITS.promptAnswer, `Máximo ${MUSIC_IDENTITY_LIMITS.promptAnswer} caracteres`)
    .refine(isSingleLine, "La respuesta es de una sola línea"),
});
export type ProfilePromptInput = z.infer<typeof ProfilePromptInputSchema>;

// PUT /api/me/profile/prompts reemplaza el conjunto completo, en el orden del array.
export const ReplacePromptsRequestSchema = z.object({
  prompts: z
    .array(ProfilePromptInputSchema)
    .max(MUSIC_IDENTITY_LIMITS.prompts, `Máximo ${MUSIC_IDENTITY_LIMITS.prompts} preguntas`)
    .refine((items) => new Set(items.map((item) => item.promptKey)).size === items.length, "Una pregunta no puede responderse dos veces"),
});
export type ReplacePromptsRequest = z.infer<typeof ReplacePromptsRequestSchema>;

export const ProfilePromptSchema = z.object({
  promptKey: PromptKeySchema,
  answer: z.string(),
  position: z.number().int(),
});
export const PromptsResponseSchema = z.object({ prompts: z.array(ProfilePromptSchema) });
export type PromptsResponse = z.infer<typeof PromptsResponseSchema>;

// --- Ciclo de vida de la cuenta (change rework-account-settings, Fase 3) ---

// Desactivar: la contraseña es el factor en cuentas con contraseña; en cuentas de
// Google no se envía (sesión reciente o `REAUTH_REQUIRED`).
export const DeactivateAccountRequestSchema = z.object({
  password: z.string().min(1).max(PASSWORD_MAX).optional(),
});
export type DeactivateAccountRequest = z.infer<typeof DeactivateAccountRequestSchema>;

// Eliminar: el usuario como confirmación, más el factor de identidad.
export const DeleteAccountRequestSchema = z.object({
  username: z.string().trim().min(1).max(64),
  password: z.string().min(1).max(PASSWORD_MAX).optional(),
});
export type DeleteAccountRequest = z.infer<typeof DeleteAccountRequestSchema>;

// --- Biblioteca "Mis valoraciones" (change add-my-ratings-library) ---

export const MY_RATING_SORTS = ["best", "worst", "recent", "title"] as const;
export const MyRatingSortSchema = z.enum(MY_RATING_SORTS);
export type MyRatingSort = z.infer<typeof MyRatingSortSchema>;

export const MY_RATING_TARGET_TYPES = ["release-group", "recording"] as const;
export const MyRatingTargetTypeSchema = z.enum(MY_RATING_TARGET_TYPES);
export type MyRatingTargetType = z.infer<typeof MyRatingTargetTypeSchema>;

// Agrupación de la biblioteca (change add-ratings-view-modes): "type" parte la lista en
// secciones Álbumes → Canciones; "artist" reúne las valoraciones de álbumes y canciones bajo su
// artista principal acreditado (los artistas en sí no se valoran); "none" la deja como una sola
// lista.
export const MY_RATING_GROUPS = ["type", "artist", "none"] as const;
export const MyRatingGroupSchema = z.enum(MY_RATING_GROUPS);
export type MyRatingGroup = z.infer<typeof MyRatingGroupSchema>;

export const MY_RATING_SEARCH_MAX_LENGTH = 100;

export const MyRatingsFiltersSchema = z.object({
  sort: MyRatingSortSchema.optional(),
  stars: z.number().min(0.5).max(5).multipleOf(0.5).optional(),
  type: MyRatingTargetTypeSchema.optional(),
  year: z.number().int().optional(),
  decade: z.number().int().refine((value) => value % 10 === 0).optional(),
  q: z.string().trim().max(MY_RATING_SEARCH_MAX_LENGTH).optional(),
  group: MyRatingGroupSchema.optional(),
  // Solo valoraciones sin puntaje 1–100 (openspec: redesign-ratings-score-phase2): lo usa la bandeja «Por afinar».
  untuned: z.boolean().optional(),
});
export type MyRatingsFilters = z.infer<typeof MyRatingsFiltersSchema>;

export const MyRatingTargetInfoSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  coverThumbUrl: z.string().nullable(),
  artistName: z.string().nullable(),
  artistId: z.uuid().nullable(),
  year: z.number().int().nullable(),
});

export const MyRatingEntrySchema = z.object({
  id: z.uuid(),
  targetType: MyRatingTargetTypeSchema,
  stars: z.number(),
  detailedScore: z.number().int().nullable(),
  updatedAt: z.string(),
  target: MyRatingTargetInfoSchema,
});
export type MyRatingEntry = z.infer<typeof MyRatingEntrySchema>;

export const MyRatingsCountsSchema = z.object({
  "release-group": z.number().int(),
  recording: z.number().int(),
});
export type MyRatingsCounts = z.infer<typeof MyRatingsCountsSchema>;

// Valores posibles de estrellas, de menor a mayor (½…5 en pasos de ½): los diez cubos del histograma.
export const MY_RATING_STAR_VALUES = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5] as const;

// Cantidad de valoraciones con un valor de estrellas (½…5).
export const MyRatingsStarsBucketSchema = z.object({
  value: z.number(),
  count: z.number().int(),
});
export type MyRatingsStarsBucket = z.infer<typeof MyRatingsStarsBucketSchema>;

// `stars` (diez cubos de ½★, de menor a mayor) se calcula sin el filtro de estrellas y `types` sin el de
// tipo: así cada faceta sigue ofreciendo las alternativas de su propio filtro (openspec:
// redesign-ratings-header-toolbar).
// Cantidad de valoraciones con un mismo puntaje 1–100.
export const MyRatingsScoreBucketSchema = z.object({
  value: z.number().int(),
  count: z.number().int(),
});
export type MyRatingsScoreBucket = z.infer<typeof MyRatingsScoreBucketSchema>;

// Faceta de «Tu escala» (openspec: redesign-ratings-score-phase2): con todos los filtros vigentes, los puntajes usados
// (solo con cantidad > 0, de menor a mayor), la cantidad por cada uno de los siete niveles de `score-levels` (una
// valoración sin puntaje cuenta en el nivel de su banda de estrellas) y cuántas no tienen puntaje.
export const MyRatingsScaleFacetSchema = z.object({
  scores: z.array(MyRatingsScoreBucketSchema),
  levels: z.object({
    veryHigh: z.number().int(),
    high: z.number().int(),
    upperMid: z.number().int(),
    mid: z.number().int(),
    lowerMid: z.number().int(),
    low: z.number().int(),
    veryLow: z.number().int(),
  }),
  untuned: z.number().int(),
});
export type MyRatingsScaleFacet = z.infer<typeof MyRatingsScaleFacetSchema>;

export const MyRatingsFacetsSchema = z.object({
  years: z.array(z.number().int()),
  stars: z.array(MyRatingsStarsBucketSchema),
  types: MyRatingsCountsSchema,
  scale: MyRatingsScaleFacetSchema,
});
export type MyRatingsFacets = z.infer<typeof MyRatingsFacetsSchema>;

export const MyRatingsListResponseSchema = z.object({
  items: z.array(MyRatingEntrySchema),
  page: z.number().int(),
  pageSize: z.number().int(),
  hasNext: z.boolean(),
  total: z.number().int(),
  counts: MyRatingsCountsSchema,
  facets: MyRatingsFacetsSchema,
});
export type MyRatingsListResponse = z.infer<typeof MyRatingsListResponseSchema>;


// GET /api/genres/search (openspec: show-genres): géneros de estilo que coinciden con el texto.
export const GenreSearchResponseSchema = z.object({
  genres: z.array(z.object({ id: z.uuid(), slug: z.string(), name: z.string(), nameEs: z.string().nullable() })),
});
export type GenreSearchResponse = z.infer<typeof GenreSearchResponseSchema>;

// GET /api/catalog/release-group/{id}/genre-votes y PUT/DELETE /api/me/release-groups/{id}/genre-votes/{slug}
// (openspec: add-genre-votes). `up`/`down` solo con suficientes votantes; `mine` solo con sesión.
export const GenreVoteValueSchema = z.union([z.literal(1), z.literal(-1)]);
export const GenreVoteRequestSchema = z.object({ value: GenreVoteValueSchema });
export type GenreVoteRequest = z.infer<typeof GenreVoteRequestSchema>;

export const AlbumGenreVotesResponseSchema = z.object({
  genres: z.array(
    z.object({
      slug: z.string(),
      name: z.string(),
      nameEs: z.string().nullable(),
      inherited: z.boolean(),
      score: z.number().int(),
      rank: z.enum(["primary", "secondary", "other"]),
      up: z.number().int().nullable(),
      down: z.number().int().nullable(),
      mine: GenreVoteValueSchema.nullable(),
    }),
  ),
  showCounts: z.boolean(),
  canVote: z.boolean(),
  reason: z.enum(["signed_out", "deactivated", "suspended", "no_interaction"]).nullable(),
});
export type AlbumGenreVotesResponse = z.infer<typeof AlbumGenreVotesResponseSchema>;

// --- Bandeja de notificaciones (openspec: add-notifications-core) ---
//
// Espejo de `NOTIFICATION_KINDS` / `OPTIONAL_NOTIFICATION_KINDS` de
// `src/db/schema.ts` sin importar el módulo de base de datos: este archivo lo
// usan componentes de cliente.

export const NotificationKindSchema = z.enum([
  "comment_reply",
  "thread_reply",
  "new_follower",
  "follow_request",
  "follow_accepted",
  "moderation",
  "comment_like_milestone",
  "list_save_milestone",
  "artist_release",
  "artist_release_announced",
  "artist_single",
  "artist_award_nomination",
  "artist_award_win",
  "year_in_discs",
  "catalog_report",
]);
export type NotificationKindValue = z.infer<typeof NotificationKindSchema>;

export const OptionalNotificationKindSchema = z.enum([
  "comment_reply",
  "thread_reply",
  "new_follower",
  "follow_accepted",
  "comment_like_milestone",
  "list_save_milestone",
  "artist_release",
  "artist_release_announced",
  "artist_single",
  "artist_award",
  "year_in_discs",
]);
export type OptionalNotificationKindValue = z.infer<typeof OptionalNotificationKindSchema>;

/** Pestañas de la bandeja. Sin `tab`, el listado y `seen` actúan sobre "Para ti". */
export const NotificationTabSchema = z.enum(["for_you", "releases"]);
export type NotificationTabValue = z.infer<typeof NotificationTabSchema>;

/** Persona que aparece en una entrada (la bandeja muestra como mucho dos). */
export const NotificationActorSchema = z.object({
  id: z.uuid(),
  username: z.string(),
  displayName: z.string().nullable(),
  avatarUrl: z.string().nullable(),
});

/** Destino de una entrada: el objeto enlazado y lo necesario para redactarla. */
export const NotificationTargetSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("artist"),
    artistId: z.uuid(),
    artistName: z.string(),
    rootId: z.uuid(),
  }),
  z.object({ type: z.literal("profile"), username: z.string() }),
  // Cierre de un reporte de datos propio (openspec: add-catalog-data-reports).
  z.object({
    type: z.literal("catalog_report"),
    status: z.enum(["resolved", "rejected", "duplicate"]),
    code: z.enum([...CATALOG_REPORT_RESOLVED_CODES, ...CATALOG_REPORT_REJECTED_CODES]).nullable(),
    note: z.string().nullable(),
    reportKind: z.enum(CATALOG_REPORT_KINDS),
    proposedName: z.string().nullable(),
    entity: z
      .object({
        type: z.enum(["artist", "release_group", "recording"]),
        id: z.uuid(),
        name: z.string(),
        artistName: z.string().nullable(),
      })
      .nullable(),
  }),
  z.object({
    type: z.literal("moderation"),
    action: z.enum(["hide", "restore", "suspend_social", "revoke_social"]),
    contentType: z.enum(["comment", "review", "list", "social_suspension"]),
    reason: z.string(),
  }),
  z.object({
    type: z.literal("comment"),
    subject: z.enum(["artist", "album", "song"]),
    subjectId: z.uuid(),
    subjectName: z.string(),
    subjectArtistName: z.string().nullable(),
    rootId: z.uuid().nullable(),
    milestone: z.number().int().positive(),
  }),
  z.object({
    type: z.literal("list"),
    listId: z.uuid(),
    title: z.string(),
    isCamino: z.boolean(),
    milestone: z.number().int().positive(),
  }),
  z.object({
    type: z.literal("release"),
    releaseGroupId: z.uuid(),
    title: z.string(),
    artistName: z.string(),
    category: z.enum(["album", "ep", "single"]),
    releaseDate: z.string().nullable(),
    coverUrl: z.string().nullable(),
  }),
  z.object({
    type: z.literal("award"),
    ceremonyId: z.uuid(),
    awardSlug: z.string(),
    /** Slug del premio: la interfaz lo localiza con `awards.names.<slug>`. */
    awardName: z.string(),
    year: z.number().int(),
    isHallOfFame: z.boolean(),
    artistName: z.string(),
    artistCount: z.number().int(),
    count: z.number().int(),
  }),
  z.object({
    // Invitación a "Tu año en discos" (add-year-in-discs-phase3): enlaza al año propio.
    type: z.literal("year"),
    year: z.number().int(),
    username: z.string(),
  }),
]);

export const NotificationGroupSchema = z.object({
  /** Clave estable de la entrada; es lo que acepta `POST /read`. */
  id: z.string(),
  kind: NotificationKindSchema,
  lastAt: z.string(),
  unread: z.boolean(),
  eventCount: z.number().int(),
  actorCount: z.number().int(),
  actors: z.array(NotificationActorSchema),
  target: NotificationTargetSchema.nullable(),
});
export type NotificationGroupValue = z.infer<typeof NotificationGroupSchema>;

export const NotificationsResponseSchema = z.object({
  groups: z.array(NotificationGroupSchema),
  nextCursor: z.string().nullable(),
});
export type NotificationsResponse = z.infer<typeof NotificationsResponseSchema>;

export const NotificationCountResponseSchema = z.object({
  count: z.number().int(),
  /** Punto de "Novedades": sin cifra (D7). */
  newReleases: z.boolean(),
});
export type NotificationCountResponse = z.infer<typeof NotificationCountResponseSchema>;

/** Por claves de entrada o todas; nunca hay un "todas las de otra persona". */
export const MarkNotificationsReadRequestSchema = z.union([
  z.object({ all: z.literal(true) }),
  z.object({ groupKeys: z.array(z.string().trim().min(1).max(200)).min(1).max(100) }),
]);
export type MarkNotificationsReadRequest = z.infer<typeof MarkNotificationsReadRequestSchema>;

/** Las trece claves siempre presentes: la pantalla de ajustes las pinta todas. */
export const NotificationPreferencesSchema = z.object({
  comment_reply: z.boolean(),
  thread_reply: z.boolean(),
  new_follower: z.boolean(),
  follow_request: z.boolean(),
  follow_accepted: z.boolean(),
  moderation: z.boolean(),
  comment_like_milestone: z.boolean(),
  list_save_milestone: z.boolean(),
  artist_release: z.boolean(),
  artist_release_announced: z.boolean(),
  artist_single: z.boolean(),
  // Una sola clave para las dos clases de premio (D6).
  artist_award: z.boolean(),
  year_in_discs: z.boolean(),
  // Fija: responde a un reporte propio (add-catalog-data-reports).
  catalog_report: z.boolean(),
});
export type NotificationPreferencesValue = z.infer<typeof NotificationPreferencesSchema>;

/**
 * Cambio parcial. Un tipo fijo se acepta aquí y lo rechaza el servicio con
 * `VALIDATION_ERROR` (spec: intentar desactivar moderación → 400), así el
 * mensaje de error es el mismo para la API y para cualquier otro cliente.
 */
export const UpdateNotificationPreferencesRequestSchema = z
  .object({
    // `.strict()`: un tipo inventado es un error del cliente, no algo que se
    // ignore en silencio.
    preferences: NotificationPreferencesSchema.partial().strict().optional(),
    /** Opt-in del resumen semanal por email (D2). */
    emailDigest: z.boolean().optional(),
  })
  // Un `PUT` sin ningún campo no cambia nada: es un error del cliente.
  .refine((value) => value.preferences !== undefined || value.emailDigest !== undefined, {
    message: "Indica al menos una preferencia",
  });
export type UpdateNotificationPreferencesRequest = z.infer<
  typeof UpdateNotificationPreferencesRequestSchema
>;

export const NotificationPreferencesResponseSchema = z.object({
  preferences: NotificationPreferencesSchema,
  emailDigest: z.boolean(),
  /** Sin email verificado no se puede activar el resumen. */
  emailVerified: z.boolean(),
});
export type NotificationPreferencesResponse = z.infer<
  typeof NotificationPreferencesResponseSchema
>;

/** Respuesta de la baja en un clic del resumen (D5). */
export const UnsubscribeResponseSchema = z.object({ unsubscribed: z.literal(true) });
export type UnsubscribeResponse = z.infer<typeof UnsubscribeResponseSchema>;

// ---------------------------------------------------------------------------
// Mis conciertos (openspec: add-my-concerts, ADR 0056). Cada registro es un recuerdo de la persona: el artista y la
// fecha (al menos el año) son obligatorios; lo demás es opcional. Las mismas reglas de formato y largo viven como
// CHECK en `concert_entry` (migración 0091); "no futura" solo acá y en el servicio, porque depende del día.
// ---------------------------------------------------------------------------

export const CONCERT_TEXT_MAX = 100;
export const CONCERT_NOTE_MAX = 140;
export const CONCERT_URL_MAX = 500;
/** Primer año aceptado para un concierto. */
export const CONCERT_MIN_YEAR = 1900;
/** Formato de fecha parcial: `YYYY`, `YYYY-MM` o `YYYY-MM-DD` (mismo patrón que el CHECK de la base). */
export const CONCERT_DATE_PATTERN = /^\d{4}(-(0[1-9]|1[0-2])(-(0[1-9]|[12]\d|3[01]))?)?$/;
/** URL de un setlist (no de la página de un artista) en setlist.fm, como el CHECK de la base. */
export const SETLISTFM_SETLIST_URL_PATTERN = /^https:\/\/(www\.)?setlist\.fm\/setlist\/\S+$/;

/** Hoy en la zona horaria más adelantada (UTC+14): nadie queda con su "hoy" rechazado por la diferencia horaria. */
function latestTodayIso(now: Date): string {
  return new Date(now.getTime() + 14 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/**
 * Valida una fecha parcial de concierto: formato, que exista (no 2019-02-30) y que no sea futura ni anterior a 1900.
 * Una fecha parcial es futura solo si todo su período lo es (`2026` vale durante todo 2026).
 */
export function isValidConcertDate(value: string, now: Date = new Date()): boolean {
  if (!CONCERT_DATE_PATTERN.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number) as [number, number | undefined, number | undefined];
  if (year < CONCERT_MIN_YEAR) return false;
  if (month !== undefined && day !== undefined) {
    const date = new Date(Date.UTC(year, month - 1, day));
    if (date.getUTCMonth() !== month - 1) return false;
  }
  return value <= latestTodayIso(now).slice(0, value.length);
}

/** Texto opcional: recortado; vacío equivale a no indicarlo (`null`). */
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullable()
    .optional()
    .transform((value) => (value === undefined ? undefined : value === null || value === "" ? null : value));

export const ConcertDateSchema = z.string().trim().refine((value) => isValidConcertDate(value), {
  message: "La fecha no es válida",
});

export const ConcertCountrySchema = z
  .string()
  .trim()
  .nullable()
  .optional()
  .transform((value) => (value === undefined ? undefined : value ? value.toUpperCase() : null))
  .refine((value) => value === undefined || value === null || /^[A-Z]{2}$/.test(value), {
    message: "El país no es válido",
  });

export const SetlistFmUrlSchema = z
  .string()
  .trim()
  .max(CONCERT_URL_MAX)
  .nullable()
  .optional()
  .transform((value) => (value === undefined ? undefined : value ? value : null))
  .refine((value) => value === undefined || value === null || SETLISTFM_SETLIST_URL_PATTERN.test(value), {
    message: "El enlace no es de un setlist de setlist.fm",
  });

const concertFields = {
  eventDate: ConcertDateSchema,
  country: ConcertCountrySchema,
  city: optionalText(CONCERT_TEXT_MAX),
  venue: optionalText(CONCERT_TEXT_MAX),
  tour: optionalText(CONCERT_TEXT_MAX),
  setlistfmUrl: SetlistFmUrlSchema,
  note: optionalText(CONCERT_NOTE_MAX),
  audience: DiaryAudienceSchema.optional(),
};

export const CreateConcertRequestSchema = z.object({ artistId: z.uuid(), ...concertFields });
export type CreateConcertRequest = z.input<typeof CreateConcertRequestSchema>;

export const UpdateConcertRequestSchema = z
  .object({ artistId: z.uuid().optional(), ...concertFields, eventDate: ConcertDateSchema.optional() })
  .refine((changes) => Object.values(changes).some((value) => value !== undefined), {
    message: "Debe indicarse al menos un campo a modificar",
  });
export type UpdateConcertRequest = z.input<typeof UpdateConcertRequestSchema>;

/** Cifra con umbral (personas que estuvieron en un concierto compartido): la exacta o "menos de N". */
const ConcertThresholdedCountSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("exact"), value: z.number() }),
  z.object({ kind: z.literal("fewer"), threshold: z.number() }),
]);

export const ConcertEntrySchema = z.object({
  id: z.uuid(),
  /** `photoUrl`: miniatura de la foto de Commons del artista, si tiene (openspec: redesign-my-concerts). */
  artist: z.object({ id: z.uuid(), name: z.string(), photoUrl: z.string().nullable().optional() }),
  eventDate: z.string(),
  country: z.string().nullable(),
  city: z.string().nullable(),
  venue: z.string().nullable(),
  tour: z.string().nullable(),
  setlistfmUrl: z.string().nullable(),
  note: z.string().nullable(),
  audience: DiaryAudienceSchema,
  /** Concierto compartido al que está enlazado (openspec: add-shared-concerts-phase1); `null` si no lo está. */
  concertId: z.uuid().nullable(),
  /** Tipo del concierto compartido enlazado y cuántas personas estuvieron, con umbral (openspec: redesign-my-concerts). */
  concertKind: z.enum(["concert", "festival"]).nullable().optional(),
  concertAttendees: ConcertThresholdedCountSchema.nullable().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type ConcertEntryDto = z.infer<typeof ConcertEntrySchema>;

export const ConcertTotalsSchema = z.object({ concerts: z.number(), artists: z.number(), cities: z.number(), countries: z.number() });
export type ConcertTotals = z.infer<typeof ConcertTotalsSchema>;

export const ConcertListResponseSchema = z.object({
  entries: z.array(ConcertEntrySchema),
  totals: ConcertTotalsSchema,
  truncated: z.boolean(),
});
export type ConcertListResponse = z.infer<typeof ConcertListResponseSchema>;

export const ConcertEntryResponseSchema = z.object({ entry: ConcertEntrySchema });
export type ConcertEntryResponse = z.infer<typeof ConcertEntryResponseSchema>;

/** Respuesta de "Estuve ahí" (openspec: add-shared-concerts-phase1). */
export const ConcertAttendanceResponseSchema = z.object({ entryId: z.uuid() });
export type ConcertAttendanceResponse = z.infer<typeof ConcertAttendanceResponseSchema>;

// Conciertos de la comunidad (openspec: add-shared-concerts-phase2, capability `community-concerts`, ADR 0058).

/** Artistas del cartel además del principal. */
export const COMMUNITY_CONCERT_EXTRA_PERFORMERS_MAX = 10;
/** Nombre de un concierto compartido (como los de MusicBrainz). */
export const SHARED_CONCERT_NAME_MAX = 300;
/** Motivos cerrados de un reporte de concierto (mismo `CHECK` que `content_report.reason_code`). */
export const CONCERT_REPORT_REASONS = ["did_not_happen", "duplicate", "wrong_data"] as const;
export type ConcertReportReason = (typeof CONCERT_REPORT_REASONS)[number];
export const CONCERT_REPORT_DETAILS_MAX = 500;

/** Fecha exacta (`YYYY-MM-DD`), existente, desde 1900 y no futura: un concierto compartido se reconoce por su día. */
export const ExactConcertDateSchema = z
  .string()
  .trim()
  .refine((value) => value.length === 10 && isValidConcertDate(value), { message: "La fecha no es válida" });

const requiredText = (max: number) => z.string().trim().min(1).max(max);

export const CreateSharedConcertRequestSchema = z.object({
  artistId: z.uuid(),
  /** Más artistas del catálogo en el cartel, como principales o teloneros. */
  performers: z
    .array(z.object({ artistId: z.uuid(), role: z.enum(["main", "support"]) }))
    .max(COMMUNITY_CONCERT_EXTRA_PERFORMERS_MAX)
    .default([]),
  eventDate: ExactConcertDateSchema,
  venue: requiredText(CONCERT_TEXT_MAX),
  city: requiredText(CONCERT_TEXT_MAX),
  country: z
    .string()
    .trim()
    .transform((value) => value.toUpperCase())
    .refine((value) => /^[A-Z]{2}$/.test(value), { message: "El país no es válido" }),
  name: optionalText(SHARED_CONCERT_NAME_MAX),
  setlistfmUrl: SetlistFmUrlSchema,
  /** "Compartir este concierto": el recuerdo propio que queda enlazado en vez de crear otro. */
  fromEntryId: z.uuid().optional(),
});
export type CreateSharedConcertRequest = z.input<typeof CreateSharedConcertRequestSchema>;

export const SharedConcertCreatedResponseSchema = z.object({
  concert: z.object({
    id: z.uuid(),
    name: z.string(),
    status: z.enum(["confirmed", "pending"]),
  }),
  entryId: z.uuid(),
});
export type SharedConcertCreatedResponse = z.infer<typeof SharedConcertCreatedResponseSchema>;

export const ConcertCandidatesQuerySchema = z.object({
  artistId: z.uuid(),
  date: ExactConcertDateSchema,
  city: z.string().trim().max(CONCERT_TEXT_MAX).optional(),
});

export const ConcertCandidateSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  eventDate: z.string(),
  venue: z.string().nullable(),
  city: z.string().nullable(),
  country: z.string().nullable(),
  status: z.enum(["confirmed", "pending"]),
  sameCity: z.boolean(),
  attending: z.boolean(),
});
export type ConcertCandidate = z.infer<typeof ConcertCandidateSchema>;
export const ConcertCandidatesResponseSchema = z.object({ candidates: z.array(ConcertCandidateSchema) });
export type ConcertCandidatesResponse = z.infer<typeof ConcertCandidatesResponseSchema>;

export const ReportConcertRequestSchema = z.object({
  reason: z.enum(CONCERT_REPORT_REASONS),
  details: optionalText(CONCERT_REPORT_DETAILS_MAX),
});
export type ReportConcertRequest = z.input<typeof ReportConcertRequestSchema>;

export const MergeConcertRequestSchema = z.object({
  targetId: z.uuid(),
  reason: z.string().trim().min(1).max(1000),
});
export type MergeConcertRequest = z.infer<typeof MergeConcertRequestSchema>;

// Sugerencias de enlace (openspec: add-shared-concerts-phase3, ADR 0059).

/** Enlazar un recuerdo a un concierto o descartarlo como sugerencia. */
export const ConcertLinkRequestSchema = z.object({ concertId: z.uuid() });
export type ConcertLinkRequest = z.infer<typeof ConcertLinkRequestSchema>;

// ----- Reportes de datos del catálogo y curación (openspec: add-catalog-data-reports, ADR 0064) -----
// Las listas (tipos, estados, campos por ficha) viven en el esquema de la base y coinciden con sus CHECK.

/**
 * Enlace de fuente: solo http y https. El servidor lo guarda y nunca lo visita; quien cura lo abre desde la cola.
 * Se guarda normalizado (URL.href), por eso el largo se mide después.
 */
export const CatalogSourceUrlSchema = z
  .string()
  .trim()
  .min(1)
  .transform((value, ctx) => {
    let url: URL | null = null;
    try {
      url = new URL(value);
    } catch {
      url = null;
    }
    if (!url || (url.protocol !== "http:" && url.protocol !== "https:") || url.href.length > CATALOG_REPORT_URL_MAX) {
      ctx.addIssue({ code: "custom", message: "El enlace no es válido" });
      return z.NEVER;
    }
    return url.href;
  });

const optionalSourceUrl = z
  .union([z.literal(""), z.null(), CatalogSourceUrlSchema])
  .optional()
  .transform((value) => (value ? value : null));

export const CatalogReportTargetTypeSchema = z.enum(["artist", "release_group", "recording"]);

const catalogReportTarget = z.object({ type: CatalogReportTargetTypeSchema, id: z.uuid() });

const catalogFieldReport = {
  target: catalogReportTarget,
  field: z.string(),
  details: requiredText(CATALOG_REPORT_DETAILS_MAX),
  sourceUrl: optionalSourceUrl,
};

/** El enlace pegado: se interpreta en el servidor (`parseCommonsFileUrl`) y nunca se visita. */
const photoLink = z.string().trim().min(1).max(PHOTO_SUGGESTION_LINK_MAX);

export const CreateCatalogReportRequestSchema = z
  .discriminatedUnion("kind", [
    z.object({ kind: z.literal("wrong_data"), ...catalogFieldReport }),
    z.object({ kind: z.literal("missing_info"), ...catalogFieldReport }),
    z.object({
      kind: z.literal("duplicate_or_misattributed"),
      target: catalogReportTarget,
      details: requiredText(CATALOG_REPORT_DETAILS_MAX),
      sourceUrl: optionalSourceUrl,
    }),
    z.object({
      kind: z.literal("missing_release"),
      artistId: z.uuid(),
      title: requiredText(CATALOG_REPORT_NAME_MAX),
      releaseType: z.enum(CATALOG_REPORT_RELEASE_TYPES),
      year: z.number().int().min(CATALOG_REPORT_YEAR_MIN).max(CATALOG_REPORT_YEAR_MAX).nullable().optional(),
      sourceUrl: CatalogSourceUrlSchema,
      details: optionalText(CATALOG_REPORT_DETAILS_MAX),
    }),
    z.object({
      kind: z.literal("missing_artist"),
      name: requiredText(CATALOG_REPORT_NAME_MAX),
      sourceUrl: CatalogSourceUrlSchema,
      details: optionalText(CATALOG_REPORT_DETAILS_MAX),
    }),
    z.object({
      kind: z.literal("photo_suggestion"),
      artistId: z.uuid(),
      fileUrl: photoLink,
      /** Quien sugiere confirma que la foto muestra a ese artista. */
      confirmed: z.literal(true),
      details: optionalText(CATALOG_REPORT_DETAILS_MAX),
    }),
  ])
  .superRefine((value, ctx) => {
    if (value.kind !== "wrong_data" && value.kind !== "missing_info") return;
    const fields: readonly string[] = CATALOG_REPORT_FIELDS[value.target.type];
    if (!fields.includes(value.field)) {
      ctx.addIssue({ code: "custom", path: ["field"], message: "El campo no es válido para esa ficha" });
    }
  });
export type CreateCatalogReportRequest = z.input<typeof CreateCatalogReportRequestSchema>;
export type CreateCatalogReportInput = z.output<typeof CreateCatalogReportRequestSchema>;

export const CreateCatalogReportResponseSchema = z.object({
  /** false: ya había un reporte abierto igual de la misma persona. */
  created: z.boolean(),
});
export type CreateCatalogReportResponse = z.infer<typeof CreateCatalogReportResponseSchema>;

const httpsUrl = z.url({ protocol: /^https$/ });

/** Una foto de Commons ya verificada, con lo que exige su crédito (openspec: add-artist-photo-suggestions). */
export const CommonsPhotoSchema = z.object({
  /** Nombre del archivo en Commons, sin el prefijo "File:". */
  file: z.string().min(1),
  /** Miniatura de a lo sumo 500 px. */
  url: httpsUrl,
  author: z.string().nullable(),
  license: z.string().min(1),
  licenseUrl: z.string().nullable(),
  /** Página del archivo en Commons. */
  sourceUrl: httpsUrl,
});
export type CommonsPhoto = z.infer<typeof CommonsPhotoSchema>;

export const PhotoPreviewRequestSchema = z.object({ artistId: z.uuid(), fileUrl: photoLink });
export type PhotoPreviewRequest = z.input<typeof PhotoPreviewRequestSchema>;
export const PhotoPreviewResponseSchema = z.object({ photo: CommonsPhotoSchema });
export type PhotoPreviewResponse = z.infer<typeof PhotoPreviewResponseSchema>;

export const CatalogReportKindSchema = z.enum(CATALOG_REPORT_KINDS);
export const CatalogReportStatusSchema = z.enum(CATALOG_REPORT_STATUSES);

export const CurationReportQuerySchema = z.object({
  status: CatalogReportStatusSchema.default("pending"),
  kind: CatalogReportKindSchema.optional(),
  page: z.coerce.number().int().min(1).max(1000).default(1),
});

const catalogRef = z.object({ id: z.uuid(), name: z.string() });

export const CurationReportSchema = z.object({
  id: z.uuid(),
  kind: CatalogReportKindSchema,
  status: CatalogReportStatusSchema,
  field: z.string().nullable(),
  details: z.string().nullable(),
  sourceUrl: z.string().nullable(),
  proposedName: z.string().nullable(),
  proposedReleaseType: z.enum(CATALOG_REPORT_RELEASE_TYPES).nullable(),
  proposedYear: z.number().int().nullable(),
  resolutionCode: z.string().nullable(),
  curatorNote: z.string().nullable(),
  duplicateOfId: z.uuid().nullable(),
  createdAt: z.string(),
  resolvedAt: z.string().nullable(),
  reporter: z.object({ username: z.string() }),
  /** La ficha reportada; nula en un artista que falta. */
  target: catalogRef.extend({ type: CatalogReportTargetTypeSchema }).nullable(),
  /** Artista principal del disco o la canción, para distinguir homónimos. */
  targetArtist: catalogRef.nullable(),
  /** En un reporte de canción, los discos donde aparece (para actualizar uno). */
  releaseGroups: z.array(catalogRef),
  /** En un "Falta un disco", los discos cargados a mano de ese artista (para cerrar con uno). */
  manualReleases: z.array(catalogRef),
  /** Otros reportes abiertos sobre la misma ficha. */
  otherOpen: z.number().int().min(0),
  /** En una sugerencia de foto, lo leído en Commons al enviarla. */
  proposedPhoto: CommonsPhotoSchema.nullable(),
  /** En una sugerencia de foto, la foto que el artista muestra hoy. */
  currentPhoto: CommonsPhotoSchema.omit({ file: true }).nullable(),
});
export type CurationReport = z.infer<typeof CurationReportSchema>;

export const CurationReportsResponseSchema = z.object({
  reports: z.array(CurationReportSchema),
  status: CatalogReportStatusSchema,
  kind: CatalogReportKindSchema.nullable(),
  page: z.number().int().min(1),
  pageSize: z.number().int().min(1),
  total: z.number().int().min(0),
  /** Pendientes en total, sin filtros. */
  pendingTotal: z.number().int().min(0),
});
export type CurationReportsResponse = z.infer<typeof CurationReportsResponseSchema>;

const curatorNote = optionalText(CATALOG_REPORT_NOTE_MAX);

export const UpdateCurationReportRequestSchema = z.discriminatedUnion("status", [
  z.object({ status: z.literal("pending"), note: curatorNote }),
  z.object({ status: z.literal("on_hold"), note: curatorNote }),
  z.object({
    status: z.literal("resolved"),
    // Sin `photo_applied`: se alcanza solo publicando la foto.
    code: z.enum(CATALOG_REPORT_CLOSABLE_RESOLVED_CODES),
    note: curatorNote,
    /** Obligatorio con `added_manually`: el disco manual del artista del reporte. */
    resultReleaseGroupId: z.uuid().optional(),
  }),
  z.object({
    status: z.literal("rejected"),
    code: z.enum(CATALOG_REPORT_REJECTED_CODES),
    note: requiredText(CATALOG_REPORT_NOTE_MAX),
  }),
  z.object({ status: z.literal("duplicate"), duplicateOfId: z.uuid(), note: curatorNote }),
]);
export type UpdateCurationReportRequest = z.input<typeof UpdateCurationReportRequestSchema>;
export type UpdateCurationReportInput = z.output<typeof UpdateCurationReportRequestSchema>;

export const CurationOkResponseSchema = z.object({ ok: z.literal(true) });

export const RefreshCatalogRequestSchema = z.object({
  target: z.enum(["artist", "release_group"]),
  id: z.uuid(),
  reportId: z.uuid().optional(),
});
export type RefreshCatalogRequest = z.input<typeof RefreshCatalogRequestSchema>;

const refreshStep = z.enum(["updated", "failed", "skipped"]);

export const RefreshCatalogResponseSchema = z.discriminatedUnion("target", [
  z.object({
    target: z.literal("artist"),
    profile: refreshStep,
    discography: refreshStep,
    wikimedia: refreshStep,
    /** Discos nuevos, ocultados y recuperados en la discografía. */
    added: z.number().int().min(0),
    unlisted: z.number().int().min(0),
    relisted: z.number().int().min(0),
  }),
  z.object({
    target: z.literal("release_group"),
    titleChanged: z.boolean(),
    editions: z.number().int().min(0),
    /** Ediciones guardadas cuya lista de canciones y créditos se reemplazaron. */
    tracklists: z.number().int().min(0),
    tracksAdded: z.number().int().min(0),
    tracksRemoved: z.number().int().min(0),
  }),
]);
export type RefreshCatalogResponse = z.infer<typeof RefreshCatalogResponseSchema>;

// ----- Discos cargados a mano (openspec: add-manual-releases, ADR 0066) -----

const manualTrack = z.object({
  title: requiredText(MANUAL_TRACK_TITLE_MAX),
  durationSec: z.number().int().min(1).max(MANUAL_TRACK_SECONDS_MAX).nullable(),
});

const manualReleaseFields = {
  title: requiredText(MANUAL_RELEASE_TITLE_MAX),
  releaseType: z.enum(CATALOG_REPORT_RELEASE_TYPES),
  /** Un año ('2021') o un día ('2021-05-04'); vacío o nulo si no se sabe. */
  date: z
    .string()
    .trim()
    .nullable()
    .optional()
    .transform((value) => value || null)
    .refine((value) => value === null || isValidReleaseDate(value), { message: "La fecha no es válida" }),
  sourceUrl: CatalogSourceUrlSchema,
  tracks: z.array(manualTrack).min(1).max(MANUAL_TRACKS_MAX),
};

export const CreateManualReleaseRequestSchema = z.object({
  artistId: z.uuid(),
  ...manualReleaseFields,
  /** El "Falta un disco" desde el que se carga: queda en el registro. */
  reportId: z.uuid().optional(),
  /** El artista ya tiene un disco parecido y se confirma que es otro. */
  confirmDuplicate: z.boolean().default(false),
});
export type CreateManualReleaseRequest = z.input<typeof CreateManualReleaseRequestSchema>;
export type CreateManualReleaseInput = z.output<typeof CreateManualReleaseRequestSchema>;

export const UpdateManualReleaseRequestSchema = z.object(manualReleaseFields);
export type UpdateManualReleaseRequest = z.input<typeof UpdateManualReleaseRequestSchema>;
export type UpdateManualReleaseInput = z.output<typeof UpdateManualReleaseRequestSchema>;

export const CreateManualReleaseResponseSchema = z.discriminatedUnion("created", [
  z.object({ created: z.literal(true), id: z.uuid() }),
  z.object({ created: z.literal(false), duplicate: z.object({ id: z.uuid(), title: z.string() }) }),
]);
export type CreateManualReleaseResponse = z.infer<typeof CreateManualReleaseResponseSchema>;

export const ManualReleaseVisibilityRequestSchema = z.object({ hidden: z.boolean() });

export const LinkPreviewRequestSchema = z.object({ source: requiredText(CATALOG_REPORT_URL_MAX) });

export const LinkPreviewResponseSchema = z.object({
  mbid: z.uuid(),
  title: z.string(),
  artistCredit: z.string(),
  year: z.number().int().nullable(),
  /** Las canciones de la fuente, en orden. */
  tracks: z.array(z.object({ discNumber: z.number().int(), position: z.number().int(), title: z.string() })),
  /** Cada canción del disco manual con su pareja (índice en `tracks`) y si conserva o no su ficha. */
  manual: z.array(
    z.object({ title: z.string(), pair: z.number().int().nullable(), conflict: z.boolean() }),
  ),
  /** Otra ficha con ese identificador, que desaparecerá al vincular. */
  duplicate: z.object({ id: z.uuid(), title: z.string() }).nullable(),
  /** La otra ficha tiene contenido de personas: no se puede vincular. */
  blocked: z.boolean(),
});
export type LinkPreviewResponse = z.infer<typeof LinkPreviewResponseSchema>;

export const LinkManualReleaseRequestSchema = z.object({ mbid: z.uuid() });
export const LinkManualReleaseResponseSchema = z.object({ ok: z.literal(true), refreshed: z.boolean() });
export type LinkManualReleaseResponse = z.infer<typeof LinkManualReleaseResponseSchema>;

export const DismissLinkRequestSchema = z.object({ candidateId: z.uuid() });
