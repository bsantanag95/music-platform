// Grabación del video del cuadro en el navegador (openspec add-tournaments-phase6, ADR 0086 D8): dibuja el guion en un canvas y lo
// graba con `MediaRecorder`. Es en tiempo real (unos 10 s) y con la pestaña visible: oculta, el navegador frena los fotogramas y el
// video saldría cortado, así que se cancela. Nada sale del equipo de quien lo crea.

import { VIDEO_SIZE, drawVideoFrame, type VideoFonts } from "./draw";
import { videoTimeline, type VideoStoryboard } from "./storyboard";
import { videoSupport, type VideoExtension } from "./support";

const FPS = 30;
const BITS_PER_SECOND = 8_000_000;
/** Una ventana tapada por otra sigue «visible», pero el navegador la baja a un fotograma por segundo: un hueco así también corta el video. */
const MAX_FRAME_GAP_MS = 750;

export type VideoErrorReason = "unsupported" | "hidden" | "aborted" | "failed";

export class VideoError extends Error {
  constructor(readonly reason: VideoErrorReason) {
    super(reason);
    this.name = "VideoError";
  }
}

/** Las familias que la página ya usa (`next/font` les pone nombres generados), cargadas antes de dibujar. */
async function pageFonts(): Promise<VideoFonts> {
  const style = getComputedStyle(document.documentElement);
  const family = (variable: string, fallback: string) => style.getPropertyValue(variable).trim() || fallback;
  const fonts = { display: family("--font-display", "system-ui, sans-serif"), data: family("--font-data", "ui-monospace, monospace") };
  // Sin la fuente se dibuja con la alternativa: no es motivo para no crear el video.
  await Promise.allSettled([document.fonts.load(`700 72px ${fonts.display}`), document.fonts.load(`400 30px ${fonts.data}`)]);
  return fonts;
}

export async function recordStoryboard(
  board: VideoStoryboard,
  options: { signal: AbortSignal; onProgress: (progress: number) => void },
): Promise<{ blob: Blob; extension: VideoExtension }> {
  const support = videoSupport();
  if (!support) throw new VideoError("unsupported");
  const canvas = document.createElement("canvas");
  canvas.width = VIDEO_SIZE.width;
  canvas.height = VIDEO_SIZE.height;
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) throw new VideoError("unsupported");
  const fonts = await pageFonts();
  if (options.signal.aborted) throw new VideoError("aborted");
  if (document.visibilityState === "hidden") throw new VideoError("hidden");
  const timeline = videoTimeline(board.scenes.length);
  drawVideoFrame(ctx, board, timeline, 0, fonts);

  const stream = canvas.captureStream(FPS);
  const recorder = new MediaRecorder(stream, { mimeType: support.mimeType, videoBitsPerSecond: BITS_PER_SECOND });
  const chunks: Blob[] = [];

  return new Promise((resolve, reject) => {
    let frame = 0;
    let failure: VideoError | null = null;
    const cleanup = () => {
      cancelAnimationFrame(frame);
      options.signal.removeEventListener("abort", onAbort);
      document.removeEventListener("visibilitychange", onVisibility);
      for (const track of stream.getTracks()) track.stop();
    };
    const fail = (reason: VideoErrorReason) => {
      if (failure) return;
      failure = new VideoError(reason);
      cleanup();
      if (recorder.state !== "inactive") recorder.stop();
      reject(failure);
    };
    const onAbort = () => fail("aborted");
    const onVisibility = () => {
      if (document.visibilityState === "hidden") fail("hidden");
    };
    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) chunks.push(event.data);
    };
    recorder.onerror = () => fail("failed");
    recorder.onstop = () => {
      if (failure) return;
      cleanup();
      const blob = new Blob(chunks, { type: support.mimeType.split(";")[0] });
      if (blob.size === 0) reject(new VideoError("failed"));
      else resolve({ blob, extension: support.extension });
    };
    options.signal.addEventListener("abort", onAbort);
    document.addEventListener("visibilitychange", onVisibility);

    const start = performance.now();
    let previous = start;
    const tick = () => {
      const now = performance.now();
      if (now - previous > MAX_FRAME_GAP_MS) return fail("hidden");
      previous = now;
      const elapsed = now - start;
      drawVideoFrame(ctx, board, timeline, Math.min(elapsed, timeline.durationMs), fonts);
      options.onProgress(Math.min(1, elapsed / timeline.durationMs));
      if (elapsed < timeline.durationMs) frame = requestAnimationFrame(tick);
      else recorder.stop();
    };
    recorder.start(1_000);
    frame = requestAnimationFrame(tick);
  });
}
