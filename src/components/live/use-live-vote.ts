"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { ApiError } from "@/lib/api/client";
import { voteDuel } from "@/lib/api/duels";
import type { Duel } from "@/lib/api/schemas/duels";
import type { DuelSide } from "@/lib/duels";
import type { LiveMatchView } from "@/services/live/live";

// Votar un cruce en vivo (openspec: redesign-live-page y add-versus-live): lo comparten la tarjeta de una eliminación y la fila de un «Canción por
// canción». El voto se ve enseguida y el refresco de la página trae lo demás.

/** Cuánto manda en pantalla el voto recién emitido sobre un refresco que no lo trae: uno pedido antes de votar puede llegar después. */
const LOCAL_VOTE_MS = 10_000;

/** El voto que la página todavía no trae; `null` cuando ya lo trae. */
export type OnLocalVote = (duelId: string, side: DuelSide | null) => void;

export function useLiveVote({ match, authenticated, onLocalVote }: { match: LiveMatchView; authenticated: boolean; onLocalVote?: OnLocalVote }) {
  const tDuel = useTranslations("duels");
  const router = useRouter();
  // El voto recién emitido, hasta que el refresco de la página trae el cruce al día.
  const [latest, setLatest] = useState<Duel | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [invite, setInvite] = useState<DuelSide | null>(null);
  const [pending, setPending] = useState(false);
  const pendingVote = useRef(false);
  const [announcement, setAnnouncement] = useState("");
  const votedAt = useRef(0);

  // Llegó un refresco: manda el servidor, salvo que sea anterior al voto.
  useEffect(() => {
    if (!latest) return;
    if (match.state === "open" && match.viewerSide !== latest.viewerSide && Date.now() - votedAt.current < LOCAL_VOTE_MS) return;
    setLatest(null);
    onLocalVote?.(match.duelId, null);
    // Solo al llegar el cruce: `latest` cambia al votar, y ahí todavía no hay nada que comparar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [match]);

  const open = match.state === "open" && latest?.window?.state !== "closed";
  const viewerSide = latest ? latest.viewerSide : match.viewerSide;
  const totalVotes = latest ? latest.totalVotes : match.totalVotes;
  const percentOf = (side: DuelSide): number | null =>
    latest ? (latest.results?.[side].percent ?? null) : match.sides.find((item) => item.side === side)!.percent;
  const nameOf = (side: DuelSide) => match.sides.find((item) => item.side === side)!.entry.name;

  async function vote(side: DuelSide) {
    if (!open || pendingVote.current || viewerSide === side) return;
    if (!authenticated) {
      setInvite(side);
      return;
    }
    pendingVote.current = true;
    setPending(true);
    setErrorCode(null);
    try {
      const { duel } = await voteDuel(match.duelId, side);
      votedAt.current = Date.now();
      setLatest(duel);
      onLocalVote?.(match.duelId, duel.viewerSide);
      if (duel.results) setAnnouncement(tDuel("announceVote", { name: nameOf(side), percent: duel.results[side].percent }));
      // Para que volver desde la página del duelo no muestre la versión de antes del voto.
      router.refresh();
    } catch (error) {
      const code = error instanceof ApiError ? error.code : "INTERNAL_ERROR";
      setErrorCode(code);
      // La votación cerró mientras miraba: el refresco trae lo que sigue.
      if (code === "DUEL_CLOSED") router.refresh();
    } finally {
      pendingVote.current = false;
      setPending(false);
    }
  }

  return { open, viewerSide, totalVotes, percentOf, nameOf, vote, pending, errorCode, invite: authenticated ? null : invite, announcement };
}

/** Qué cruces ya votó quien mira, contando los votos recién emitidos sin esperar el refresco. */
export function useVoted(matches: readonly LiveMatchView[]): { voted: boolean[]; onLocalVote: OnLocalVote } {
  const [local, setLocal] = useState<ReadonlyMap<string, DuelSide>>(new Map());
  const onLocalVote = useCallback((duelId: string, side: DuelSide | null) => {
    setLocal((current) => {
      const next = new Map(current);
      if (side) next.set(duelId, side);
      else next.delete(duelId);
      return next;
    });
  }, []);
  return { voted: matches.map((match) => (local.get(match.duelId) ?? match.viewerSide) !== null), onLocalVote };
}
