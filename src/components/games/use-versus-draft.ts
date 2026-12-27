"use client";

import { useMemo, useState } from "react";
import type { GameEntrant } from "@/lib/api/schemas/games";
import { ratingKey } from "@/lib/brackets/seed";
import {
  arrangeSide,
  sharedSongs,
  swapSongs,
  VERSUS_MIN,
  VERSUS_SIDES,
  versusLimit,
  versusOutReason,
  versusSeeds,
  type VersusArrangement,
  type VersusOutReason,
  type VersusSide,
  type VersusSong,
} from "@/lib/brackets/versus";
import { useAlbumSongs, type Discography } from "./use-entrants";

// Armar los cruces de «Canción por canción» (openspec: add-versus-albums, D5 y D6): qué canciones compiten, cuántos cruces hay y quién va contra
// quién. Lo comparten el alta y la edición antes de jugar. Las reglas son puras (`src/lib/brackets/versus.ts`); aquí solo vive lo que se eligió.

export interface DraftSong extends VersusSong {
  /** Por qué se propuso fuera; se sigue diciendo aunque se incluya. */
  reason: VersusOutReason | null;
  /** Compite. */
  included: boolean;
}

export interface DraftSide {
  status: Discography["status"];
  retry: () => void;
  songs: DraftSong[];
  included: number;
  /** Las que compiten, en orden de cruce; las que pasan de `crossings` quedan sin rival. */
  lane: string[];
}

type Lanes = Record<VersusSide, string[]>;

/** Mulberry32: el azar se repite con la misma semilla, para que los cruces no cambien solos mientras se edita. */
function seededRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4_294_967_296;
  };
}

const toSong = (entrant: GameEntrant): VersusSong => ({
  id: entrant.id,
  title: entrant.title,
  durationSec: entrant.durationSec ?? null,
  own: ratingKey(entrant.score),
  house: entrant.house ?? null,
});

/** `initial`: los cruces ya guardados, al editarlos. */
export function useVersusDraft(albumIds: Record<VersusSide, string | null>, initial?: Lanes) {
  const sources = { a: useAlbumSongs(albumIds.a), b: useAlbumSongs(albumIds.b) };
  /** Canciones a las que se les cambió la propuesta, por disco: cambiar de rival y volver no lo pierde. */
  const [flipped, setFlipped] = useState<ReadonlySet<string>>(new Set());
  const [wanted, setWanted] = useState<number | null>(initial ? initial.a.length : null);
  const [arrangement, setArrangement] = useState<VersusArrangement | null>(initial ? null : "order");
  const [seed, setSeed] = useState(1);
  const pair = `${albumIds.a}:${albumIds.b}`;
  /** Los cruces cambiados a mano; valen para este par de discos. */
  const [manual, setManual] = useState<{ pair: string; lanes: Lanes } | null>(initial ? { pair, lanes: initial } : null);

  const shared = useMemo(() => sharedSongs(sources.a.entrants, sources.b.entrants), [sources.a.entrants, sources.b.entrants]);

  const pools = { a: poolOf("a"), b: poolOf("b") };
  function poolOf(side: VersusSide): DraftSong[] {
    return sources[side].entrants.map((entrant) => {
      const song = toSong(entrant);
      const reason = shared.has(song.id) ? "shared" : versusOutReason(song);
      const proposed = reason === null || Boolean(initial?.[side].includes(song.id));
      return { ...song, reason, included: reason !== "shared" && proposed !== flipped.has(`${albumIds[side]}:${song.id}`) };
    });
  }

  const own = manual?.pair === pair ? manual.lanes : null;
  const lanes: Lanes = { a: laneOf("a"), b: laneOf("b") };
  function laneOf(side: VersusSide): string[] {
    const playing = pools[side].filter((song) => song.included);
    if (own) {
      // Lo cambiado a mano se conserva: sale la que ya no compite y la que vuelve entra al final.
      const ids = new Set(playing.map((song) => song.id));
      const kept = own[side].filter((id) => ids.has(id));
      return [...kept, ...playing.flatMap((song) => (kept.includes(song.id) ? [] : [song.id]))];
    }
    return arrangeSide(playing, arrangement ?? "order", seededRandom(seed * 2 + (side === "a" ? 0 : 1)));
  }

  const limit = versusLimit(lanes.a.length, lanes.b.length);
  const crossings = Math.min(wanted ?? limit, limit);
  const sideOf = (side: VersusSide): DraftSide => ({ status: sources[side].status, retry: sources[side].retry, songs: pools[side], included: lanes[side].length, lane: lanes[side] });

  return {
    a: sideOf("a"),
    b: sideOf("b"),
    limit,
    crossings,
    /** `null` si se cambiaron a mano. */
    arrangement: own ? null : arrangement,
    ready: VERSUS_SIDES.every((side) => sources[side].status === "ready") && limit >= VERSUS_MIN,
    targetIds: versusSeeds(lanes.a, lanes.b, crossings),
    toggle(side: VersusSide, id: string) {
      const key = `${albumIds[side]}:${id}`;
      const next = new Set(flipped);
      if (!next.delete(key)) next.add(key);
      setFlipped(next);
    },
    /** En el máximo, sigue al máximo aunque después compitan más. */
    setCrossings: (count: number) => setWanted(count >= limit ? null : Math.max(VERSUS_MIN, count)),
    arrange(next: VersusArrangement) {
      setManual(null);
      setArrangement(next);
      if (next === "random") setSeed(seed + 1);
    },
    swap: (side: VersusSide, first: number, second: number) => setManual({ pair, lanes: { ...lanes, [side]: swapSongs(lanes[side], first, second) } }),
  };
}

export type VersusDraftState = ReturnType<typeof useVersusDraft>;
