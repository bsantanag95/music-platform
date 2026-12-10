import { apiFetch } from "./client";
import { lazySchemas } from "./lazy-schemas";
import type { CreateDuelRequest, CreateDuelResponse, DuelResponse } from "./schemas/duels";
import type { DuelSide } from "@/lib/duels";

// Cliente de los duelos (openspec: add-tournaments-phase1). Los comentarios del duelo van por `@/lib/api/social`.
const duelsSchemas = lazySchemas(() => import("./schemas/duels"));

const json = (body: unknown): RequestInit => ({ headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

export function createDuel(input: CreateDuelRequest): Promise<CreateDuelResponse> {
  return apiFetch("/api/duels", duelsSchemas.CreateDuelResponseSchema, { method: "POST", ...json(input) });
}
export function getDuel(id: string): Promise<DuelResponse> {
  return apiFetch(`/api/duels/${id}`, duelsSchemas.DuelResponseSchema);
}
export function voteDuel(id: string, side: DuelSide): Promise<DuelResponse> {
  return apiFetch(`/api/duels/${id}/vote`, duelsSchemas.DuelResponseSchema, { method: "PUT", ...json({ side }) });
}
export function withdrawDuelVote(id: string): Promise<DuelResponse> {
  return apiFetch(`/api/duels/${id}/vote`, duelsSchemas.DuelResponseSchema, { method: "DELETE" });
}
