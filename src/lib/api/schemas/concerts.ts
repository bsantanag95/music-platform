// Esquemas zod del contrato de la API, partidos por dominio para que cada página cargue solo los suyos
// (docs/06-operations/frontend-performance.md). Espejo runtime de docs/04-api/contracts.md y docs/04-api/errors.md.
// Ningún componente debe confiar en los tipos *Row de db/schema.ts para datos que cruzaron la red — ver
// docs/02-architecture/frontend-plan/03-best-practices.md.

import { z } from "zod";
import { DiaryAudienceSchema, optionalText, requiredText } from "./common";
import { CONCERT_TEXT_MAX, CONCERT_NOTE_MAX, CONCERT_URL_MAX, SETLISTFM_SETLIST_URL_PATTERN, isValidConcertDate } from "../rules/concerts";
import { COMMUNITY_CONCERT_EXTRA_PERFORMERS_MAX, SHARED_CONCERT_NAME_MAX, CONCERT_REPORT_REASONS, CONCERT_REPORT_DETAILS_MAX } from "../rules/concerts";

// ---------------------------------------------------------------------------
// Mis conciertos (openspec: add-my-concerts, ADR 0056). Cada registro es un recuerdo de la persona: el artista y la
// fecha (al menos el año) son obligatorios; lo demás es opcional. Las mismas reglas de formato y largo viven como
// CHECK en `concert_entry` (migración 0091); "no futura" solo acá y en el servicio, porque depende del día.
// ---------------------------------------------------------------------------

export { CONCERT_TEXT_MAX, CONCERT_NOTE_MAX, CONCERT_URL_MAX, CONCERT_MIN_YEAR, CONCERT_DATE_PATTERN, SETLISTFM_SETLIST_URL_PATTERN, isValidConcertDate } from "../rules/concerts";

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
  /**
   * `photoUrl`: miniatura de la foto de Commons del artista, si tiene (openspec: redesign-my-concerts); `coverUrl`: sin
   * foto, la carátula que lo representa (add-artist-portrait-fallback), que se pinta como carátula.
   */
  artist: z.object({
    id: z.uuid(),
    name: z.string(),
    photoUrl: z.string().nullable().optional(),
    coverUrl: z.string().nullable().optional(),
  }),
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

export { COMMUNITY_CONCERT_EXTRA_PERFORMERS_MAX, SHARED_CONCERT_NAME_MAX, CONCERT_REPORT_REASONS, CONCERT_REPORT_DETAILS_MAX, type ConcertReportReason } from "../rules/concerts";

/** Fecha exacta (`YYYY-MM-DD`), existente, desde 1900 y no futura: un concierto compartido se reconoce por su día. */
export const ExactConcertDateSchema = z
  .string()
  .trim()
  .refine((value) => value.length === 10 && isValidConcertDate(value), { message: "La fecha no es válida" });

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

/** `POST /api/concerts/{id}/report`: el reporte creado, o `null` si ya existía uno del mismo usuario. */
export const ConcertReportResponseSchema = z.object({ report: z.object({ id: z.uuid() }).nullable() });
