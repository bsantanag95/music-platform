"use client";

import { useMemo, useState } from "react";
import type { GameEntrant } from "@/lib/api/schemas/games";
import { ratingKey } from "@/lib/brackets/seed";
import {
  arrangeSide,
  sharedSongs,
  swapSongs,
  VERSUS_MIN,
  VERSUS_ARRANGEMENTS,
  VERSUS_SIDES,
  versusLimit,
  versusOutReason,
  versusSeeds,
  withoutEps,
  otherSide,
  type VersusArrangement,
  type VersusMode,
  type VersusOutReason,
  type VersusSide,
  type VersusSong,
} from "@/lib/brackets/versus";
import { useVersusEntrants, type Discography } from "./use-entrants";

// Armar los cruces de «Canción por canción» (openspec: add-versus-albums, D5 y D6; add-versus-artists, D4 a D6): qué canciones o discos compiten, cuántos cruces hay y quién va contra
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

/** Entre canciones de una discografía el orden no dice nada. */
const arrangementsOf = (mode: VersusMode) => (mode === "artistSongs" ? VERSUS_ARRANGEMENTS.filter((value) => value !== "order") : VERSUS_ARRANGEMENTS);

interface Settings {
  mode: VersusMode;
  wanted: number | null;
  arrangement: VersusArrangement | null;
}

/** `ids`: los dos discos o artistas. `initial`: los cruces ya guardados, al editarlos. */
export function useVersusDraft(mode: VersusMode, ids: Record<VersusSide, string | null>, initial?: Lanes) {
  const sources = { a: useVersusEntrants(mode, ids.a, initial?.a), b: useVersusEntrants(mode, ids.b, initial?.b) };
  /** Canciones agregadas desde los discos de un artista, por artista. */
  const [added, setAdded] = useState<ReadonlyMap<string, GameEntrant[]>>(new Map());
  /** Lo que se marcó o desmarcó contra la propuesta, por lado: cambiar de rival y volver no lo pierde. */
  const [flipped, setFlipped] = useState<ReadonlySet<string>>(new Set());
  const [chosen, setChosen] = useState<Settings | null>(null);
  // Cada modo empieza con lo suyo: lo elegido en uno no pasa al otro.
  const settings: Settings = chosen?.mode === mode ? chosen : { mode, wanted: initial ? initial.a.length : null, arrangement: initial ? null : arrangementsOf(mode)[0]! };
  const { wanted, arrangement } = settings;
  const [seed, setSeed] = useState(1);
  const pair = `${mode}:${ids.a}:${ids.b}`;
  /** Los cruces cambiados a mano; valen para este par y este modo. */
  const [manual, setManual] = useState<{ pair: string; lanes: Lanes } | null>(initial ? { pair, lanes: initial } : null);

  const inBoth = useMemo(() => sharedSongs(sources.a.entrants, sources.b.entrants), [sources.a.entrants, sources.b.entrants]);
  /** De dos discos, la que está en ambos; de dos artistas, lo que tiene crédito del otro. */
  const isShared = (side: VersusSide, entrant: GameEntrant) => (mode === "albumSongs" ? inBoth.has(entrant.id) : Boolean(entrant.artistIds?.includes(ids[otherSide(side)] ?? "")));

  const pools = { a: poolOf("a"), b: poolOf("b") };
  function poolOf(side: VersusSide): DraftSong[] {
    const base = sources[side].entrants;
    const extra = mode === "artistSongs" ? (added.get(ids[side] ?? "") ?? []).filter((entrant) => !base.some((known) => known.id === entrant.id)) : [];
    const proposedDiscs = mode === "artistAlbums" ? withoutEps(base.filter((entrant) => !isShared(side, entrant))) : [];
    return [...base, ...extra].map((entrant) => {
      const song = toSong(entrant);
      // Un disco se vota entero: ni su nombre ni su largo lo dejan fuera; ser un EP, sí.
      const reason = isShared(side, entrant) ? "shared" : mode === "artistAlbums" ? (proposedDiscs.includes(entrant) ? null : "ep") : versusOutReason(song);
      const proposed = reason === null || extra.includes(entrant) || Boolean(initial?.[side].includes(song.id));
      return { ...song, reason, included: reason !== "shared" && proposed !== flipped.has(`${ids[side]}:${song.id}`) };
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

  function toggle(side: VersusSide, id: string) {
    const key = `${ids[side]}:${id}`;
    const next = new Set(flipped);
    if (!next.delete(key)) next.add(key);
    setFlipped(next);
  }

  return {
    mode,
    a: sideOf("a"),
    b: sideOf("b"),
    limit,
    crossings,
    /** `null` si se cambiaron a mano. */
    arrangement: own ? null : arrangement,
    ready: VERSUS_SIDES.every((side) => sources[side].status === "ready") && limit >= VERSUS_MIN,
    targetIds: versusSeeds(lanes.a, lanes.b, crossings),
    arrangements: arrangementsOf(mode),
    toggle,
    isShared,
    /** Marca o desmarca una canción encontrada en un disco del artista. */
    pick(side: VersusSide, entrant: GameEntrant) {
      const artistId = ids[side];
      if (!artistId) return;
      if (pools[side].some((song) => song.id === entrant.id)) return toggle(side, entrant.id);
      setAdded(new Map(added).set(artistId, [...(added.get(artistId) ?? []), entrant]));
    },
    /** En el máximo, sigue al máximo aunque después compitan más. */
    setCrossings: (count: number) => setChosen({ ...settings, wanted: count >= limit ? null : Math.max(VERSUS_MIN, count) }),
    arrange(next: VersusArrangement) {
      setManual(null);
      setChosen({ ...settings, arrangement: next });
      if (next === "random") setSeed(seed + 1);
    },
    swap: (side: VersusSide, first: number, second: number) => setManual({ pair, lanes: { ...lanes, [side]: swapSongs(lanes[side], first, second) } }),
  };
}

export type VersusDraftState = ReturnType<typeof useVersusDraft>;
