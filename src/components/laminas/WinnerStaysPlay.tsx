"use client";

import { useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { PhotoCredits } from "@/components/duels/PhotoCredits";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import type { BracketMatch } from "@/lib/brackets/seed";
import { winnerStaysState } from "@/lib/brackets/winner-stays";
import { DuelHalf, ExitButton, PlayCredits, PreloadPhotos, QUIET, REVEAL_MS, reducedMotion, toCredited, usePlayKeys, usePlayScreen, wait } from "./play-parts";
import type { BracketGame, PendingChange } from "./use-bracket-game";
import { TOWER_FULL_MAX, WinnerStaysTower } from "./WinnerStaysTower";

// Jugar «El que gana sigue» (openspec: add-winner-stays-format, spec winner-stays, design D9): un duelo a la vez con la torre al lado. El ganador
// no se mueve de su lado y el rival nuevo entra por el otro. «Duelo anterior» solo vuelve a mostrarlo; elegir al otro borra todo lo que vino
// después, y lo avisa antes (D2).

export function WinnerStaysPlay({ game, attribution, onLeave }: { game: BracketGame; attribution: ReactNode; onLeave: () => void }) {
  const t = useTranslations("laminas.winnerStays");
  const tBracket = useTranslations("laminas.bracket");
  const tLaminas = useTranslations("laminas");
  const { bracket, byId, rounds, open, champion, nameOf } = game;
  const order = bracket.items.map((item) => item.id);
  const total = rounds.length;
  /** Duelo al que se volvió; `null` sigue al próximo sin resolver. Con la partida completa se entra al último. */
  const [cursor, setCursor] = useState<number | null>(champion ? total : null);
  /** El duelo recién elegido, quieto en pantalla mientras crece el ganador y se guarda. */
  const [reveal, setReveal] = useState<{ match: BracketMatch; winner: string } | null>(null);
  /** Quien acaba de llegar, para que entre desde su lado. */
  const [entering, setEntering] = useState<string | null>(null);
  const [pending, setPending] = useState<PendingChange | null>(null);
  const [listOpen, setListOpen] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const root = useRef<HTMLDivElement>(null);
  const working = useRef(false);

  const match = reveal?.match ?? (cursor === null ? open : rounds[cursor - 1]?.[0]);
  const state = winnerStaysState(order, bracket.picks, match?.round);
  const king = state.reigns.at(-1);
  const challenger = match && king ? (match.a === king.id ? match.b : match.a) : null;
  const locked = game.busy || reveal !== null;

  async function choose(target: BracketMatch, winner: string, { automatic = false, confirmed = false } = {}) {
    if (working.current || target.a === null || target.b === null) return;
    if (!automatic && game.alreadyPicked(target, winner)) {
      // Volvió a un duelo y deja el mismo ganador: sigue donde estaba, sin guardar.
      if (champion) onLeave();
      else setCursor(null);
      return;
    }
    const removed = game.removedBy(target, winner);
    if (removed > 0 && !confirmed) {
      setPending({ match: target, winner, automatic, removed });
      return;
    }
    const kept = target.winner === winner;
    const finishes = target.round === total || (kept && champion !== null);
    const rival = kept ? undefined : bracket.items[target.round + 1];
    working.current = true;
    setReveal({ match: target, winner });
    setAnnouncement(rival ? t("announceNext", { name: nameOf(winner), rival: rival.target.title }) : t("announce", { name: nameOf(winner) }));
    const [saved] = await Promise.all([game.pick(target, winner, automatic), wait(finishes || !reducedMotion() ? REVEAL_MS : 0)]);
    working.current = false;
    setReveal(null);
    if (!saved) {
      setAnnouncement("");
      return;
    }
    if (finishes) return onLeave();
    setEntering(rival?.id ?? null);
    setCursor(null);
  }

  const previous = match && match.round > 1 ? match.round - 1 : null;
  function goBack() {
    if (previous === null || working.current) return;
    game.clearFailed();
    setEntering(null);
    setCursor(previous);
  }

  usePlayScreen(root, match && !reveal ? String(match.round) : null);
  usePlayKeys(root, {
    blocked: pending !== null || listOpen,
    onLeave: () => (working.current ? undefined : onLeave()),
    onBack: goBack,
    onChoose: match ? (first) => void choose(match, (first ? match.a : match.b)!) : null,
  });

  if (!match) return null;
  const title = match.round === total ? t("last") : t("progress", { current: match.round, total });
  // Los que ya aparecieron: los que faltan son sorpresa, también en los créditos.
  const seen = order.slice(0, match.round + 1).map((id) => toCredited(byId.get(id)!));

  return (
    <div ref={root} role="dialog" aria-modal="true" aria-label={tBracket("playLabel", { title: bracket.title })} className="fixed inset-0 z-40 flex h-dvh flex-col bg-ink">
      <header className="grid min-h-16 shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-2 px-2 py-2 sm:gap-4 sm:px-5">
        <div className="flex min-w-0 items-center gap-2">
          <ExitButton onClick={() => (working.current ? undefined : onLeave())} />
          <span className="hidden truncate font-display text-sm text-paper-muted sm:block">{bracket.title}</span>
        </div>
        <div className="flex min-w-0 flex-col items-center gap-1.5">
          <h1 className="font-display text-base font-semibold text-paper sm:text-lg">{title}</h1>
          <div role="img" aria-label={t("progress", { current: match.round, total })} className="flex w-36 max-w-full justify-center gap-[3px] sm:w-56" data-play-progress={order.length <= TOWER_FULL_MAX ? "dots" : "bar"}>
            {order.length <= TOWER_FULL_MAX ? (
              rounds.map(([duel]) => (
                <span key={duel!.round} className={`h-1 max-w-5 flex-1 rounded-full ${duel!.round === match.round ? "bg-amber" : duel!.winner ? "bg-paper-muted" : "bg-ink-border"}`} />
              ))
            ) : (
              <span className="h-1 flex-1 overflow-hidden rounded-full bg-ink-border">
                <span className="block h-full rounded-full bg-amber" style={{ width: `${(match.round / total) * 100}%` }} />
              </span>
            )}
          </div>
        </div>
        {state.best ? (
          <p className="flex min-w-0 flex-col items-end justify-self-end font-data text-[11px] leading-snug text-paper-muted sm:text-xs">
            {t("best")}
            <span className="max-w-full truncate text-paper">{t("bestValue", { name: nameOf(state.best.id), count: state.best.run })}</span>
          </p>
        ) : null}
      </header>

      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>
      {game.failed ? (
        <p role="alert" className="shrink-0 bg-danger px-4 py-2 text-center font-display text-sm text-ink">
          {tBracket("saveError")}
        </p>
      ) : null}

      <div className="grid min-h-0 flex-1 grid-cols-1 grid-rows-[auto_minmax(0,1fr)] md:grid-cols-[14rem_minmax(0,1fr)] md:grid-rows-1 md:gap-5 md:px-5 md:pb-1 xl:grid-cols-[18.75rem_minmax(0,1fr)]">
        <WinnerStaysTower order={order} byId={byId} state={state} current={[match.a!, match.b!]} onDialog={setListOpen} />
        <div
          data-arena
          role="group"
          aria-label={tBracket("matchLabel", { a: nameOf(match.a!), b: nameOf(match.b!) })}
          className="relative flex min-h-0 min-w-0 flex-col overflow-hidden md:flex-row md:rounded-xl"
        >
          {[match.a!, match.b!].map((id, index) => {
            const reigning = king?.id === id;
            return (
              <DuelHalf
                key={id}
                item={byId.get(id)!}
                entityType={bracket.entityType}
                second={index === 1}
                compact
                entering={entering === id && !reveal}
                chosen={reveal ? reveal.winner === id : match.winner === id}
                state={reveal ? (reveal.winner === id ? "won" : "lost") : "idle"}
                disabled={locked}
                label={reigning ? t("chooseKing", { name: nameOf(id), count: king.run }) : t("choose", { name: nameOf(id) })}
                detail={!king ? undefined : !reigning ? t("challenger") : king.run === 0 ? t("standing") : undefined}
                badge={
                  reigning && king.run > 0 ? (
                    <span className="mb-1 flex w-fit items-baseline gap-1.5 rounded bg-amber px-2.5 py-1 font-display text-sm font-semibold text-ink md:text-base" data-run={king.run}>
                      {t.rich("run", { count: king.run, b: (chunks) => <b className="text-xl leading-none tabular-nums md:text-2xl">{chunks}</b> })}
                    </span>
                  ) : null
                }
                onPick={() => void choose(match, id)}
              />
            );
          })}
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute left-1/2 top-1/2 z-10 flex size-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-ink font-display text-xl font-bold text-amber transition-opacity md:size-16 md:text-2xl ${reveal ? "opacity-0" : ""}`}
          >
            {t("or")}
          </span>
          {reveal && bracket.entityType === "artist" && open ? <PreloadPhotos items={[byId.get(open.a!)!, byId.get(open.b!)!]} /> : null}
        </div>
      </div>

      <footer className="relative flex shrink-0 flex-col items-center px-4 py-1.5">
        <div className="flex max-w-full flex-wrap items-center justify-center gap-x-5 sm:gap-x-7">
          <button type="button" disabled={previous === null || locked} onClick={goBack} className={QUIET}>
            {t("previous")}
            <kbd aria-hidden="true" className="hidden rounded border border-ink-border px-1.5 text-[11px] sm:inline">
              Z
            </kbd>
          </button>
          <button type="button" disabled={locked} onClick={() => void choose(match, king ? king.id : game.byRatings(match), { automatic: true })} className={`${QUIET} max-w-[60vw]`}>
            <span className="truncate">{challenger ? t("dontKnow", { name: nameOf(challenger) }) : tBracket("dontKnow")}</span>
          </button>
          <PlayCredits>
            <PhotoCredits sides={seen} />
            <p>{t("dontKnowHint")}</p>
            {attribution}
          </PlayCredits>
        </div>
        <PhotoCredits sides={[match.a!, match.b!].map((id) => toCredited(byId.get(id)!))} />
      </footer>

      <ConfirmDialog
        open={pending !== null}
        title={tBracket("changeTitle")}
        message={t("changeMessage", { count: pending?.removed ?? 0 })}
        confirmLabel={tBracket("changeConfirm")}
        cancelLabel={tLaminas("cancel")}
        danger
        onConfirm={() => {
          const change = pending;
          setPending(null);
          if (change) void choose(change.match, change.winner, { automatic: change.automatic, confirmed: true });
        }}
        onCancel={() => setPending(null)}
      />
    </div>
  );
}
