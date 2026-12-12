import { apiFetch } from "./client";
import { lazySchemas } from "./lazy-schemas";
import type { OwnShareState } from "./schemas/share";
import type { ShareChannel, ShareEventFormat, ShareTargetKind } from "@/lib/share/kinds";

export type { OwnShareState } from "./schemas/share";

const commonSchemas = lazySchemas(() => import("./schemas/common"));
const shareSchemas = lazySchemas(() => import("./schemas/share"));

// Registro de un uso de la hoja de compartir (spec share-events). Se dispara sin esperar la respuesta: un fallo
// nunca debe impedir ni retrasar el compartir. `keepalive` cubre el caso en que la página se va (menú nativo).
export function postShareEvent(input: {
  kind: ShareTargetKind;
  ref: string;
  channel: ShareChannel;
  format: ShareEventFormat;
}): void {
  apiFetch("/api/share/events", commonSchemas.NoContentResponseSchema, {
    method: "POST",
    keepalive: true,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  }).catch(() => {});
}

/** Datos de la hoja de un objeto, como anónimo. Se pide al abrirla. */
export function getSharePayload(kind: ShareTargetKind, ref: string, locale: string) {
  return apiFetch(`/api/share/payload/${kind}/${encodeURIComponent(ref)}?locale=${locale}`, shareSchemas.SharePayloadSchema);
}

type OwnKind = "rating" | "listen" | "top" | "discography" | "tier" | "year" | "bracket";

const ownSharePath = (kind: OwnKind, ref: string, locale: string) => `/api/me/share/${kind}/${ref}?locale=${locale}`;

export function getOwnShare(kind: OwnKind, ref: string, locale: string): Promise<OwnShareState> {
  return apiFetch(ownSharePath(kind, ref, locale), shareSchemas.OwnShareStateSchema);
}

export function makeOwnShareable(kind: OwnKind, ref: string, locale: string): Promise<OwnShareState> {
  return apiFetch(ownSharePath(kind, ref, locale), shareSchemas.OwnShareStateSchema, { method: "POST" });
}

export function stopOwnShare(kind: "rating" | "discography", ref: string, locale: string): Promise<OwnShareState> {
  return apiFetch(ownSharePath(kind, ref, locale), shareSchemas.OwnShareStateSchema, { method: "DELETE" });
}
