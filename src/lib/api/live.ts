import { apiFetch } from "./client";
import { lazySchemas } from "./lazy-schemas";
import type { CreateLiveRequest, CreateLiveResponse } from "./schemas/live";

// Cliente de los torneos en vivo (openspec: add-tournaments-phase6). Los cruces se votan por `@/lib/api/duels`.
const liveSchemas = lazySchemas(() => import("./schemas/live"));

export function createLive(input: CreateLiveRequest): Promise<CreateLiveResponse> {
  return apiFetch("/api/live", liveSchemas.CreateLiveResponseSchema, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });
}
