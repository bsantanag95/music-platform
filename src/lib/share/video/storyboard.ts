// Guion del video corto de un cuadro (openspec add-tournaments-phase6, spec share-video, ADR 0086 D8). El servidor arma los textos
// con la misma visibilidad que la imagen; el navegador los dibuja (`draw.ts`) y graba (`record.ts`). Solo texto, como la Lámina del
// cuadro (T11). Aquí viven las partes puras: qué escenas hay y cuánto dura cada una.

import type { BracketMatch } from "@/lib/brackets/seed";

/** Desde esta cantidad de cruces la escena muestra solo quiénes avanzan: los dos nombres de cada cruce no se leerían. */
const MAX_SHOWN_MATCHES = 8;

export interface VideoMatch {
  a: string;
  b: string;
  winner: "a" | "b";
}

export type VideoScene =
  | { type: "matches"; label: string; matches: VideoMatch[] }
  /** Quiénes avanzan: rondas con muchos cruces y los clasificados de la fase de grupos. */
  | { type: "names"; label: string; names: string[] };

export interface VideoStoryboard {
  kicker: string;
  title: string;
  byline: string;
  champion: string;
  championLabel: string;
  appName: string;
  domain: string;
  scenes: VideoScene[];
}

/**
 * Escenas de un cuadro terminado, de la primera ronda a la final; `null` si todavía no tiene campeón. `rounds` son las de
 * `bracketRounds` (en grupos, la ronda 0 se resume en sus clasificados). `labelOf` recibe los participantes de la ronda, o `groups`.
 */
export function bracketScenes(
  rounds: readonly BracketMatch[][],
  nameOf: (id: string) => string | null,
  labelOf: (stage: number | "groups") => string,
): { champion: string; scenes: VideoScene[] } | null {
  const knockout = rounds.filter((matches) => (matches[0]?.round ?? 0) >= 1);
  const championId = knockout.at(-1)?.[0]?.winner;
  const champion = championId ? nameOf(championId) : null;
  if (!champion) return null;
  const scenes: VideoScene[] = [];
  if (knockout.length < rounds.length) {
    const names = knockout[0]!.flatMap((match) => [match.a, match.b]).flatMap((id) => (id ? (nameOf(id) ?? []) : []));
    scenes.push({ type: "names", label: labelOf("groups"), names });
  }
  for (const matches of knockout) {
    const label = labelOf(matches.length * 2);
    if (matches.length > MAX_SHOWN_MATCHES) {
      scenes.push({ type: "names", label, names: matches.flatMap((match) => (match.winner ? (nameOf(match.winner) ?? []) : [])) });
      continue;
    }
    scenes.push({
      type: "matches",
      label,
      matches: matches.flatMap((match): VideoMatch[] => {
        const a = match.a ? nameOf(match.a) : null;
        const b = match.b ? nameOf(match.b) : null;
        return a && b && match.winner ? [{ a, b, winner: match.winner === match.a ? "a" : "b" }] : [];
      }),
    });
  }
  return { champion, scenes };
}

const INTRO_MS = 1_400;
const CHAMPION_MS = 2_600;
const SCENES_MS = 6_000;
const SCENE_MIN_MS = 1_000;
const SCENE_MAX_MS = 2_000;

export type TimelineSegment = { kind: "intro" | "scene" | "champion"; scene: number; start: number; end: number };

/** Reparto del tiempo: título, una escena por ronda y el campeón; de unos 8 a unos 11 segundos según las rondas. */
export function videoTimeline(sceneCount: number): { segments: TimelineSegment[]; durationMs: number } {
  const each = Math.min(SCENE_MAX_MS, Math.max(SCENE_MIN_MS, SCENES_MS / Math.max(sceneCount, 1)));
  const segments: TimelineSegment[] = [{ kind: "intro", scene: -1, start: 0, end: INTRO_MS }];
  for (let scene = 0; scene < sceneCount; scene += 1) {
    const start = INTRO_MS + scene * each;
    segments.push({ kind: "scene", scene, start, end: start + each });
  }
  const start = INTRO_MS + sceneCount * each;
  segments.push({ kind: "champion", scene: -1, start, end: start + CHAMPION_MS });
  return { segments, durationMs: start + CHAMPION_MS };
}

/** El tramo de un instante y su avance de 0 a 1; pasado el final, el último tramo completo. */
export function segmentAt(segments: readonly TimelineSegment[], timeMs: number): { segment: TimelineSegment; progress: number } {
  const segment = segments.find((item) => timeMs < item.end) ?? segments.at(-1)!;
  const progress = (timeMs - segment.start) / (segment.end - segment.start);
  return { segment, progress: Math.min(1, Math.max(0, progress)) };
}
