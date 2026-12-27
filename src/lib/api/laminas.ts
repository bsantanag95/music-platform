import { apiFetch } from "./client";
import type { ArrangeTierListRequest, BracketDetail, BracketPick, CreateVersusRequest, LaminaDetail, LaminaSource, MusicianSuggestions, TierListDetail, UpdateBracketRequest, UpdateLaminaRequest, UpdateTierListRequest } from "./schemas/laminas";
import { lazySchemas } from "./lazy-schemas";
import type { ReportContentRequest } from "./schemas/moderation";
import type { BracketLayout } from "@/lib/brackets/seed";
import type { VersusSide } from "@/lib/brackets/versus";
import type { EntryOrder } from "@/lib/brackets/winner-stays";
import type { Instrument } from "@/lib/musicians";

const commonSchemas = lazySchemas(() => import("./schemas/common"));
const laminasSchemas = lazySchemas(() => import("./schemas/laminas"));
const moderationSchemas = lazySchemas(() => import("./schemas/moderation"));

const json = { "Content-Type": "application/json" };
const lamina = (path: string, init: RequestInit): Promise<LaminaDetail> =>
  apiFetch(path, laminasSchemas.LaminaMutationResponseSchema, init).then((response) => response.lamina);

export function createLamina(input: { title: string; format: string; entityType: string; targetIds?: string[] }) {
  return lamina("/api/me/cards", { method: "POST", headers: json, body: JSON.stringify(input) });
}

export function updateLamina(id: string, input: UpdateLaminaRequest) {
  return lamina(`/api/me/cards/${id}`, { method: "PATCH", headers: json, body: JSON.stringify(input) });
}

export function deleteLamina(id: string) {
  return apiFetch(`/api/me/cards/${id}`, commonSchemas.NoContentResponseSchema, { method: "DELETE" });
}

export function addLaminaItem(id: string, targetId: string) {
  return lamina(`/api/me/cards/${id}/items`, { method: "POST", headers: json, body: JSON.stringify({ targetId }) });
}

export function addLaminaItems(id: string, targetIds: string[]) {
  return lamina(`/api/me/cards/${id}/items`, { method: "POST", headers: json, body: JSON.stringify({ targetIds }) });
}

export function removeLaminaItem(id: string, itemId: string) {
  return lamina(`/api/me/cards/${id}/items/${itemId}`, { method: "DELETE" });
}

export function reorderLamina(id: string, itemIds: string[]) {
  return lamina(`/api/me/cards/${id}/items`, { method: "PUT", headers: json, body: JSON.stringify({ itemIds }) });
}

// Tier list (openspec: add-tier-list-lamina-phase1): mismas rutas que el Top N, con su propia respuesta.
const tierList = (path: string, init: RequestInit = {}): Promise<TierListDetail> =>
  apiFetch(path, laminasSchemas.TierListMutationResponseSchema, init).then((response) => response.tierList);

export type TierListSourceInput =
  | { type: "discography"; artistId: string }
  | { type: "album"; releaseGroupId: string }
  | { type: "picked"; targetIds: string[] }
  | { type: "lamina"; id: string; copyLabels: boolean }
  // Artistas y músicos (add-tier-list-kinds).
  | { type: "members"; artistId: string }
  | { type: "followed" }
  | { type: "instrument" }
  | { type: "empty" };

export function createTierList(input: {
  title: string;
  entityType: "release-group" | "recording" | "artist" | "custom";
  instrument?: Instrument | null;
  source: TierListSourceInput;
}) {
  const body = { kind: "tier", ...input };
  return tierList("/api/me/cards", { method: "POST", headers: json, body: JSON.stringify(body) });
}

// Elementos propios de una tier list personalizada (add-tier-list-kinds): nombre, texto opcional para la imagen y una imagen subida.
export function addTierCustomItem(id: string, input: { name: string; imageTitle?: string | null }) {
  return tierList(`/api/me/cards/${id}/custom-items`, { method: "POST", headers: json, body: JSON.stringify(input) });
}

export function updateTierCustomItem(id: string, customId: string, input: { name?: string; imageTitle?: string | null }) {
  return tierList(`/api/me/cards/${id}/custom-items/${customId}`, { method: "PATCH", headers: json, body: JSON.stringify(input) });
}

/** Error al subir una imagen: su `code` (archivo grande, formato, demasiados intentos…) elige el mensaje. */
export class TierImageUploadError extends Error {
  constructor(readonly code: string | null) {
    super(code ?? "upload_failed");
  }
}

/**
 * Sube la imagen de un elemento. `fetch` directo y no `apiFetch`: el cuerpo es multipart, como el avatar; la respuesta se valida con el mismo
 * esquema que las demás mutaciones de la tier list.
 */
export async function uploadTierCustomItemImage(id: string, customId: string, file: File): Promise<TierListDetail> {
  const formData = new FormData();
  formData.set("file", file);
  const response = await fetch(`/api/me/cards/${id}/custom-items/${customId}/image`, { method: "PUT", body: formData });
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const code = body && typeof body === "object" && "code" in body && typeof body.code === "string" ? body.code : null;
    throw new TierImageUploadError(code);
  }
  return (await laminasSchemas.TierListMutationResponseSchema.load()).parse(body).tierList;
}

/** Reportar un elemento propio de una tier list ajena: su imagen o su texto (add-tier-list-kinds). */
export async function reportTierItem(customId: string, reason: string): Promise<void> {
  const body: ReportContentRequest = { targetType: "tier-item", targetId: customId, reason };
  await apiFetch("/api/moderation/reports", moderationSchemas.ReportContentResponseSchema, { method: "POST", headers: json, body: JSON.stringify(body) });
}

export function removeTierCustomItemImage(id: string, customId: string) {
  return tierList(`/api/me/cards/${id}/custom-items/${customId}/image`, { method: "DELETE" });
}

export function addTierListItem(id: string, targetId: string) {
  return tierList(`/api/me/cards/${id}/items`, { method: "POST", headers: json, body: JSON.stringify({ targetId }) });
}

export function fetchTierList(id: string) {
  return tierList(`/api/me/cards/${id}`);
}

export function updateTierList(id: string, input: UpdateTierListRequest) {
  return tierList(`/api/me/cards/${id}`, { method: "PATCH", headers: json, body: JSON.stringify(input) });
}

export function arrangeTierList(id: string, arrangement: ArrangeTierListRequest) {
  return tierList(`/api/me/cards/${id}/tiers`, { method: "PUT", headers: json, body: JSON.stringify(arrangement) });
}

export function removeTierListItem(id: string, itemId: string) {
  return tierList(`/api/me/cards/${id}/items/${itemId}`, { method: "DELETE" });
}

export interface LaminaSourceParams {
  source: LaminaSource;
  entityType: string;
  timeZone: string;
  /** Cuántos candidatos (la tier list pide 50); sin él, los 30 de siempre. */
  limit?: number;
}

export interface LaminaCandidateFilters {
  year?: number;
  decade?: number;
  listenYear?: number;
  genre?: string;
  artist?: string;
  list?: string;
}

function sourceQuery({ source, entityType, timeZone, limit }: LaminaSourceParams, filters: LaminaCandidateFilters = {}): string {
  const params = new URLSearchParams({ source, entityType, tz: timeZone });
  if (limit !== undefined) params.set("limit", String(limit));
  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined) params.set(key, String(value));
  }
  return params.toString();
}

export function fetchLaminaSourceOptions(params: LaminaSourceParams, signal?: AbortSignal) {
  return apiFetch(`/api/me/cards/sources?${sourceQuery(params)}`, laminasSchemas.LaminaSourceOptionsSchema, { signal });
}

export function fetchLaminaCandidates(params: LaminaSourceParams, filters: LaminaCandidateFilters, signal?: AbortSignal) {
  return apiFetch(`/api/me/cards/candidates?${sourceQuery(params, filters)}`, laminasSchemas.LaminaCandidatesResponseSchema, { signal }).then(
    (response) => response.candidates,
  );
}

export function saveDiscographyPreference(artistId: string, preference: { sections: string[]; view: string }) {
  return apiFetch(`/api/me/discography/${artistId}`, laminasSchemas.DiscographyPreferenceResponseSchema, {
    method: "PUT",
    headers: json,
    body: JSON.stringify(preference),
  }).then((response) => response.preference);
}

// Cuadro personal (openspec: add-tournaments-phase1, tramo B): mismas rutas que las demás Láminas, con su propia respuesta.
const bracket = (path: string, init: RequestInit = {}): Promise<BracketDetail> =>
  apiFetch(path, laminasSchemas.BracketMutationResponseSchema, init).then((response) => response.bracket);

export type BracketSourceInput = { type: "discography"; artistId: string } | { type: "picked"; targetIds: string[] };

export function createBracket(input: {
  title: string;
  entityType: "artist" | "release-group" | "recording";
  /** Solo con `artist`: un cuadro de músicos. */
  instrument?: Instrument;
  layout?: Exclude<BracketLayout, "versus">;
  /** Solo en «El que gana sigue». */
  entryOrder?: EntryOrder;
  source: BracketSourceInput;
  /** Armarlo como torneo oficial de la página: solo con `editorial.publish` (add-official-tournaments). */
  official?: boolean;
}) {
  const body = { kind: "bracket", ...input };
  return bracket("/api/me/cards", { method: "POST", headers: json, body: JSON.stringify(body) });
}

/** Un duelo «Canción por canción» entre dos discos: `targetIds` son las canciones de a pares (A, B, A, B…). */
export function createVersus(input: { title: string } & Omit<CreateVersusRequest["source"], "type">) {
  const { title, albumIds, targetIds } = input;
  const body: CreateVersusRequest = { kind: "bracket", layout: "versus", title, entityType: "recording", source: { type: "versus", albumIds, targetIds } };
  return bracket("/api/me/cards", { method: "POST", headers: json, body: JSON.stringify(body) });
}

/** Músicos sugeridos para un instrumento, de 24 en 24. */
export function getMusicianSuggestions(instrument: Instrument, page: number, signal?: AbortSignal): Promise<MusicianSuggestions> {
  return apiFetch(`/api/catalog/musicians?instrument=${instrument}&page=${page}`, laminasSchemas.MusicianSuggestionsSchema, { signal });
}

export function updateBracket(id: string, input: UpdateBracketRequest) {
  return bracket(`/api/me/cards/${id}`, { method: "PATCH", headers: json, body: JSON.stringify(input) });
}

/** Publica un torneo oficial: la página del torneo existe y cualquiera lo juega. Solo con `editorial.publish`. */
export function publishOfficialBracket(id: string) {
  return bracket(`/api/admin/editorial/tournaments/${id}/publish`, { method: "POST" });
}

/** Retira un torneo oficial sin tocar los cuadros de quienes ya lo jugaron. */
export function withdrawOfficialBracket(id: string) {
  return bracket(`/api/admin/editorial/tournaments/${id}/withdraw`, { method: "POST" });
}

/** Borra un torneo oficial no publicado y sin jugadas. Solo con `editorial.publish`. */
export function deleteOfficialBracket(id: string) {
  return apiFetch(`/api/admin/editorial/tournaments/${id}`, commonSchemas.NoContentResponseSchema, { method: "DELETE" });
}

export function setBracketSeeds(id: string, itemIds: string[]) {
  return bracket(`/api/me/cards/${id}/seeds`, { method: "PUT", headers: json, body: JSON.stringify({ itemIds }) });
}

/** Los participantes nuevos en orden de siembra, antes de jugar (add-bracket-byes). */
export function setBracketParticipants(id: string, targetIds: string[]) {
  return bracket(`/api/me/cards/${id}/participants`, { method: "PUT", headers: json, body: JSON.stringify({ targetIds }) });
}

/** `tieSide` responde con quién se queda la persona en un empate de «Canción por canción»; puede ir sin elecciones. */
export function setBracketPicks(id: string, picks: BracketPick[], tieSide?: VersusSide) {
  return bracket(`/api/me/cards/${id}/picks`, { method: "PUT", headers: json, body: JSON.stringify({ picks, tieSide }) });
}

/** "Arma la tuya": crea el cuadro propio en el torneo o devuelve el que ya tenías (`existing`). */
export function playTournament(tournamentId: string, input: { title: string; fromBracketId?: string; picks?: BracketPick[]; tieSide?: VersusSide }) {
  return apiFetch(`/api/tournaments/${tournamentId}/play`, laminasSchemas.PlayTournamentResponseSchema, {
    method: "POST",
    headers: json,
    body: JSON.stringify(input),
  });
}

export function resetBracketPicks(id: string) {
  return bracket(`/api/me/cards/${id}/picks`, { method: "DELETE" });
}
