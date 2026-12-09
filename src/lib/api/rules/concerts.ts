// Valores y reglas del contrato de la API sin zod, para que un componente los use sin cargar los esquemas
// (docs/06-operations/frontend-performance.md, "zod fuera de la carga inicial"). Los esquemas de `../schemas/` los reexportan.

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

// Conciertos de la comunidad (openspec: add-shared-concerts-phase2, ADR 0058).
/** Artistas del cartel además del principal. */
export const COMMUNITY_CONCERT_EXTRA_PERFORMERS_MAX = 10;
/** Nombre de un concierto compartido (como los de MusicBrainz). */
export const SHARED_CONCERT_NAME_MAX = 300;
/** Motivos cerrados de un reporte de concierto (mismo `CHECK` que `content_report.reason_code`). */
export const CONCERT_REPORT_REASONS = ["did_not_happen", "duplicate", "wrong_data"] as const;
export type ConcertReportReason = (typeof CONCERT_REPORT_REASONS)[number];
export const CONCERT_REPORT_DETAILS_MAX = 500;
