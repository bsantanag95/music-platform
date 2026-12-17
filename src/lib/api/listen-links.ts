import { apiFetch } from "./client";
import { lazySchemas } from "./lazy-schemas";
import type { ListenLinksResponse, SetListenLinkRequest, SetListenLinkResponse } from "./schemas/listen-links";
import type { ReportContentRequest } from "./schemas/moderation";
import type { ListenContainer } from "@/lib/listen-links";

// Cliente de los enlaces «Escuchar» (openspec: add-tournament-listen-links).
const listenSchemas = lazySchemas(() => import("./schemas/listen-links"));
const moderationSchemas = lazySchemas(() => import("./schemas/moderation"));

const json = (body: unknown): RequestInit => ({ headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

export function getListenLinks(container: ListenContainer, id: string): Promise<ListenLinksResponse> {
  return apiFetch(`/api/listen-links?container=${container}&id=${id}`, listenSchemas.ListenLinksResponseSchema);
}
export function setListenLink(input: SetListenLinkRequest): Promise<SetListenLinkResponse> {
  return apiFetch("/api/listen-links", listenSchemas.SetListenLinkResponseSchema, { method: "PUT", ...json(input) });
}
export async function reportListenLink(linkId: string, reason: string): Promise<void> {
  const body: ReportContentRequest = { targetType: "listen-link", targetId: linkId, reason };
  await apiFetch("/api/moderation/reports", moderationSchemas.ReportContentResponseSchema, { method: "POST", ...json(body) });
}
