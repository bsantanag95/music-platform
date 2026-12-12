// Qué formato de video puede grabar este navegador (openspec add-tournaments-phase6). Aparte de `record.ts` para decidir si la hoja
// ofrece el video sin descargar el resto del código.

/** MP4 primero: es lo que aceptan todas las redes. */
const CANDIDATES = [
  { mimeType: "video/mp4;codecs=avc1.640028", extension: "mp4" },
  { mimeType: "video/mp4", extension: "mp4" },
  { mimeType: "video/webm;codecs=vp9", extension: "webm" },
  { mimeType: "video/webm;codecs=vp8", extension: "webm" },
  { mimeType: "video/webm", extension: "webm" },
] as const;

export type VideoExtension = (typeof CANDIDATES)[number]["extension"];

/** El formato con que se grabaría, o `null` si el navegador no puede. */
export function videoSupport(): { mimeType: string; extension: VideoExtension } | null {
  if (typeof MediaRecorder === "undefined" || typeof HTMLCanvasElement === "undefined") return null;
  if (typeof HTMLCanvasElement.prototype.captureStream !== "function") return null;
  return CANDIDATES.find((candidate) => MediaRecorder.isTypeSupported(candidate.mimeType)) ?? null;
}
