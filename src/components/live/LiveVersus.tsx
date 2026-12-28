"use client";

import { useRef, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { VoteInvite } from "@/components/duels/DuelCard";
import { VersusRow, VersusScore, type VersusSidesView } from "@/components/laminas/VersusRows";
import { VERSUS_SIDES, type VersusSide } from "@/lib/brackets/versus";
import type { DuelSide } from "@/lib/duels";
import { nextUnvoted } from "@/lib/live/view";
import type { LiveMatchView } from "@/services/live/live";
import { crossingPair, SuspiciousNote } from "./live-versus-parts";
import { useLiveVote, useVoted, type OnLocalVote } from "./use-live-vote";

// «Canción por canción» en vivo mientras no cierra (openspec: add-versus-live, spec live-tournament-page; propuesta B «Dos listas»): el marcador tapado,
// un cruce por fila para votar y, fijo abajo, cuántos faltan. El reparto de un cruce aparece al votarlo; el marcador, al cierre.

const sideIndex = (side: VersusSide) => (side === "a" ? 0 : 1);

function Crossing({ match, sides, authenticated, onLocalVote }: { match: LiveMatchView; sides: VersusSidesView; authenticated: boolean; onLocalVote: OnLocalVote }) {
  const t = useTranslations("duels.live");
  const tErrors = useTranslations("errors");
  const { open, viewerSide, percentOf, nameOf, vote, pending, errorCode, invite, announcement } = useLiveVote({ match, authenticated, onLocalVote });
  // El lado del duelo que se vota no es el del marcador: su par se guarda en forma canónica.
  const duelSide = (side: VersusSide): DuelSide => match.sides[sideIndex(side)]!.side;
  const [a, b] = VERSUS_SIDES.map((side) => percentOf(duelSide(side)));
  return (
    <VersusRow
      sides={sides}
      slot={match.slot}
      pair={crossingPair(match)}
      choice={VERSUS_SIDES.find((side) => duelSide(side) === viewerSide) ?? null}
      vote={typeof a === "number" && typeof b === "number" ? { a, b } : undefined}
      busy={pending}
      onPick={open ? (side) => void vote(duelSide(side)) : undefined}
      pickLabel={(side) => t("versus.vote", { name: match.sides[sideIndex(side)]!.entry.name, side: sides[side].name })}
      discuss={{ href: `/duels/${match.duelId}`, label: t("discussLabel", { a: match.sides[0].entry.name, b: match.sides[1].entry.name }) }}
    >
      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>
      {errorCode ? (
        <p role="alert" className="text-center font-data text-xs text-danger">
          {tErrors(`${errorCode}.description`)}
        </p>
      ) : null}
      <SuspiciousNote match={match} />
      {invite ? <VoteInvite duelId={match.duelId} side={invite} name={nameOf(invite)} /> : null}
    </VersusRow>
  );
}

export function LiveVersus({
  sides,
  matches,
  state,
  authenticated,
  closes,
  share,
}: {
  sides: VersusSidesView;
  matches: LiveMatchView[];
  state: "upcoming" | "open";
  authenticated: boolean;
  /** Cuándo cierra, ya escrito. */
  closes: string;
  /** Botón de compartir para cuando ya votó todo. */
  share: ReactNode;
}) {
  const t = useTranslations("duels.live");
  const tVersus = useTranslations("laminas.versus");
  const { voted, onLocalVote } = useVoted(matches);
  // El último cruce que se tocó o al que se saltó: de ahí sigue «Siguiente sin votar».
  const cursor = useRef(-1);
  const list = useRef<HTMLOListElement>(null);
  const open = state === "open";
  const total = matches.length;
  const missing = voted.filter((done) => !done).length;
  const tracking = open && authenticated;

  function goToNext() {
    const index = nextUnvoted(voted, cursor.current);
    if (index === null) return;
    cursor.current = index;
    const row = list.current?.children[index];
    row?.querySelector<HTMLElement>("button")?.focus({ preventScroll: true });
    row?.scrollIntoView?.({ block: "center" });
  }

  return (
    <section aria-labelledby="live-versus" data-live-status={state} data-live-versus className="flex flex-col gap-5">
      <VersusScore sides={sides} score={null}>
        {t("versus.scoreAtClose")}
      </VersusScore>
      <div className="flex flex-col gap-1">
        <h2 id="live-versus" className="font-display text-xl font-semibold text-paper">
          {tVersus("crossings")}
        </h2>
        <p className="font-body text-base text-paper-muted">{t(open ? "versus.hint" : "versus.upcomingHint")}</p>
      </div>
      <ol
        ref={list}
        className="flex flex-col gap-1"
        aria-label={tVersus("rows")}
        onClickCapture={(event) => {
          const index = [...event.currentTarget.children].findIndex((row) => row.contains(event.target as Node));
          if (index >= 0) cursor.current = index;
        }}
      >
        {matches.map((match) => (
          <Crossing key={match.duelId} match={match} sides={sides} authenticated={authenticated} onLocalVote={onLocalVote} />
        ))}
      </ol>
      {open ? (
        <div className="sticky bottom-0 z-10 -mx-4 flex min-h-16 items-center justify-between gap-4 border-t border-ink-border bg-ink px-4 py-2.5 sm:-mx-6 sm:px-6" data-live-dock>
          <p role={tracking ? "status" : undefined} data-live-progress className="font-display text-[15px] font-medium text-paper sm:text-base">
            {!tracking ? t("matches", { count: total }) : missing === 0 ? t("versus.done", { closes }) : missing === total ? t("toVote", { count: total }) : t("missing", { missing, total })}
          </p>
          {tracking && missing > 0 ? (
            <button
              type="button"
              onClick={goToNext}
              className="min-h-11 shrink-0 rounded border border-ink-border px-3.5 font-display text-sm text-paper transition-colors hover:border-amber"
            >
              {t("nextUnvoted")}
            </button>
          ) : tracking ? (
            share
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
