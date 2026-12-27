"use client";

import { useEffect, useRef, useState } from "react";
import { publishOfficialBracket, resetBracketPicks, setBracketParticipants, setBracketPicks, setBracketSeeds, updateBracket, withdrawOfficialBracket } from "@/lib/api/laminas";
import { useRouter } from "@/i18n/navigation";
import type { BracketDetail, BracketPick } from "@/lib/api/schemas/laminas";
import { versusState, type VersusSide } from "@/lib/brackets/versus";
import { applyPick, bracketChampion, bracketRounds, nextOpenMatch, ratingKey, resolveByRatings, resolveRound, seedIndex, type BracketMatch } from "@/lib/brackets/seed";

// Estado de un cuadro propio, compartido por su página y la pantalla de juego (openspec: redesign-bracket-play, design D1). Cada elección se
// ve al instante con las reglas puras de `src/lib/brackets/seed.ts` y se guarda sola; si el servidor la rechaza, vuelve atrás.

/** Una elección que borra otras posteriores espera la confirmación. */
export interface PendingChange {
  match: BracketMatch;
  winner: string;
  automatic: boolean;
  removed: number;
}

/**
 * Lo último guardado que el router todavía no trajo. Salir de la página antes de que llegue el refresco deja en su caché el cuadro de
 * antes de jugar: «Atrás» lo volvería a montar así. Solo se escribe en el navegador.
 */
const unsynced = new Map<string, BracketDetail>();

/**
 * Un cuadro que no está en la base (openspec: add-anonymous-tournament-play): quien juega sin sesión. Cada elección se aplica igual, con las
 * reglas puras, y en vez de ir al servidor se entrega aquí (que la guarda en el navegador). Solo se juega: no hay siembra, audiencia ni enlaces.
 */
export interface LocalBracketStore {
  /** `tieSide`: con quién se quedó en un empate de «Canción por canción». */
  save: (picks: BracketDetail["picks"], tieSide: VersusSide | null) => void;
}

export function useBracketGame(initial: BracketDetail, local?: LocalBracketStore) {
  const router = useRouter();
  const [bracket, setBracket] = useState(() => unsynced.get(initial.id) ?? initial);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  // Si se montó con lo guardado y no con lo del router, lo pide de nuevo; cuando llega (`initial` cambia), deja de hacer falta.
  const loaded = useRef(initial);
  useEffect(() => {
    if (loaded.current !== initial) {
      loaded.current = initial;
      unsynced.delete(initial.id);
    } else if (unsynced.has(initial.id)) {
      router.refresh();
    }
  }, [initial, router]);

  const { layout } = bracket;
  const ids = bracket.items.map((item) => item.id);
  const byId = new Map(bracket.items.map((item) => [item.id, item]));
  const rounds = bracketRounds(ids, bracket.picks, layout);
  const scoreOf = (id: string) => ratingKey(byId.get(id)?.score ?? null);

  /** Corre una escritura; `true` si el servidor la aceptó. */
  async function run(request: () => Promise<BracketDetail>, optimistic?: BracketDetail): Promise<boolean> {
    const previous = bracket;
    if (optimistic) setBracket(optimistic);
    setFailed(false);
    setBusy(true);
    try {
      const saved = await request();
      unsynced.set(saved.id, saved);
      setBracket(saved);
      return true;
    } catch {
      setBracket(previous);
      setFailed(true);
      return false;
    } finally {
      setBusy(false);
    }
  }

  /** El cuadro con otras elecciones; en «Canción por canción», el desempate se cae solo si ya no hay empate. */
  function withPicks(picks: BracketDetail["picks"], tieSide = bracket.versus?.tieSide ?? null): BracketDetail {
    return { ...bracket, picks, versus: bracket.versus && { ...bracket.versus, tieSide: versusState(ids, picks, tieSide).tieSide } };
  }

  function save(picks: BracketPick[]): Promise<boolean> {
    const live = picks.reduce((current, pick) => applyPick(ids, current, pick, layout)?.picks ?? current, bracket.picks as { round: number; slot: number; winner: string }[]);
    const origin = new Map([...bracket.picks, ...picks].map((pick) => [`${pick.round}:${pick.slot}`, pick.automatic ?? false]));
    const optimistic = withPicks(live.map(({ round, slot, winner }) => ({ round, slot, winner, automatic: origin.get(`${round}:${slot}`) ?? false })));
    if (local) {
      setBracket(optimistic);
      local.save(optimistic.picks, optimistic.versus?.tieSide ?? null);
      return Promise.resolve(true);
    }
    return run(() => setBracketPicks(bracket.id, picks), optimistic);
  }

  return {
    bracket,
    byId,
    rounds,
    open: nextOpenMatch(rounds),
    champion: bracketChampion(rounds),
    busy,
    failed,
    clearFailed: () => setFailed(false),
    nameOf: (id: string) => byId.get(id)?.target.title ?? "",

    /** Cuántas elecciones posteriores borraría esta. */
    removedBy: (match: BracketMatch, winner: string) =>
      applyPick(ids, bracket.picks, { round: match.round, slot: match.slot, winner }, layout)?.removed.length ?? 0,

    /** `automatic` si sale de «Resolver por mis notas» o «No conozco a ninguno»: avanza el cuadro pero no cuenta como voto del torneo. */
    pick: (match: BracketMatch, winner: string, automatic = false) => save([{ round: match.round, slot: match.slot, winner, automatic }]),

    /** Con quién se queda la persona en un empate de «Canción por canción». */
    answerTie: (side: VersusSide): Promise<boolean> => {
      const optimistic = withPicks(bracket.picks, side);
      if (!local) return run(() => setBracketPicks(bracket.id, [], side), optimistic);
      setBracket(optimistic);
      local.save(optimistic.picks, side);
      return Promise.resolve(true);
    },

    /** Si ya es la elección guardada, hecha a mano: volver a tocarla no guarda nada. */
    alreadyPicked: (match: BracketMatch, winner: string) =>
      bracket.picks.some((pick) => pick.round === match.round && pick.slot === match.slot && pick.winner === winner && !pick.automatic),

    /** Quién gana por las notas del dueño y, sin ellas, por la siembra. */
    byRatings: (match: BracketMatch) => resolveByRatings(match.a!, match.b!, scoreOf, seedIndex(ids)),

    /** Resuelve por notas lo que falta de una ronda, o de una parte de ella (un grupo). */
    resolveMany(round: number, only: (match: BracketMatch) => boolean): Promise<boolean> {
      const picks = resolveRound(ids, bracket.picks, round, scoreOf, layout, only).map((pick) => ({ ...pick, automatic: true }));
      return picks.length > 0 ? save(picks) : Promise.resolve(true);
    },

    reset: (): Promise<boolean> => {
      if (!local) return run(() => resetBracketPicks(bracket.id));
      setBracket(withPicks([]));
      local.save([], null);
      return Promise.resolve(true);
    },
    saveSeeds: (order: string[]) => run(() => setBracketSeeds(bracket.id, order)),
    /** Los participantes nuevos (ids del catálogo) en orden de siembra, antes de jugar. */
    saveParticipants: (targetIds: string[]) => run(() => setBracketParticipants(bracket.id, targetIds)),
    saveAudience: (audience: BracketDetail["audience"]) => run(() => updateBracket(bracket.id, { audience })),
    /** Torneo oficial: publicarlo y retirarlo tienen su propia acción (add-official-tournaments). */
    publishOfficial: () => run(() => publishOfficialBracket(bracket.id)),
    withdrawOfficial: () => run(() => withdrawOfficialBracket(bracket.id)),
    /** El enlace «Escuchar» de un participante, que se guarda aparte (`ListenLinksEditor`). */
    setListen: (targetId: string, listen: BracketDetail["items"][number]["listen"]) => {
      const next: BracketDetail = { ...bracket, items: bracket.items.map((item) => (item.target.id === targetId ? { ...item, listen } : item)) };
      unsynced.set(next.id, next);
      setBracket(next);
    },
    /** La hoja de compartir lo hizo público con su propio gesto. */
    markPublic: () => {
      const next: BracketDetail = { ...bracket, audience: "public" };
      unsynced.set(next.id, next);
      setBracket(next);
    },
  };
}

export type BracketGame = ReturnType<typeof useBracketGame>;
