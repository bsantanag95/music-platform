import { apiFetch } from "./client";
import type { RecentActivityResponse } from "./schemas/feed";
import { lazySchemas } from "./lazy-schemas";

const feedSchemas = lazySchemas(() => import("./schemas/feed"));

/** Una página del rastro propio; sin `cursor`, la primera (paginación por cursor, openspec: fix-db-high-priority). */
export function getRecentActivity(cursor: string | null = null, pageSize = 10): Promise<RecentActivityResponse> {
  const params = new URLSearchParams({ pageSize: String(pageSize) });
  if (cursor) params.set("cursor", cursor);
  return apiFetch(`/api/me/recent-activity?${params.toString()}`, feedSchemas.RecentActivityResponseSchema);
}
