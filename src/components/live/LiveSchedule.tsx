"use client";

import { useEffect, useRef } from "react";
import { useTranslations } from "next-intl";

// Barra con todas las rondas de un torneo en vivo y el cierre de cada una (openspec: redesign-live-page, D4). Los textos de fecha llegan
// hechos del servidor. En pantallas angostas se desplaza sola hasta la ronda en curso, sin mover la página.

export interface ScheduleRound {
  round: number;
  stage: string;
  state: "closed" | "current" | "next";
  /** Qué pasa con esa ronda y cuándo. */
  detail: string;
}

export function LiveSchedule({ rounds }: { rounds: readonly ScheduleRound[] }) {
  const t = useTranslations("duels.live");
  const list = useRef<HTMLOListElement>(null);
  const current = rounds.find((round) => round.state === "current")?.round;

  useEffect(() => {
    const node = list.current;
    const item = node?.querySelector<HTMLElement>("[aria-current]");
    if (node && item) node.scrollLeft = item.offsetLeft - node.offsetLeft - 16;
  }, [current]);

  return (
    <ol
      ref={list}
      aria-label={t("schedule")}
      data-live-schedule
      className="-mx-4 flex overflow-x-auto border-y border-ink-border px-4 [scrollbar-width:none] sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden"
    >
      {rounds.map(({ round, stage, state, detail }) => (
        <li
          key={round}
          aria-current={state === "current" ? "step" : undefined}
          className="mr-4 flex-[1_0_auto] whitespace-nowrap border-r border-ink-border py-2.5 pr-4 last:mr-0 last:border-0 md:mr-5 md:pr-5"
        >
          <span className={`block font-display text-sm font-medium md:text-base ${state === "current" ? "text-paper" : "text-paper-muted"}`}>
            {state === "closed" ? <span aria-hidden="true">✓ </span> : null}
            {stage}
          </span>
          <span className={`block font-data text-xs ${state === "current" ? "text-amber" : "text-paper-muted"}`}>{detail}</span>
        </li>
      ))}
    </ol>
  );
}
