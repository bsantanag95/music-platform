"use client";

import { useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { PhotoCredits } from "@/components/duels/PhotoCredits";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { GROUP_MATCHES, groupLetter, groupOfSlot } from "@/lib/brackets/groups";
import { roundMatches, type BracketMatch } from "@/lib/brackets/seed";
import { previousMatch } from "@/lib/brackets/view";
import { BracketBoard, toBoardItems } from "./BracketBoard";
import { BracketFace } from "./BracketFace";
import { stageKey } from "./BracketRoundsView";
import { segmentOption } from "./form-parts";
import { DuelHalf, ExitButton, PlayCredits, PreloadPhotos, QUIET, REVEAL_MS, reducedMotion, toCredited, usePlayKeys, usePlayScreen, wait } from "./play-parts";
import type { BracketGame, PendingChange } from "./use-bracket-game";

// Jugar un cuadro (openspec: redesign-bracket-play, propuesta A): pantalla completa, sin la cabecera ni el pie del sitio, un duelo a la vez.
// Al elegir, el ganador crece mientras se guarda y entra el cruce siguiente; entre rondas se ve quiénes pasan. El cuadro es la vista
// secundaria: ahí se resuelve o cambia cualquier cruce definido. «Cruce anterior» solo vuelve a mostrarlo: no borra nada (design D3).
//
// Se dibuja en el servidor (recargar no muestra antes la página) y deja inerte lo que tapa. Va por debajo de `ConfirmDialog` (z-50), que
// al abrirse se queda con el teclado.

export function BracketPlay({ game, attribution, onLeave }: { game: BracketGame; attribution: ReactNode; onLeave: () => void }) {
  const t = useTranslations("laminas.bracket");
  const tLaminas = useTranslations("laminas");
  const { bracket, byId, rounds, open, champion, nameOf } = game;
  const artists = bracket.entityType === "artist";
  // La nota de un artista no dice cómo toca: en un cuadro de músicos nada se resuelve por notas (ADR 0090).
  const byNotes = bracket.instrument === null;
  // Con el cuadro completo se entra a cambiar un resultado.
  const [view, setView] = useState<"duel" | "board">(champion ? "board" : "duel");
  /** Cruce al que se volvió con «Cruce anterior»; `null` sigue al próximo sin resolver. */
  const [cursor, setCursor] = useState<{ round: number; slot: number } | null>(null);
  /** El cruce recién elegido, quieto en pantalla mientras crece el ganador y se guarda. */
  const [reveal, setReveal] = useState<{ match: BracketMatch; winner: string } | null>(null);
  /** Ronda que se acaba de completar: se ve quiénes pasan antes de seguir. */
  const [finished, setFinished] = useState<number | null>(null);
  const [pending, setPending] = useState<PendingChange | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const root = useRef<HTMLDivElement>(null);
  const working = useRef(false);

  const back = cursor ? roundMatches(rounds, cursor.round).find((match) => match.slot === cursor.slot) : undefined;
  const match = reveal?.match ?? back ?? open;
  const previous = previousMatch(rounds, match);

  // La ronda en curso; en la fase de grupos, el grupo del duelo.
  const group = match?.round === 0 ? groupOfSlot(match.slot) : null;
  // Los pases directos no se juegan: no cuentan en «1 de N».
  const stage = match ? roundMatches(rounds, match.round).filter((other) => !other.bye && (group === null || groupOfSlot(other.slot) === group)) : [];
  const position = match ? stage.findIndex((other) => other.slot === match.slot) + 1 : 0;
  const stageName = (participants: number) => t(`stages.${stageKey(participants)}`);
  const title =
    finished !== null
      ? finished === 0
        ? t("groupsTitle")
        : stageName(roundMatches(rounds, finished).length * 2)
      : group !== null
        ? t("group", { letter: groupLetter(group) })
        : match
          ? stageName(roundMatches(rounds, match.round).length * 2)
          : t("moment.done");
  const progress =
    group !== null
      ? t("groupProgress", { letter: groupLetter(group), current: position, total: GROUP_MATCHES })
      : match
        ? t("progress", { stage: title, current: position, total: stage.length })
        : "";

  async function choose(target: BracketMatch, winner: string, { automatic = false, confirmed = false } = {}) {
    if (working.current || target.a === null || target.b === null) return;
    if (!automatic && game.alreadyPicked(target, winner)) {
      // Volvió a un cruce y deja el mismo ganador: sigue adelante sin guardar.
      setCursor(null);
      return;
    }
    const removed = game.removedBy(target, winner);
    if (removed > 0 && !confirmed) {
      setPending({ match: target, winner, automatic, removed });
      return;
    }
    const hadChampion = champion !== null;
    const inDuel = view === "duel";
    // ¿Con esta elección queda completa la ronda? En grupos, la fase entera.
    const others = roundMatches(rounds, target.round).filter((other) => other.slot !== target.slot);
    const completes = target.winner === null && others.every((other) => other.winner !== null);
    const isFinal = target.round === rounds.at(-1)![0]!.round;
    working.current = true;
    if (inDuel) setReveal({ match: target, winner });
    setAnnouncement(t("announce", { name: nameOf(winner) }));
    const [saved] = await Promise.all([game.pick(target, winner, automatic), wait(isFinal && !hadChampion ? REVEAL_MS : inDuel && !reducedMotion() ? REVEAL_MS : 0)]);
    working.current = false;
    setReveal(null);
    if (!saved) {
      setAnnouncement("");
      return;
    }
    setCursor(null);
    if (isFinal && !hadChampion) onLeave();
    else if (inDuel && completes) setFinished(target.round);
  }

  async function resolveRest() {
    if (!open || working.current) return;
    const openGroup = open.round === 0 ? groupOfSlot(open.slot) : null;
    const isFinal = open.round === rounds.at(-1)![0]!.round;
    working.current = true;
    const saved = await game.resolveMany(open.round, (other) => openGroup === null || groupOfSlot(other.slot) === openGroup);
    working.current = false;
    if (!saved) return;
    setAnnouncement(t("resolvedRest"));
    if (isFinal) onLeave();
  }

  function goBack() {
    if (view !== "duel" || !previous || working.current) return;
    game.clearFailed();
    setFinished(null);
    setCursor({ round: previous.round, slot: previous.slot });
  }

  function show(next: "duel" | "board") {
    if (working.current) return;
    game.clearFailed();
    setCursor(null);
    setFinished(null);
    setView(next);
  }

  // El foco acompaña: al primer lado de cada duelo, al botón de seguir entre rondas o al inicio del cuadro.
  const screen = finished !== null ? `finished-${finished}` : view === "board" ? "board" : match && !reveal ? `${match.round}:${match.slot}` : null;
  usePlayScreen(root, screen);
  usePlayKeys(root, {
    blocked: pending !== null,
    onLeave: () => (working.current ? undefined : onLeave()),
    onBack: goBack,
    onChoose: view === "duel" && finished === null && match ? (first) => void choose(match, (first ? match.a : match.b)!) : null,
  });

  const items = toBoardItems(bracket.items);
  const locked = game.busy || reveal !== null;
  // Entre rondas pasan los participantes de la siguiente.
  const passing = finished === null ? [] : roundMatches(rounds, finished + 1).flatMap((next) => [next.a!, next.b!]);
  const credited = finished !== null ? passing.map((id) => byId.get(id)!) : view === "board" ? bracket.items : [];

  return (
    <div ref={root} role="dialog" aria-modal="true" aria-label={t("playLabel", { title: bracket.title })} className="fixed inset-0 z-40 flex h-dvh flex-col bg-ink">
      <header className="grid min-h-16 shrink-0 grid-cols-[auto_1fr_auto] items-center gap-2 px-2 py-2 sm:grid-cols-[1fr_auto_1fr] sm:gap-4 sm:px-5">
        <div className="flex min-w-0 items-center gap-2">
          <ExitButton onClick={() => (working.current ? undefined : onLeave())} />
          <span className="hidden truncate font-display text-sm text-paper-muted sm:block">{bracket.title}</span>
        </div>
        <div className="flex min-w-0 flex-col items-center gap-1.5">
          <h1 className="max-w-full truncate font-display text-base font-semibold text-paper sm:text-lg">{title}</h1>
          {finished === null && match ? (
            <div role="img" aria-label={progress} className="flex w-44 max-w-full justify-center gap-[3px]">
              {stage.map((other) => (
                <span key={other.slot} className={`h-1 max-w-5 flex-1 rounded-full ${other.slot === match.slot ? "bg-amber" : other.winner ? "bg-paper-muted" : "bg-ink-border"}`} />
              ))}
            </div>
          ) : null}
        </div>
        {champion && !cursor ? (
          <span className="size-11 sm:size-auto" />
        ) : (
          <div role="group" aria-label={t("views.label")} className="flex w-fit justify-self-end rounded border border-ink-border p-0.5">
            {(["duel", "board"] as const).map((option) => (
              // Mientras se guarda, cambiar de vista no se puede (`show` lo ignoraría): desactivado, el toque no se pierde en silencio.
              <button
                key={option}
                type="button"
                aria-pressed={view === option}
                disabled={locked}
                onClick={() => show(option)}
                className={`${segmentOption(view === option)} !min-h-10 max-sm:!px-2 disabled:opacity-60`}
              >
                {t(`views.${option}`)}
              </button>
            ))}
          </div>
        )}
      </header>

      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>
      {game.failed ? (
        <p role="alert" className="shrink-0 bg-danger px-4 py-2 text-center font-display text-sm text-ink">
          {t("saveError")}
        </p>
      ) : null}

      {finished !== null ? (
        <div className="grid min-h-0 flex-1 justify-items-center [align-content:safe_center] gap-7 overflow-y-auto px-4 py-6 text-center">
          <h2 className="text-balance font-display text-3xl font-bold tracking-tight text-paper sm:text-5xl">{t(`pass.title.${stageKey(passing.length)}`)}</h2>
          <ul className="flex max-w-4xl flex-wrap justify-center gap-x-4 gap-y-5">
            {passing.map((id) => {
              const item = byId.get(id)!;
              return (
                <li key={id} className={`flex flex-col items-center gap-2 font-display text-sm text-paper ${passing.length > 8 ? "w-16 sm:w-20" : "w-24 sm:w-36"}`}>
                  <BracketFace face={item.face} className={passing.length > 8 ? "size-16 text-2xl sm:size-20" : "size-24 text-4xl sm:size-36 sm:text-5xl"} />
                  <span className="line-clamp-2 w-full break-words">{item.target.title}</span>
                </li>
              );
            })}
          </ul>
          <button
            type="button"
            data-autofocus
            onClick={() => setFinished(null)}
            className="sticky bottom-0 inline-flex min-h-12 items-center rounded bg-amber px-7 shadow-[0_0_0_8px_var(--color-ink)] font-display text-base font-medium text-ink transition-colors hover:bg-amber-hover"
          >
            {t(`pass.play.${stageKey(passing.length)}`)}
          </button>
        </div>
      ) : view === "board" ? (
        <div data-autofocus tabIndex={-1} className="min-h-0 flex-1 overflow-y-auto px-4 py-4 outline-none sm:px-6">
          <div className="mx-auto flex max-w-[84rem] flex-col gap-5">
            <p className="text-center font-body text-sm text-paper-muted">{t("boardHint")}</p>
            <BracketBoard items={items} picks={bracket.picks} layout={bracket.layout} action={{ type: "pick", disabled: locked, onPick: (target, winner) => void choose(target, winner) }} />
          </div>
        </div>
      ) : match ? (
        <div data-arena key={`${match.round}:${match.slot}`} role="group" aria-label={t("matchLabel", { a: nameOf(match.a!), b: nameOf(match.b!) })} className="relative flex min-h-0 flex-1 flex-col overflow-hidden md:flex-row">
          {[match.a!, match.b!].map((id, index) => (
            <DuelHalf
              key={id}
              item={byId.get(id)!}
              detail={t("seed", { seed: byId.get(id)!.seed })}
              entityType={bracket.entityType}
              second={index === 1}
              // Al volver a un cruce se marca el ganador sin achicar al otro.
              chosen={reveal ? reveal.winner === id : match.winner === id}
              state={reveal ? (reveal.winner === id ? "won" : "lost") : "idle"}
              disabled={locked}
              onPick={() => void choose(match, id)}
            />
          ))}
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute left-1/2 top-1/2 z-10 flex size-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-ink font-display text-lg font-bold text-amber transition-opacity md:size-[4.5rem] md:text-2xl ${reveal ? "opacity-0" : ""}`}
          >
            VS
          </span>
          {/* El cruce que sigue ya se conoce mientras crece el ganador: sus fotos se van cargando. */}
          {reveal && artists && open ? <PreloadPhotos items={[byId.get(open.a!)!, byId.get(open.b!)!]} /> : null}
        </div>
      ) : null}

      <footer className="relative flex shrink-0 flex-col items-center px-4 py-1.5">
        <div className="flex flex-wrap items-center justify-center gap-x-5 sm:gap-x-7">
          {view === "duel" ? (
            <button type="button" disabled={!previous || locked} onClick={goBack} className={QUIET}>
              {t("previous")}
              <kbd aria-hidden="true" className="hidden rounded border border-ink-border px-1.5 text-[11px] sm:inline">
                Z
              </kbd>
            </button>
          ) : null}
          {finished !== null ? (
            <button type="button" onClick={() => show("board")} className={QUIET}>
              {t("seeBoard")}
            </button>
          ) : view === "board" ? (
            open && byNotes ? (
              <button type="button" disabled={locked} onClick={() => void resolveRest()} className={QUIET}>
                {open.round === 0 ? t("resolveGroup") : t("resolveRound")}
              </button>
            ) : null
          ) : match ? (
            <>
              <button type="button" disabled={locked} onClick={() => void choose(match, game.byRatings(match), { automatic: true })} className={QUIET}>
                {t("dontKnow")}
              </button>
              {byNotes ? (
                <button type="button" disabled={locked} onClick={() => void choose(match, game.byRatings(match), { automatic: true })} className={QUIET}>
                  {t("resolveMatch")}
                </button>
              ) : null}
            </>
          ) : null}
          <PlayCredits>
            {credited.length > 0 ? <PhotoCredits sides={credited.map(toCredited)} /> : null}
            <p>{t(byNotes ? "resolveHint" : "resolveHintMusicians")}</p>
            {attribution}
          </PlayCredits>
        </div>
        {view === "duel" && finished === null && match ? <PhotoCredits sides={[match.a!, match.b!].map((id) => toCredited(byId.get(id)!))} /> : null}
      </footer>

      <ConfirmDialog
        open={pending !== null}
        title={t("changeTitle")}
        message={t("changeMessage", { count: pending?.removed ?? 0 })}
        confirmLabel={t("changeConfirm")}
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
