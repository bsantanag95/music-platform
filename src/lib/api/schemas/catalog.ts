// Esquemas zod del contrato de la API, partidos por dominio para que cada página cargue solo los suyos
// (docs/06-operations/frontend-performance.md). Espejo runtime de docs/04-api/contracts.md y docs/04-api/errors.md.
// Ningún componente debe confiar en los tipos *Row de db/schema.ts para datos que cruzaron la red — ver
// docs/02-architecture/frontend-plan/03-best-practices.md.

import { z } from "zod";
import { RELEASE_GROUP_CATEGORIES } from "../rules/catalog";
import { ARTIST_PHOTO_ORIGINS } from "@/lib/catalog-reports";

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

export const ReleaseGroupCategorySchema = z.enum(RELEASE_GROUP_CATEGORIES);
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
