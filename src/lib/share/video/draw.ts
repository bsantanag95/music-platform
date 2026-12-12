// Dibujo de un fotograma del video del cuadro en un canvas 2D (openspec add-tournaments-phase6). Colores de la marca
// (`brand-tokens.ts`, los mismos de las imágenes) y las fuentes que ya cargó la página. El contenido queda en la zona que TikTok e
// Instagram dejan libre: nada importante en el borde de abajo ni pegado a la derecha.

import { BRAND_COLORS, BRAND_MONOGRAM } from "@/lib/share/brand-tokens";
import { segmentAt, type TimelineSegment, type VideoMatch, type VideoStoryboard } from "./storyboard";

export const VIDEO_SIZE = { width: 1080, height: 1920 } as const;

export interface VideoFonts {
  display: string;
  data: string;
}

const LEFT = 80;
const RIGHT = 960;
const WIDTH = RIGHT - LEFT;
const CONTENT_TOP = 520;
const CONTENT_BOTTOM = 1500;
const GAP = 20;

const clamp = (value: number) => Math.min(1, Math.max(0, value));
/** Desaceleración suave al llegar. */
const easeOut = (value: number) => 1 - (1 - clamp(value)) ** 4;

/** Recorta con puntos suspensivos hasta que entra en `max`. */
export function fitText(ctx: Pick<CanvasRenderingContext2D, "measureText">, text: string, max: number): string {
  if (ctx.measureText(text).width <= max) return text;
  const chars = Array.from(text);
  while (chars.length > 1 && ctx.measureText(`${chars.join("").trimEnd()}…`).width > max) chars.pop();
  return `${chars.join("").trimEnd()}…`;
}

/** Parte en hasta `maxLines` líneas por palabras; la última se recorta si no entra. */
export function wrapText(ctx: Pick<CanvasRenderingContext2D, "measureText">, text: string, max: number, maxLines: number): string[] {
  const lines: string[] = [];
  let current = "";
  for (const word of text.split(/\s+/u).filter(Boolean)) {
    const next = current ? `${current} ${word}` : word;
    if (current && lines.length < maxLines - 1 && ctx.measureText(next).width > max) {
      lines.push(current);
      current = word;
    } else current = next;
  }
  if (current) lines.push(current);
  return lines.map((line) => fitText(ctx, line, max));
}

function chrome(ctx: CanvasRenderingContext2D, board: VideoStoryboard, fonts: VideoFonts, overall: number) {
  ctx.fillStyle = BRAND_COLORS.ink;
  ctx.fillRect(0, 0, VIDEO_SIZE.width, VIDEO_SIZE.height);
  // Firma: marca y dirección escritas siempre, porque en TikTok no hay enlaces.
  ctx.fillStyle = BRAND_COLORS.amber;
  ctx.beginPath();
  ctx.roundRect(LEFT, 170, 72, 72, 14);
  ctx.fill();
  ctx.fillStyle = BRAND_COLORS.ink;
  ctx.font = `700 44px ${fonts.display}`;
  ctx.textAlign = "center";
  ctx.fillText(BRAND_MONOGRAM, LEFT + 36, 222);
  ctx.textAlign = "left";
  ctx.fillStyle = BRAND_COLORS.paper;
  ctx.font = `700 38px ${fonts.display}`;
  ctx.fillText(fitText(ctx, board.appName, WIDTH - 100), LEFT + 96, 202);
  ctx.fillStyle = BRAND_COLORS.paperMuted;
  ctx.font = `400 28px ${fonts.data}`;
  ctx.fillText(fitText(ctx, board.domain, WIDTH - 100), LEFT + 96, 240);
  ctx.fillStyle = BRAND_COLORS.inkBorder;
  ctx.fillRect(LEFT, 290, WIDTH, 4);
  ctx.fillStyle = BRAND_COLORS.amber;
  ctx.fillRect(LEFT, 290, WIDTH * clamp(overall), 4);
}

function drawIntro(ctx: CanvasRenderingContext2D, board: VideoStoryboard, fonts: VideoFonts, progress: number) {
  const enter = easeOut(progress / 0.35);
  ctx.globalAlpha = enter;
  const y = 820 + (1 - enter) * 40;
  ctx.fillStyle = BRAND_COLORS.amber;
  ctx.font = `400 34px ${fonts.data}`;
  ctx.fillText(board.kicker.toLocaleUpperCase(), LEFT, y - 110);
  ctx.fillStyle = BRAND_COLORS.paper;
  ctx.font = `700 96px ${fonts.display}`;
  const lines = wrapText(ctx, board.title, WIDTH, 4);
  lines.forEach((line, index) => ctx.fillText(line, LEFT, y + index * 106));
  ctx.fillStyle = BRAND_COLORS.paperMuted;
  ctx.font = `400 34px ${fonts.data}`;
  ctx.fillText(fitText(ctx, board.byline, WIDTH), LEFT, y + lines.length * 106 + 10);
  ctx.globalAlpha = 1;
}

function sceneHeading(ctx: CanvasRenderingContext2D, board: VideoStoryboard, fonts: VideoFonts, label: string) {
  ctx.fillStyle = BRAND_COLORS.paperMuted;
  ctx.font = `400 30px ${fonts.data}`;
  ctx.fillText(fitText(ctx, board.title, WIDTH), LEFT, 372);
  ctx.fillStyle = BRAND_COLORS.paper;
  ctx.font = `700 72px ${fonts.display}`;
  ctx.fillText(fitText(ctx, label, WIDTH), LEFT, 456);
}

/** Un nombre del cruce: normal hasta decidirse; después en ámbar si gana o atenuado si cae. */
function drawName(ctx: CanvasRenderingContext2D, name: string, x: number, y: number, max: number, won: boolean, decided: number, alpha: number) {
  const text = fitText(ctx, name, max);
  ctx.globalAlpha = alpha * (won ? 1 : 1 - decided * 0.65);
  ctx.fillStyle = BRAND_COLORS.paper;
  ctx.fillText(text, x, y);
  if (won && decided > 0) {
    ctx.globalAlpha = alpha * decided;
    ctx.fillStyle = BRAND_COLORS.amber;
    ctx.fillText(text, x, y);
  }
}

function drawMatches(ctx: CanvasRenderingContext2D, matches: readonly VideoMatch[], fonts: VideoFonts, progress: number) {
  const height = Math.min(280, (CONTENT_BOTTOM - CONTENT_TOP - GAP * (matches.length - 1)) / matches.length);
  const stacked = height >= 180;
  const size = stacked ? Math.min(64, height * 0.24) : 34;
  matches.forEach((match, index) => {
    // Los cruces entran y se deciden uno detrás de otro; todos quedan decididos antes de que termine la escena.
    const offset = (index / matches.length) * 0.25;
    const alpha = easeOut((progress - offset * 0.5) / 0.2);
    const decided = easeOut((progress - 0.35 - offset) / 0.15);
    const y = CONTENT_TOP + index * (height + GAP);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = BRAND_COLORS.inkSurface;
    ctx.beginPath();
    ctx.roundRect(LEFT, y, WIDTH, height, 18);
    ctx.fill();
    ctx.font = `700 ${size}px ${fonts.display}`;
    if (stacked) {
      drawName(ctx, match.a, LEFT + 36, y + height * 0.36 + size * 0.2, WIDTH - 72, match.winner === "a", decided, alpha);
      drawName(ctx, match.b, LEFT + 36, y + height * 0.74 + size * 0.2, WIDTH - 72, match.winner === "b", decided, alpha);
    } else {
      const half = WIDTH / 2 - 40;
      const baseline = y + height / 2 + size * 0.35;
      drawName(ctx, match.a, LEFT + 28, baseline, half - 16, match.winner === "a", decided, alpha);
      drawName(ctx, match.b, LEFT + WIDTH / 2 + 12, baseline, half - 16, match.winner === "b", decided, alpha);
    }
    ctx.globalAlpha = 1;
  });
}

function drawNames(ctx: CanvasRenderingContext2D, names: readonly string[], fonts: VideoFonts, progress: number) {
  const columns = names.length > 8 ? 2 : 1;
  const rows = Math.ceil(names.length / columns);
  const height = Math.min(120, (CONTENT_BOTTOM - CONTENT_TOP) / rows);
  const size = Math.min(56, height * 0.6);
  const width = WIDTH / columns;
  ctx.font = `700 ${size}px ${fonts.display}`;
  ctx.fillStyle = BRAND_COLORS.paper;
  names.forEach((name, index) => {
    ctx.globalAlpha = easeOut((progress - (index / names.length) * 0.5) / 0.2);
    const x = LEFT + Math.floor(index / rows) * width;
    ctx.fillText(fitText(ctx, name, width - 24), x, CONTENT_TOP + (index % rows) * height + size);
  });
  ctx.globalAlpha = 1;
}

function drawChampion(ctx: CanvasRenderingContext2D, board: VideoStoryboard, fonts: VideoFonts, progress: number) {
  const enter = easeOut(progress / 0.3);
  ctx.globalAlpha = enter;
  ctx.fillStyle = BRAND_COLORS.paperMuted;
  ctx.font = `400 40px ${fonts.data}`;
  ctx.fillText(board.championLabel.toLocaleUpperCase(), LEFT, 700);
  ctx.fillStyle = BRAND_COLORS.amber;
  ctx.font = `700 132px ${fonts.display}`;
  const lines = wrapText(ctx, board.champion, WIDTH, 4);
  lines.forEach((line, index) => ctx.fillText(line, LEFT, 860 + index * 142 + (1 - enter) * 60));
  ctx.globalAlpha = easeOut((progress - 0.25) / 0.25);
  ctx.fillStyle = BRAND_COLORS.paper;
  ctx.font = `700 44px ${fonts.display}`;
  const below = 860 + lines.length * 142;
  ctx.fillText(fitText(ctx, board.title, WIDTH), LEFT, below);
  ctx.fillStyle = BRAND_COLORS.paperMuted;
  ctx.font = `400 34px ${fonts.data}`;
  ctx.fillText(fitText(ctx, board.byline, WIDTH), LEFT, below + 56);
  ctx.globalAlpha = 1;
}

/** Dibuja el instante `timeMs` del video. */
export function drawVideoFrame(
  ctx: CanvasRenderingContext2D,
  board: VideoStoryboard,
  timeline: { segments: readonly TimelineSegment[]; durationMs: number },
  timeMs: number,
  fonts: VideoFonts,
): void {
  ctx.textBaseline = "alphabetic";
  chrome(ctx, board, fonts, timeMs / timeline.durationMs);
  const { segment, progress } = segmentAt(timeline.segments, timeMs);
  if (segment.kind === "intro") return drawIntro(ctx, board, fonts, progress);
  if (segment.kind === "champion") return drawChampion(ctx, board, fonts, progress);
  const scene = board.scenes[segment.scene]!;
  sceneHeading(ctx, board, fonts, scene.label);
  if (scene.type === "matches") drawMatches(ctx, scene.matches, fonts, progress);
  else drawNames(ctx, scene.names, fonts, progress);
}
