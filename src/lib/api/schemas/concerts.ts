// Esquemas zod del contrato de la API, partidos por dominio para que cada página cargue solo los suyos
// (docs/06-operations/frontend-performance.md). Espejo runtime de docs/04-api/contracts.md y docs/04-api/errors.md.
// Ningún componente debe confiar en los tipos *Row de db/schema.ts para datos que cruzaron la red — ver
// docs/02-architecture/frontend-plan/03-best-practices.md.

import { z } from "zod";
import { DiaryAudienceSchema, optionalText, requiredText } from "./common";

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
