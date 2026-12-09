
import { apiFetch } from "./client";
import type { ConcertAttendanceResponse, ConcertCandidate, CreateSharedConcertRequest, ReportConcertRequest, SharedConcertCreatedResponse, ConcertEntryDto, CreateConcertRequest, UpdateConcertRequest } from "./schemas/concerts";
import { lazySchemas } from "./lazy-schemas";

const commonSchemas = lazySchemas(() => import("./schemas/common"));
const concertsSchemas = lazySchemas(() => import("./schemas/concerts"));

// Cliente de Mis conciertos (openspec: add-my-concerts). Las respuestas se validan con Zod en `apiFetch`.

export function createConcert(input: CreateConcertRequest): Promise<ConcertEntryDto> {
  return apiFetch("/api/me/concerts", concertsSchemas.ConcertEntryResponseSchema, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  }).then((response) => response.entry);
}

export function updateConcert(id: string, changes: UpdateConcertRequest): Promise<ConcertEntryDto> {
  return apiFetch(`/api/me/concerts/${encodeURIComponent(id)}`, concertsSchemas.ConcertEntryResponseSchema, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(changes),
  }).then((response) => response.entry);
}

export function removeConcert(id: string): Promise<null> {
  return apiFetch(`/api/me/concerts/${encodeURIComponent(id)}`, commonSchemas.NoContentResponseSchema, { method: "DELETE" });
}

/** "Estuve ahí" en un concierto compartido (openspec: add-shared-concerts-phase1). */
export function attendConcert(concertId: string, artistId?: string): Promise<ConcertAttendanceResponse> {
  return apiFetch(`/api/concerts/${encodeURIComponent(concertId)}/attendance`, concertsSchemas.ConcertAttendanceResponseSchema, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(artistId ? { artistId } : {}),
  });
}

/** Quita "Estuve ahí" (borra el registro solo si lo creó la acción y nunca se editó). */
export function unattendConcert(concertId: string): Promise<null> {
  return apiFetch(`/api/concerts/${encodeURIComponent(concertId)}/attendance`, commonSchemas.NoContentResponseSchema, { method: "DELETE" });
}

// Conciertos de la comunidad (openspec: add-shared-concerts-phase2).

/** Crea un concierto de la comunidad (nace por confirmar, con quien lo crea como asistente). */
export function createSharedConcert(input: CreateSharedConcertRequest): Promise<SharedConcertCreatedResponse> {
  return apiFetch("/api/concerts", concertsSchemas.SharedConcertCreatedResponseSchema, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });
}

/** Conciertos del artista a ±1 día, antes de crear uno ("¿Es alguno de estos?"). */
export function fetchConcertCandidates(artistId: string, date: string, city: string): Promise<ConcertCandidate[]> {
  const params = new URLSearchParams({ artistId, date, city });
  return apiFetch(`/api/concerts/candidates?${params.toString()}`, concertsSchemas.ConcertCandidatesResponseSchema).then((response) => response.candidates);
}

/** Reporta un concierto con un motivo cerrado y un texto opcional. */
export function reportSharedConcert(concertId: string, input: ReportConcertRequest): Promise<unknown> {
  return apiFetch(`/api/concerts/${encodeURIComponent(concertId)}/report`, concertsSchemas.ConcertReportResponseSchema, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });
}

// Sugerencias de enlace y desvincular (openspec: add-shared-concerts-phase3).

/** Enlaza un recuerdo propio a un concierto sugerido. */
export function linkConcertEntry(entryId: string, concertId: string): Promise<ConcertEntryDto> {
  return apiFetch(`/api/me/concerts/${encodeURIComponent(entryId)}/link`, concertsSchemas.ConcertEntryResponseSchema, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ concertId }),
  }).then((response) => response.entry);
}

/** Desvincula un recuerdo de su concierto (lo conserva). */
export function unlinkConcertEntry(entryId: string): Promise<ConcertEntryDto> {
  return apiFetch(`/api/me/concerts/${encodeURIComponent(entryId)}/link`, concertsSchemas.ConcertEntryResponseSchema, { method: "DELETE" }).then(
    (response) => response.entry,
  );
}

/** "No es este": descarta la sugerencia. */
export function dismissConcertSuggestion(entryId: string, concertId: string): Promise<null> {
  return apiFetch(`/api/me/concerts/${encodeURIComponent(entryId)}/dismissals`, commonSchemas.NoContentResponseSchema, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ concertId }),
  });
}
