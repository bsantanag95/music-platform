// Esquemas zod del contrato de la API, partidos por dominio para que cada página cargue solo los suyos
// (docs/06-operations/frontend-performance.md). Espejo runtime de docs/04-api/contracts.md y docs/04-api/errors.md.
// Ningún componente debe confiar en los tipos *Row de db/schema.ts para datos que cruzaron la red — ver
// docs/02-architecture/frontend-plan/03-best-practices.md.

import { z } from "zod";
import { BRACKET_LAYOUTS } from "@/lib/brackets/seed";
import { VERSUS_MAX, VERSUS_MIN, VERSUS_MODES, VERSUS_SIDES } from "@/lib/brackets/versus";
import { ENTRY_ORDERS } from "@/lib/brackets/winner-stays";
import { INSTRUMENTS } from "@/lib/musicians";
import { TIER_COUNT, TIER_ITEM_IMAGE_TITLE_MAX, TIER_ITEM_NAME_MAX } from "@/lib/laminas/tiers";
import { DiaryAudienceSchema } from "./common";
import { DuelSideViewSchema } from "./duels";
import { ListenLinkSchema } from "./listen-links";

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

// Tier list (openspec: add-tier-list-lamina-phase1). Siete niveles de S a F (redesign-ratings-score-phase4) y la bandeja, que solo recibe el dueño.
const TierLabelSchema = z.string().trim().min(1).max(12);
// Artistas, músicos (artistas con instrumento) y personalizadas (add-tier-list-kinds).
export const TierListEntityTypeSchema = z.enum(["release-group", "recording", "artist", "custom"]);
export const TierInstrumentSchema = z.enum(INSTRUMENTS);
// Un elemento propio: su nombre va en `target.title` y su imagen en `target.coverThumbUrl`.
export const TierCustomItemViewSchema = z.object({
  imageTitle: z.string().nullable(),
  hidden: z.boolean(),
  imageHidden: z.boolean(),
  hasImage: z.boolean(),
});
export const TierListItemSchema = LaminaItemSchema.extend({
  custom: TierCustomItemViewSchema.nullable(),
  // En músicos, hasta dos bandas donde toca el instrumento.
  bands: z.array(z.string()),
});
export const TierListDetailSchema = z.object({
  id: z.uuid(),
  kind: z.literal("tier"),
  title: z.string(),
  entityType: TierListEntityTypeSchema,
  instrument: TierInstrumentSchema.nullable(),
  audience: DiaryAudienceSchema,
  updatedAt: z.string(),
  showScores: z.boolean(),
  // Títulos en la imagen (add-tier-list-titles).
  showTitles: z.boolean(),
  labels: z.array(z.string()).length(TIER_COUNT),
  tiers: z.array(z.array(TierListItemSchema)).length(TIER_COUNT),
  tray: z.array(TierListItemSchema),
});
export type TierListDetail = z.infer<typeof TierListDetailSchema>;
export type TierListItem = z.infer<typeof TierListItemSchema>;
export type TierListEntityType = z.infer<typeof TierListEntityTypeSchema>;

export const TierListMutationResponseSchema = z.object({ tierList: TierListDetailSchema });

export const CreateTierListRequestSchema = z.object({
  kind: z.literal("tier"),
  title: z.string().trim().min(1).max(100),
  // Discos o canciones (add-tier-list-lamina-phase2), artistas, músicos (con instrumento) o personalizada (add-tier-list-kinds). El servicio
  // rechaza una fuente que no corresponde al tipo.
  entityType: TierListEntityTypeSchema,
  instrument: TierInstrumentSchema.nullable().optional(),
  source: z.discriminatedUnion("type", [
    z.object({ type: z.literal("discography"), artistId: z.uuid() }),
    z.object({ type: z.literal("album"), releaseGroupId: z.uuid() }),
    // Lo elegido en la vista previa de tus valoraciones o de una lista; la nota la lee el servidor.
    z.object({ type: z.literal("picked"), targetIds: z.array(z.uuid()).min(1).max(50) }),
    // "Arma la tuya" desde otra tier list (add-tier-list-lamina-phase3): el servidor la lee con las reglas de su página pública.
    z.object({ type: z.literal("lamina"), id: z.uuid(), copyLabels: z.boolean().default(false) }),
    // Artistas y músicos: los integrantes de una banda, los seguidos o las sugerencias del instrumento; vacía para elegir después.
    z.object({ type: z.literal("members"), artistId: z.uuid() }),
    z.object({ type: z.literal("followed") }),
    z.object({ type: z.literal("instrument") }),
    z.object({ type: z.literal("empty") }),
  ]),
});

// Elementos propios de una personalizada: nombre y, opcional, el texto para la imagen (null = automático, el nombre).
export const CreateTierCustomItemRequestSchema = z.object({
  name: z.string().trim().min(1).max(TIER_ITEM_NAME_MAX),
  imageTitle: z.string().trim().min(1).max(TIER_ITEM_IMAGE_TITLE_MAX).nullable().optional(),
});
export const UpdateTierCustomItemRequestSchema = z
  .object({
    name: z.string().trim().min(1).max(TIER_ITEM_NAME_MAX).optional(),
    imageTitle: z.string().trim().min(1).max(TIER_ITEM_IMAGE_TITLE_MAX).nullable().optional(),
  })
  .refine((value) => Object.keys(value).length > 0);
export type UpdateTierCustomItemRequest = z.infer<typeof UpdateTierCustomItemRequestSchema>;

export const UpdateTierListRequestSchema = z
  .object({
    title: z.string().trim().min(1).max(100).optional(),
    audience: DiaryAudienceSchema.optional(),
    showScores: z.boolean().optional(),
    showTitles: z.boolean().optional(),
    tierLabels: z.array(TierLabelSchema).length(TIER_COUNT).optional(),
  })
  .refine((value) => Object.keys(value).length > 0);
export type UpdateTierListRequest = z.infer<typeof UpdateTierListRequestSchema>;

export const ArrangeTierListRequestSchema = z.object({
  tiers: z.array(z.array(z.uuid()).max(50)).length(TIER_COUNT),
  tray: z.array(z.uuid()).max(50),
});
export type ArrangeTierListRequest = z.infer<typeof ArrangeTierListRequestSchema>;

// Cuadro personal (openspec: add-tournaments-phase1, tramo B). La nota del dueño solo llega al dueño.
export const BracketEntityTypeSchema = z.enum(["artist", "release-group", "recording"]);
export const BracketSizeSchema = z.union([z.literal(4), z.literal(8), z.literal(16), z.literal(32), z.literal(64)]);
// «El que gana sigue» (add-winner-stays-format): cualquier tamaño de 4 a 64, y cada duelo es una ronda, hasta 63.
// Fase 4 (add-tournaments-phase4): grupos + eliminación. La ronda 0 es la fase de grupos, con hasta 96 duelos (slot = grupo·6 + duelo).
export const BracketLayoutSchema = z.enum(BRACKET_LAYOUTS);
export const EntryOrderSchema = z.enum(ENTRY_ORDERS);
export const BracketPickSchema = z.object({
  round: z.number().int().min(0).max(63),
  slot: z.number().int().min(0).max(95),
  winner: z.uuid(),
  // Fase 2 (add-tournaments-phase2): "Resolver por mis notas" y "No conozco a ninguno" mandan `true`; no cuentan como voto.
  automatic: z.boolean().optional(),
});
export type BracketPick = z.infer<typeof BracketPickSchema>;
export const BracketPickViewSchema = BracketPickSchema.extend({ automatic: z.boolean() });
// Cara de cada participante (redesign-bracket-play): foto libre con su crédito o carátula de 250 px; sin imagen, iniciales sobre un color.
export const BracketFaceSchema = z.object({
  imageUrl: z.string().nullable(),
  imageCredit: z.object({ author: z.string(), license: z.string(), sourceUrl: z.string().nullable(), licenseUrl: z.string().nullable() }).nullable(),
  imageKind: z.enum(["photo", "cover"]),
  initials: z.string(),
  color: z.string(),
});
export type BracketFace = z.infer<typeof BracketFaceSchema>;
// Torneo de músicos (add-musician-tournaments): el instrumento es del torneo; `bands`, hasta dos bandas donde cada uno lo toca.
export const InstrumentSchema = z.enum(INSTRUMENTS);
export const BracketItemSchema = LaminaItemSchema.extend({ seed: z.number().int().min(1).max(64), face: BracketFaceSchema, bands: z.array(z.string()).max(2), listen: ListenLinkSchema.nullable() });
// «Canción por canción» (add-versus-albums): un disco o un artista como lado, con el color de su campo y el del texto que va encima.
export const VersusSideSchema = z.enum(VERSUS_SIDES);
export const VersusModeSchema = z.enum(VERSUS_MODES);
export const VersusSideViewSchema = DuelSideViewSchema.extend({ ink: z.string() });
export type VersusSideView = z.infer<typeof VersusSideViewSchema>;
export const BracketDetailSchema = z.object({
  id: z.uuid(),
  kind: z.literal("bracket"),
  title: z.string(),
  entityType: BracketEntityTypeSchema,
  instrument: InstrumentSchema.nullable(),
  size: z.number().int().min(4).max(64),
  layout: BracketLayoutSchema,
  // Solo en «El que gana sigue»: cómo entran los participantes. Nulo en los demás.
  entryOrder: EntryOrderSchema.nullable(),
  tournamentId: z.uuid(),
  // El dueño del cuadro creó su torneo: puede poner los enlaces «Escuchar» (add-tournament-listen-links). «Arma la tuya» no.
  editsListenLinks: z.boolean(),
  // Puede quitar, reemplazar y agregar participantes antes de jugar (add-bracket-byes): su torneo, sin elecciones y sin otros cuadros.
  editsParticipants: z.boolean(),
  // Torneo oficial de la página: su dueño es la cuenta curadora (add-official-tournaments).
  official: z.boolean(),
  // Torneo oficial retirado: privado después de haberse publicado. Siempre `false` fuera de los oficiales.
  withdrawn: z.boolean(),
  audience: DiaryAudienceSchema,
  updatedAt: z.string(),
  items: z.array(BracketItemSchema).max(64),
  picks: z.array(BracketPickViewSchema).max(127),
  // Solo en «Canción por canción»: qué se enfrenta, los dos lados y con cuál se quedó la persona si empató. `items` va de a pares (A, B, A, B…).
  versus: z.object({ mode: VersusModeSchema, a: VersusSideViewSchema, b: VersusSideViewSchema, tieSide: VersusSideSchema.nullable() }).nullable(),
});
export type BracketDetail = z.infer<typeof BracketDetailSchema>;
export type BracketItem = z.infer<typeof BracketItemSchema>;

export const BracketMutationResponseSchema = z.object({ bracket: BracketDetailSchema });

// "Arma la tuya" (add-tournaments-phase2, spec tournaments): un cuadro propio en el torneo. `fromBracketId` es el cuadro desde el
// que se llega (puede ser solo para seguidores); sin él, el torneo tiene que tener página. `title` es el que ve quien juega.
export const PlayTournamentRequestSchema = z.object({
  title: z.string().trim().min(1).max(100),
  fromBracketId: z.uuid().optional(),
  // Lo jugado sin sesión (add-anonymous-tournament-play): el ganador es el participante del torneo, no un ítem del cuadro.
  picks: z.array(BracketPickSchema).max(127).optional(),
  // Con quién se quedó en un empate de «Canción por canción».
  tieSide: VersusSideSchema.optional(),
});
// `picksDropped`: las elecciones de `picks` no encajaron con el torneo y el cuadro quedó sin ellas.
export const PlayTournamentResponseSchema = z.object({ bracket: BracketDetailSchema, existing: z.boolean(), picksDropped: z.boolean().optional() });

// Sugerencias por instrumento al armar el cuadro. No es una lista completa ni un ranking.
export const MusicianSuggestionsSchema = z.object({
  musicians: z.array(z.object({ id: z.uuid(), name: z.string(), bands: z.array(z.string()).max(2) })),
  hasMore: z.boolean(),
});
export type MusicianSuggestions = z.infer<typeof MusicianSuggestionsSchema>;

export const CreateBracketRequestSchema = z.object({
  kind: z.literal("bracket"),
  title: z.string().trim().min(1).max(100),
  entityType: BracketEntityTypeSchema,
  // Un cuadro de músicos es uno de artistas con instrumento. El servicio lo rechaza en discos y canciones.
  instrument: InstrumentSchema.optional(),
  // Ya no se pide (add-bracket-byes): sale de cuántos participantes hay. Se acepta y se ignora por clientes viejos.
  size: BracketSizeSchema.optional(),
  // Sin él, eliminación directa (los clientes de la fase 1).
  layout: BracketLayoutSchema.exclude(["versus"]).optional(),
  // Solo en «El que gana sigue»; sin él, al azar.
  entryOrder: EntryOrderSchema.optional(),
  // Armarlo como torneo oficial de la página: solo con `editorial.publish` (add-official-tournaments).
  official: z.boolean().optional(),
  source: z.discriminatedUnion("type", [
    z.object({ type: z.literal("discography"), artistId: z.uuid() }),
    // Lo elegido en la vista previa de tus valoraciones, favoritos o una lista, o con el buscador.
    z.object({ type: z.literal("picked"), targetIds: z.array(z.uuid()).min(1).max(64) }),
  ]),
});

// «Canción por canción»: dos discos (add-versus-albums) o dos artistas (add-versus-artists) y sus cruces ya armados, `targetIds` de a pares (A, B, A, B…). `mode`
// dice de qué tipo son los lados y los participantes. Tiene su propio esquema
// porque no comparte ni siembra, ni fuentes, ni instrumento con los demás formatos.
export const CreateVersusRequestSchema = z.object({
  kind: z.literal("bracket"),
  layout: z.literal("versus"),
  title: z.string().trim().min(1).max(100),
  source: z.object({
    type: z.literal("versus"),
    mode: VersusModeSchema,
    sideIds: z.object({ a: z.uuid(), b: z.uuid() }),
    targetIds: z.array(z.uuid()).min(VERSUS_MIN * 2).max(VERSUS_MAX * 2),
  }),
});
export type CreateVersusRequest = z.infer<typeof CreateVersusRequestSchema>;

export const UpdateBracketRequestSchema = z
  .object({ title: z.string().trim().min(1).max(100).optional(), audience: DiaryAudienceSchema.optional() })
  .refine((value) => Object.keys(value).length > 0);
export type UpdateBracketRequest = z.infer<typeof UpdateBracketRequestSchema>;

export const BracketSeedsRequestSchema = z.object({ itemIds: z.array(z.uuid()).min(4).max(64) });
export const BracketParticipantsRequestSchema = z.object({ targetIds: z.array(z.uuid()).min(4).max(64) });
// `tieSide`: con quién se queda la persona en un empate de «Canción por canción»; puede ir sola.
export const BracketPicksRequestSchema = z
  .object({ picks: z.array(BracketPickSchema).max(127), tieSide: VersusSideSchema.optional() })
  .refine((value) => value.picks.length > 0 || value.tieSide !== undefined);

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
