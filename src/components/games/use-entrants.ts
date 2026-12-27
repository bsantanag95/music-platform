"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { resolveGameEntrants, suggestGameEntrants } from "@/lib/api/games";
import type { GameEntrant, GameEntrantsRequest } from "@/lib/api/schemas/games";
import type { VersusMode } from "@/lib/brackets/versus";
import type { DuelEntityType } from "@/lib/duels";
import { GAME_ENTRANTS_MAX_IDS } from "@/lib/games/limits";
import { withDetails, type Entrant } from "./entrants";

// Datos de los participantes en las altas de juegos (openspec: redesign-game-creation-forms, D4, D5 y D9).

const SETTLE_MS = 120;
/** Un pedido que falla se intenta una vez más con el próximo cambio; después quedan las iniciales. */
const MAX_ATTEMPTS = 2;

/** Completa la imagen y la nota de los que faltan, todos en un pedido. Si falla, quedan sus iniciales. */
export function useEntrantDetails(entityType: DuelEntityType, entrants: readonly Entrant[]): Entrant[] {
  const [details, setDetails] = useState<ReadonlyMap<string, GameEntrant>>(() => new Map());
  const attempts = useRef(new Map<string, number>());
  const missing = entrants
    .filter((entrant) => !entrant.resolved && !details.has(entrant.id))
    .map((entrant) => entrant.id)
    .join(",");

  useEffect(() => {
    const tries = attempts.current;
    const ids = missing
      .split(",")
      .filter((id) => id && (tries.get(id) ?? 0) < MAX_ATTEMPTS)
      .slice(0, GAME_ENTRANTS_MAX_IDS);
    if (ids.length === 0) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      resolveGameEntrants({ entityType, ids }, controller.signal).then(
        (found) => {
          if (!controller.signal.aborted) setDetails((current) => new Map([...current, ...found.map((entrant) => [entrant.id, entrant] as const)]));
        },
        () => {
          if (!controller.signal.aborted) for (const id of ids) tries.set(id, (tries.get(id) ?? 0) + 1);
        },
      );
    }, SETTLE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [entityType, missing]);

  return useMemo(() => entrants.map((entrant) => withDetails(entrant, details.get(entrant.id))), [entrants, details]);
}

interface Loaded {
  key: string;
  /** `null`: falló. */
  entrants: GameEntrant[] | null;
}

const NONE: GameEntrant[] = [];

/** Con quién empezar, de lo que la persona valoró o marcó. Vacío mientras llega, si no hay nada o si falla. */
export function useEntrantSuggestions(entityType: DuelEntityType, enabled: boolean): GameEntrant[] {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    suggestGameEntrants(entityType, controller.signal).then(
      (entrants) => {
        if (!controller.signal.aborted) setLoaded({ key: entityType, entrants });
      },
      () => undefined,
    );
    return () => controller.abort();
  }, [entityType, enabled]);
  return enabled && loaded?.key === entityType ? (loaded.entrants ?? NONE) : NONE;
}

export interface Discography {
  /** `artist`: falta elegir de quién (o de qué disco). */
  status: "artist" | "loading" | "failed" | "ready";
  entrants: GameEntrant[];
  retry: () => void;
}

/** Los discos o canciones de un artista. La primera vez que alguien lo pide puede tardar: su discografía se trae en ese momento. */
export const useDiscography = (entityType: "release-group" | "recording", artistId: string | null) => useEntrantSource(artistId && { entityType, artistId });

/** Las canciones de un disco en su orden (openspec: add-versus-albums). También pueden traerse en ese momento. */
export const useAlbumSongs = (albumId: string | null) => useEntrantSource(albumId && { entityType: "recording", albumId });

/**
 * Con qué se arma un lado de «Canción por canción» (openspec: add-versus-artists, D4 y D5): las canciones del disco, los discos del artista o las canciones que
 * se proponen de él. Al editar, `saved` son las que ya compiten: de un artista se parte de esas y no de la propuesta.
 */
export function useVersusEntrants(mode: VersusMode, id: string | null, saved?: readonly string[]): Discography {
  let input: GameEntrantsRequest | null = null;
  if (id && mode === "albumSongs") input = { entityType: "recording", albumId: id };
  else if (id && mode === "artistSongs" && saved) input = { entityType: "recording", ids: [...saved], versus: true };
  else if (id) input = { entityType: mode === "artistAlbums" ? "release-group" : "recording", versusArtistId: id };
  return useEntrantSource(input);
}

function useEntrantSource(input: GameEntrantsRequest | null | ""): Discography {
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const request = input ? JSON.stringify(input) : null;
  const key = `${request}:${attempt}`;
  useEffect(() => {
    if (!request) return;
    const controller = new AbortController();
    resolveGameEntrants(JSON.parse(request) as GameEntrantsRequest, controller.signal).then(
      (entrants) => {
        if (!controller.signal.aborted) setLoaded({ key, entrants });
      },
      () => {
        if (!controller.signal.aborted) setLoaded({ key, entrants: null });
      },
    );
    return () => controller.abort();
  }, [request, key]);
  const current = request && loaded?.key === key ? loaded : null;
  return {
    status: !request ? "artist" : !current ? "loading" : current.entrants ? "ready" : "failed",
    entrants: current?.entrants ?? NONE,
    retry: () => setAttempt(attempt + 1),
  };
}
