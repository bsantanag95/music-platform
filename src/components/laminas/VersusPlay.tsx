"use client";

import { useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { NamedContent } from "@/components/ui/NamedContent";
import { CoverThumb } from "@/components/catalog/CoverThumb";
import { ListenMenu } from "@/components/listen/ListenMenu";
import { VERSUS_SIDES, versusState, type VersusSide } from "@/lib/brackets/versus";
import { ExitButton, PlayCredits, QUIET, REVEAL_MS, reducedMotion, usePlayKeys, usePlayScreen, wait } from "./play-parts";
import type { BracketGame } from "./use-bracket-game";
import { versusOf, type VersusSidesView } from "./VersusRows";

// Jugar «Canción por canción» (openspec: add-versus-albums, spec versus-duels, design D7; add-versus-artists): dos campos con el color de cada disco o artista. Quien va ganando
// ocupa más, y el marcador va en números. Los cruces no dependen entre sí: volver a uno y cambiarlo no borra nada. Con empate, al final se pregunta
// con cuál se queda.

/** Cuánto se corre la frontera, en puntos del ancho. El campo que va perdiendo nunca baja de 31 %. */
const LEAN_MAX = 19;
export function versusLean(score: Record<VersusSide, number>, total: number): number {
  return total === 0 ? 0 : Math.max(-LEAN_MAX, Math.min(LEAN_MAX, ((score.a - score.b) / total) * 55));
}

type Reveal = { slot: number; side: VersusSide | "skip" } | { slot: null; side: VersusSide };

export function VersusPlay({ game, attribution, onLeave }: { game: BracketGame; attribution: ReactNode; onLeave: () => void }) {
  const t = useTranslations("laminas.versus");
  const tBracket = useTranslations("laminas.bracket");
  const { bracket, byId } = game;
  const order = bracket.items.map((item) => item.id);
  const matches = game.rounds[0]!;
  const state = versusOf(bracket);
  const { score, total, choices } = state;
  /** Cruce al que se volvió; `null` sigue al próximo sin resolver. Con la partida terminada se entra al último. */
  const [cursor, setCursor] = useState<number | null>(state.finished ? total - 1 : null);
  /** Lo recién elegido, quieto en pantalla mientras se guarda. `slot` nulo: el desempate. */
  const [reveal, setReveal] = useState<Reveal | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const root = useRef<HTMLDivElement>(null);
  const working = useRef(false);

  const open = choices.indexOf(null);
  // -1: están todos resueltos y toca el desempate.
  const current = reveal ? (reveal.slot ?? -1) : (cursor ?? open);
  const match = matches[current];
  const locked = game.busy || reveal !== null;
  const sides = bracket.versus as VersusSidesView | null;
  const titleOf = (id: string | null | undefined) => byId.get(id ?? "")?.target.title ?? "";

  async function settle(shown: Reveal, said: string, save: () => Promise<boolean>, finishes: boolean) {
    if (working.current) return;
    working.current = true;
    setReveal(shown);
    setAnnouncement(said);
    const [saved] = await Promise.all([save(), wait(finishes || !reducedMotion() ? REVEAL_MS : 0)]);
    working.current = false;
    setReveal(null);
    if (!saved) return setAnnouncement("");
    if (finishes) return onLeave();
    setCursor(null);
  }

  function choose(side: VersusSide | "skip") {
    if (working.current || !sides) return;
    if (!match) {
      if (side === "skip") return;
      return void settle({ slot: null, side }, t("announceTie", { name: sides[side].name }), () => game.answerTie(side), true);
    }
    if (choices[match.slot] === side) {
      // Volvió a un cruce y lo deja igual: sigue donde estaba, sin guardar.
      if (state.finished) onLeave();
      else setCursor(null);
      return;
    }
    // Un salto se guarda con la canción del lado A y sin contar (design D3).
    const winner = (side === "b" ? match.b : match.a)!;
    const next = versusState(order, [...bracket.picks.filter((pick) => pick.slot !== match.slot), { round: 1, slot: match.slot, winner, automatic: side === "skip" }], sides && bracket.versus!.tieSide);
    const total = t("score", { a: sides.a.name, scoreA: next.score.a, b: sides.b.name, scoreB: next.score.b });
    void settle({ slot: match.slot, side }, side === "skip" ? t("announceSkip", { score: total }) : t("announce", { name: titleOf(winner), score: total }), () => game.pick(match, winner, side === "skip"), next.finished);
  }

  const previous = match ? (match.slot > 0 ? match.slot - 1 : null) : total - 1;
  function goBack() {
    if (previous === null || working.current) return;
    game.clearFailed();
    setCursor(previous);
  }

  usePlayScreen(root, reveal ? null : String(current));
  usePlayKeys(root, {
    blocked: false,
    onLeave: () => (working.current ? undefined : onLeave()),
    onBack: goBack,
    onChoose: (first) => choose(first ? "a" : "b"),
  });

  if (!sides) return null;
  const left = total - state.resolved;
  const headline = !match ? t("tie.title", { count: score.a, mode: sides.mode }) : state.decided && left > 0 ? t("decided", { name: sides[state.decided].name, count: left }) : t("progress", { current: match.slot + 1, total });
  const lean = versusLean(score, total);

  return (
    <div ref={root} role="dialog" aria-modal="true" aria-label={tBracket("playLabel", { title: bracket.title })} className="fixed inset-0 z-40 flex h-dvh flex-col bg-ink">
      <header className="flex min-h-14 shrink-0 items-center gap-2 px-2 sm:px-4">
        <ExitButton onClick={() => (working.current ? undefined : onLeave())} />
        <h1 className="min-w-0 flex-1 text-balance text-center font-display text-base font-semibold leading-tight text-paper sm:text-lg">{headline}</h1>
        <span aria-hidden="true" className="size-11 shrink-0" />
      </header>
      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>
      {game.failed ? (
        <p role="alert" className="shrink-0 bg-danger px-4 py-2 text-center font-display text-sm text-ink">
          {tBracket("saveError")}
        </p>
      ) : null}

      <div
        data-arena
        data-lean={Math.round(lean)}
        role="group"
        aria-label={match ? tBracket("matchLabel", { a: titleOf(match.a), b: titleOf(match.b) }) : t("tie.title", { count: score.a, mode: sides.mode })}
        className="flex min-h-0 flex-1 flex-col md:flex-row"
      >
        {VERSUS_SIDES.map((side, index) => {
          const album = sides[side];
          const item = match ? byId.get(match[side]!) : undefined;
          const name = item?.target.title ?? album.name;
          const chosen = match ? choices[match.slot] === side : state.tieSide === side;
          // Entre artistas se ve la carátula de lo que compite en el cruce; su foto, con autor y licencia, va en el marcador y el resultado.
          const cover = sides.mode === "albumSongs" ? album.imageUrl : (item?.face.imageUrl ?? null);
          const faded = reveal !== null && reveal.side !== side;
          return (
            <div
              key={side}
              data-side={side}
              style={{ flexGrow: 50 + (index === 0 ? lean : -lean), backgroundColor: album.color, color: album.ink }}
              className={`relative min-h-0 min-w-0 basis-0 transition-[flex-grow,filter] duration-500 ease-out motion-reduce:transition-none ${reveal?.side === side ? "brightness-110" : faded ? "brightness-[.55]" : ""}`}
            >
              <button
                type="button"
                data-autofocus={index === 0 ? "" : undefined}
                aria-pressed={chosen}
                // Sin `disabled`: el foco no debe perderse mientras se guarda.
                aria-disabled={locked || undefined}
                onClick={() => (locked ? undefined : choose(side))}
                className={`absolute inset-0 flex flex-col justify-end overflow-hidden p-[1.125rem] text-left [container-type:inline-size] hover:brightness-105 focus-visible:z-[5] focus-visible:outline focus-visible:outline-[3px] focus-visible:-outline-offset-[8px] focus-visible:outline-current md:p-[clamp(1.125rem,3vw,2.75rem)] ${index === 1 ? "max-md:justify-start max-md:pt-4 md:items-end md:text-right" : "max-md:pb-5"}`}
              >
                <NamedContent name={match ? t("choose", { name, album: album.name }) : t("tie.choose", { name: album.name })}>
                  <span
                    data-points
                    className={`absolute font-display text-[5.25rem] font-bold leading-[.8] tracking-[-.05em] tabular-nums max-md:right-4 md:top-[clamp(4.5rem,9vh,6rem)] md:text-[clamp(6rem,26vh,13.75rem)] ${index === 0 ? "max-md:bottom-5 md:left-[clamp(1.125rem,3vw,2.75rem)]" : "max-md:top-4 md:right-[clamp(1.125rem,3vw,2.75rem)]"}`}
                  >
                    {score[side]}
                  </span>
                  <span className={`mb-2.5 flex max-w-full items-center gap-3 max-md:max-w-[calc(100%-5.5rem)] md:mb-[1.125rem] ${index === 1 ? "md:flex-row-reverse" : ""}`}>
                    <CoverThumb cover={cover} label="" priority className={`shrink-0 rounded ${sides.mode === "artistAlbums" ? "size-16 md:size-36" : "size-9 md:size-16"}`} fallback={null} />
                    {match ? <span className="line-clamp-2 min-w-0 break-words font-display text-[15px] font-semibold leading-tight md:text-[17px]">{album.name}</span> : null}
                  </span>
                  <span
                    className={`max-w-full text-balance font-display font-bold leading-[.98] tracking-[-.03em] [overflow-wrap:anywhere] max-md:max-w-[calc(100%-5.5rem)] ${
                      name.length > 44 ? "line-clamp-5 text-xl md:text-[clamp(1.375rem,6cqi,2.75rem)]" : name.length > 22 ? "line-clamp-4 text-[1.75rem] md:text-[clamp(1.625rem,9cqi,4.5rem)]" : "text-[2.25rem] md:text-[clamp(2.125rem,13cqi,6.5rem)]"
                    }`}
                  >
                    {name}
                  </span>
                </NamedContent>
              </button>
              {/* Hermano del botón de elegir, no hijo: escuchar nunca elige. */}
              {item && !reveal ? (
                <ListenMenu
                  name={item.target.title}
                  artistName={item.target.artistName}
                  link={item.listen}
                  authenticated
                  variant="label"
                  align={index === 0 ? "left" : "right"}
                  className={`absolute z-10 ${index === 0 ? "left-3 top-3 md:left-5 md:top-4" : "right-3 bottom-3 md:bottom-auto md:right-5 md:top-4"}`}
                />
              ) : null}
            </div>
          );
        })}
      </div>

      <footer className="relative flex shrink-0 flex-wrap items-center justify-center gap-x-5 px-4 py-1 sm:gap-x-7">
        <button type="button" disabled={previous === null || locked} onClick={goBack} className={QUIET}>
          {t("previous")}
          <kbd aria-hidden="true" className="hidden rounded border border-ink-border px-1.5 text-[11px] sm:inline">
            Z
          </kbd>
        </button>
        {match ? (
          <button type="button" disabled={locked} onClick={() => choose("skip")} className={QUIET}>
            {t("skip", { mode: sides.mode })}
          </button>
        ) : null}
        <PlayCredits>
          <p>{t("skipHint", { mode: sides.mode })}</p>
          {attribution}
        </PlayCredits>
      </footer>
    </div>
  );
}
