// Esquemas zod del contrato de la API, partidos por dominio para que cada página cargue solo los suyos
// (docs/06-operations/frontend-performance.md). Espejo runtime de docs/04-api/contracts.md y docs/04-api/errors.md.
import { z } from "zod";
import { SHARE_FORMATS, SHARE_TARGET_KINDS } from "@/lib/share/kinds";

/** Guion del video corto de un cuadro (openspec: add-tournaments-phase6): solo textos; el navegador lo dibuja y lo graba. */
const VideoStoryboardSchema = z.object({
  kicker: z.string(),
  title: z.string(),
  byline: z.string(),
  champion: z.string(),
  championLabel: z.string(),
  appName: z.string(),
  domain: z.string(),
  scenes: z.array(
    z.discriminatedUnion("type", [
      z.object({
        type: z.literal("matches"),
        label: z.string(),
        matches: z.array(z.object({ a: z.string(), b: z.string(), winner: z.enum(["a", "b"]) })),
      }),
      z.object({ type: z.literal("names"), label: z.string(), names: z.array(z.string()) }),
    ]),
  ),
});

// Compartir lo propio (spec personal-share-image): el servidor decide el estado; la hoja solo lo muestra.
export const SharePayloadSchema = z.object({
  kind: z.enum(SHARE_TARGET_KINDS),
  ref: z.string(),
  url: z.string(),
  title: z.string(),
  images: z.array(z.object({ format: z.enum(SHARE_FORMATS), url: z.string() })).min(1),
  imageAlt: z.string(),
  downloadName: z.string(),
  video: VideoStoryboardSchema.optional(),
});

export const OwnShareStateSchema = z.object({
  state: z.enum(["public", "needs_gesture", "private_profile"]),
  canUnshare: z.boolean(),
  hasNote: z.boolean(),
  payload: SharePayloadSchema,
});
export type OwnShareState = z.infer<typeof OwnShareStateSchema>;
