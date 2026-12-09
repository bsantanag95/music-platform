import { apiFetch } from "./client";
import { type SocialTargetType } from "./schemas/common";
import type { TargetMarks } from "./schemas/profiles";
import { lazySchemas } from "./lazy-schemas";

const profilesSchemas = lazySchemas(() => import("./schemas/profiles"));

// Marcas propias sobre un artista, álbum o canción, para el diálogo de acciones rápidas del
// Header (openspec: add-header-quick-actions).
export function getTargetMarks(type: SocialTargetType, id: string): Promise<TargetMarks> {
  const query = new URLSearchParams({ type, id });
  return apiFetch(`/api/me/marks?${query.toString()}`, profilesSchemas.TargetMarksSchema);
}
