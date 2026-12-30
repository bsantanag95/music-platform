"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { PhotoCredits } from "@/components/duels/PhotoCredits";
import type { BracketFace as Face, BracketItem } from "@/lib/api/schemas/laminas";
import { groupTables } from "@/lib/brackets/groups";
import { bracketChampion, bracketRounds, nextOpenMatch, roundMatches, type BracketLayout, type BracketMatch, type BracketPick } from "@/lib/brackets/seed";
import { initialKnockoutRound, mirrorSide } from "@/lib/brackets/view";
import { BracketFace } from "./BracketFace";
import { BracketGroupTables } from "./BracketGroupTables";
import { stageKey } from "./BracketRoundsView";

// El cuadro de una persona (openspec: redesign-bracket-play, design D6): lo muestran su página, el juego y la página pública. También el de un
// torneo en vivo, con el resultado de cada cruce en `results` (redesign-live-page, D8).
//
// Dos disposiciones. En espejo, con la final al centro: eliminación de hasta 16 y 1340 px de ancho o más (medido: con 16, más angosto
// los nombres se cortan). Por rondas, una a la vez: en cualquier otro ancho y siempre desde 32. Las dos van en el HTML y elige el CSS,
// para que el servidor no dependa del ancho; la oculta no llega al lector de pantalla. En grupos, las tablas van antes.

export interface BoardItem {
  id: string;
  seed: number;
  title: string;
  face: Face;
}

export const toBoardItems = (items: readonly BracketItem[]): BoardItem[] =>
  items.map((item) => ({ id: item.id, seed: item.seed, title: item.target.title, face: item.face }));

export type BoardAction =
  | { type: "pick"; disabled: boolean; onPick: (match: BracketMatch, winner: string) => void }
  /** Cambiar la siembra: se tocan dos participantes de la primera ronda o de los grupos. */
  | { type: "swap"; selected: string | null; onSelect: (id: string) => void };

/** El resultado de un cruce votado por todos. */
export interface BoardResult {
  round: number;
  slot: number;
  /** Porcentaje de cada participante; `null` si quien mira todavía no lo puede ver. */
  percents: Record<string, number> | null;
  /** Se vota ahora. */
  live: boolean;
  /** A quién votó quien mira. */
  picked: string | null;
  /** Votos y, si hubo desempate, cómo se decidió. */
  note: string | null;
}

const MIRROR_MAX = 16;

export function BracketBoard({
  items,
  picks,
  layout,
  action,
  results,
}: {
  items: BoardItem[];
  picks: readonly BracketPick[];
  layout: BracketLayout;
  action?: BoardAction;
  results?: readonly BoardResult[];
}) {
  const t = useTranslations("laminas.bracket");
  const byId = new Map(items.map((item) => [item.id, item]));
  const ids = items.map((item) => item.id);
  const resultOf = new Map(results?.map((result) => [`${result.round}:${result.slot}`, result]));
  const allRounds = bracketRounds(ids, picks, layout);
  const rounds = allRounds.filter((matches) => matches[0]!.round >= 1);
  const groupMatches = roundMatches(allRounds, 0);
  const tables = layout === "groups" ? groupTables(ids, picks) : [];
  const champion = bracketChampion(allRounds);
  const open = action?.type === "pick" ? nextOpenMatch(allRounds) : null;
  const participants = rounds[0]!.length * 2;
  const mirrored = participants <= MIRROR_MAX;
  // Ronda elegida en la vista por rondas; `null` sigue a la del próximo cruce.
  const [chosenRound, setChosenRound] = useState<number | null>(null);
  const round = chosenRound ?? initialKnockoutRound(allRounds);
  const shown = roundMatches(allRounds, round);
  const root = useRef<HTMLDivElement>(null);

  // En un cuadro largo (grupos, 64) el juego abre en el cruce que toca. Puede estar dos veces: cuenta el que se ve.
  const playing = action?.type === "pick";
  useEffect(() => {
    if (!playing) return;
    const current = [...(root.current?.querySelectorAll<HTMLElement>("[data-current]") ?? [])].find((element) => element.offsetParent !== null);
    current?.scrollIntoView?.({ block: "center" });
  }, [playing]);

  const isCurrent = (match: BracketMatch) => open !== null && open.round === match.round && open.slot === match.slot;

  function entrant(match: BracketMatch, id: string | null, size: "compact" | "large" = "compact") {
    const item = id ? byId.get(id) : null;
    const height = size === "large" ? "min-h-12" : "min-h-9 [@media(pointer:coarse)]:min-h-11";
    if (!item) return <span className={`flex items-center px-3 font-data text-xs text-paper-muted ${height}`}>{match.bye ? t("bye") : t("tbd")}</span>;
    // Un pase directo no es una victoria: pasa sin jugar.
    const won = match.winner === item.id && !match.bye;
    const lost = match.winner !== null && !won && !match.bye;
    // En un duelo de grupo perder no elimina.
    const status = won ? t("winner") : lost ? (match.round === 0 ? t("lostMatch") : t("eliminated")) : null;
    const selected = action?.type === "swap" && action.selected === item.id;
    const result = resultOf.get(`${match.round}:${match.slot}`);
    const percent = result?.percents?.[item.id];
    const content = (
      <>
        <BracketFace face={item.face} dimmed={lost} className={size === "large" ? "size-12 text-base" : "size-9 text-xs"} />
        <span className={`min-w-0 flex-1 truncate font-display ${size === "large" ? "text-base" : "text-sm"} ${selected ? "text-ink" : won ? "text-amber" : lost ? "text-paper-muted" : "text-paper"}`}>
          {item.title}
        </span>
        {/* Fuera del nombre, que se corta en las columnas angostas. */}
        {result?.picked === item.id ? (
          <span className="shrink-0 font-data text-xs text-amber">
            <span aria-hidden="true">✓</span>
            <span className="sr-only">, {t("yourVote")}</span>
          </span>
        ) : null}
        {/* En los duelos de grupo la siembra ya está en la tabla de arriba, y sin ella caben los nombres. */}
        {match.round > 0 ? <span className={`shrink-0 font-data text-[11px] ${selected ? "text-ink" : "text-paper-muted"}`}>{percent === undefined ? item.seed : `${percent}%`}</span> : null}
        {status ? <span className="sr-only">, {status}</span> : null}
      </>
    );
    const className = `flex w-full min-w-0 items-center gap-2 pr-2 text-left ${height}`;
    const interactive = `${className} transition-colors focus-visible:relative focus-visible:z-10`;
    if (action?.type === "swap" && match.round === 1 && layout === "knockout") {
      return (
        <button type="button" aria-pressed={selected} onClick={() => action.onSelect(item.id)} className={`${interactive} ${selected ? "bg-amber" : "hover:bg-ink-border"}`}>
          {content}
        </button>
      );
    }
    if (action?.type === "pick" && match.a !== null && match.b !== null) {
      return (
        <button type="button" aria-pressed={won} disabled={action.disabled} onClick={() => action.onPick(match, item.id)} className={`${interactive} hover:bg-ink-border`}>
          {content}
        </button>
      );
    }
    return <span className={className}>{content}</span>;
  }

  function card(match: BracketMatch, size?: "compact" | "large") {
    const result = resultOf.get(`${match.round}:${match.slot}`);
    return (
      <div
        data-current={isCurrent(match) || undefined}
        className={`w-full min-w-0 divide-y divide-ink-border overflow-hidden rounded border bg-ink-surface ${result?.live ? "border-amber/70" : "border-ink-border"} data-[current]:border-amber data-[current]:ring-1 data-[current]:ring-amber`}
      >
        {entrant(match, match.a, size)}
        {entrant(match, match.b, size)}
        {result?.note ? <span className="block px-2 py-1 font-data text-[11px] leading-snug text-paper-muted">{result.note}</span> : null}
      </div>
    );
  }

  function swapName(id: string) {
    const item = byId.get(id)!;
    if (action?.type !== "swap") return item.title;
    const selected = action.selected === id;
    return (
      <button
        type="button"
        aria-pressed={selected}
        onClick={() => action.onSelect(id)}
        className={`min-h-9 w-full truncate rounded px-2 text-left transition-colors [@media(pointer:coarse)]:min-h-11 ${selected ? "bg-amber text-ink" : "text-paper hover:bg-ink-border"}`}
      >
        {item.title}
      </button>
    );
  }

  const sideRounds = rounds.slice(0, -1);
  const final = rounds.at(-1)![0]!;

  /** Una ronda de una mitad, con las líneas que la unen a la siguiente; en ámbar, el camino del campeón. */
  function column(matches: BracketMatch[], side: "left" | "right") {
    const first = matches[0]!.round === 1;
    const last = matches[0]!.round === sideRounds.length;
    const inner = side === "left" ? "right-0" : "left-0";
    const outer = side === "left" ? "left-0" : "right-0";
    const innerBorder = side === "left" ? "border-r" : "border-l";
    return (
      <li key={`${side}-${matches[0]!.round}`} className="flex min-w-0 flex-col">
        <h3 className="h-7 whitespace-nowrap text-center font-data text-xs text-paper-muted">{t(`stages.${stageKey(roundMatches(allRounds, matches[0]!.round).length * 2)}`)}</h3>
        <ul className="flex flex-1 flex-col">
          {mirrorSide(matches, side).map((match, index) => {
            const line = `pointer-events-none absolute w-[11px] ${champion !== null && match.winner === champion ? "z-10 border-amber" : "border-ink-border"}`;
            const corner = side === "left" ? (index % 2 === 0 ? "rounded-tr" : "rounded-br") : index % 2 === 0 ? "rounded-tl" : "rounded-bl";
            return (
              <li key={match.slot} className="relative flex flex-1 items-center px-[11px] py-[5px]">
                {first ? null : <span aria-hidden="true" className={`${line} ${outer} top-1/2 border-t`} />}
                {card(match)}
                {last ? (
                  <span aria-hidden="true" className={`${line} ${inner} top-1/2 border-t`} />
                ) : (
                  <span aria-hidden="true" className={`${line} ${inner} h-1/2 ${innerBorder} ${corner} ${index % 2 === 0 ? "top-1/2 border-t" : "bottom-1/2 border-b"}`} />
                )}
              </li>
            );
          })}
        </ul>
      </li>
    );
  }

  const championItem = champion ? byId.get(champion)! : null;

  return (
    <div ref={root} className="flex flex-col gap-6">
      {tables.length > 0 ? (
        <section className="flex flex-col gap-3">
          <h3 className="font-display text-lg text-paper">{t("groupsTitle")}</h3>
          <BracketGroupTables
            tables={tables}
            // Sin jugar, seis duelos por grupo solo repiten a los cuatro de la tabla.
            matches={action?.type === "pick" || picks.length > 0 ? groupMatches : []}
            seedOf={(id) => byId.get(id)!.seed}
            renderName={swapName}
            renderEntrant={(match, id) => entrant(match, id)}
            isCurrent={isCurrent}
            className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4"
          />
        </section>
      ) : null}
      <section className="flex flex-col gap-3">
        {tables.length > 0 ? <h3 className="font-display text-lg text-paper">{t("knockoutTitle")}</h3> : null}
        {tables.some((table) => !table.complete) ? <p className="font-data text-xs text-paper-muted">{t("knockoutPending")}</p> : null}
        {mirrored ? (
          <ol
            data-testid="bracket-mirror"
            className={`hidden min-[1340px]:grid ${participants <= 8 ? "min-h-96" : ""}`}
            style={{ gridTemplateColumns: `repeat(${sideRounds.length}, minmax(0, 1fr)) minmax(150px, 1.15fr) repeat(${sideRounds.length}, minmax(0, 1fr))` }}
          >
            {sideRounds.map((matches) => column(matches, "left"))}
            <li className="flex min-w-0 flex-col justify-center pt-7">
              <div className="relative">
                <div className="absolute inset-x-0 bottom-full flex flex-col items-center gap-1.5 pb-4 text-center">
                  {championItem ? (
                    <BracketFace face={championItem.face} className="size-16 text-2xl" />
                  ) : (
                    <span aria-hidden="true" className="flex size-16 items-center justify-center rounded border border-dashed border-paper-muted/40 font-display text-2xl text-paper-muted">
                      ?
                    </span>
                  )}
                  <span className="font-data text-xs text-paper-muted">{t("champion")}</span>
                  {championItem ? <span className="max-w-full truncate font-display text-lg font-bold text-amber">{championItem.title}</span> : null}
                </div>
                <h3 className="pb-2 text-center font-display text-base text-paper">{t("stages.final")}</h3>
                {card(final)}
              </div>
            </li>
            {[...sideRounds].reverse().map((matches) => column(matches, "right"))}
          </ol>
        ) : null}
        <div data-testid="bracket-rounds" className={`flex flex-col gap-3 ${mirrored ? "min-[1340px]:hidden" : ""}`}>
          <div role="group" aria-label={t("roundPicker")} className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1">
            {rounds.map((matches) => {
              const number = matches[0]!.round;
              return (
                <button
                  key={number}
                  type="button"
                  aria-pressed={round === number}
                  onClick={() => setChosenRound(number)}
                  className={`min-h-10 shrink-0 whitespace-nowrap rounded border px-3 font-display text-sm transition-colors [@media(pointer:coarse)]:min-h-11 ${round === number ? "border-amber text-paper" : "border-ink-border text-paper-muted hover:text-paper"}`}
                >
                  {t(`stages.${stageKey(matches.length * 2)}`)}
                </button>
              );
            })}
          </div>
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {shown.map((match) => (
              <li key={match.slot} className="min-w-0">{card(match, "large")}</li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}

/** Créditos de las fotos de los participantes: los exige la licencia donde se ven. Nada en discos y canciones. */
export function BoardCredits({ items }: { items: readonly BoardItem[] }) {
  return <PhotoCredits collapsed sides={items.map((item) => ({ id: item.id, name: item.title, imageCredit: item.face.imageCredit }))} />;
}
