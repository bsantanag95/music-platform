"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { BracketFace } from "@/components/laminas/BracketFace";
import type { Entrant } from "./entrants";

// Los elegidos de un alta (openspec: redesign-game-creation-forms, D10). Donde el orden es la siembra van numerados y se mueven con las
// flechas o arrastrando; donde no influye, sin número ni flechas.

const ICON =
  "grid h-10 w-8 shrink-0 place-items-center rounded text-paper-muted transition-colors hover:bg-ink-border hover:text-paper aria-disabled:opacity-25 aria-disabled:hover:bg-transparent [@media(pointer:coarse)]:h-11 [@media(pointer:coarse)]:w-10";

export function PickedEntrants({
  entrants,
  ordered = false,
  removable = true,
  onChange,
}: {
  entrants: readonly Entrant[];
  ordered?: boolean;
  /** `false` donde solo se ordenan: se quitan de donde se eligieron. */
  removable?: boolean;
  onChange: (entrants: Entrant[]) => void;
}) {
  const t = useTranslations("duels.gameForm");
  const [announced, setAnnounced] = useState("");
  const [dragging, setDragging] = useState<string | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const root = useRef<HTMLDivElement>(null);

  function move(from: number, to: number) {
    const entrant = entrants[from];
    if (!entrant || from === to || to < 0 || to >= entrants.length) return;
    const next = entrants.filter((_, index) => index !== from);
    next.splice(to, 0, entrant);
    onChange(next);
    setAnnounced(t("moved", { name: entrant.title, position: to + 1, total: entrants.length }));
  }

  function remove(index: number) {
    // El foco pasa al siguiente para quitar varios seguidos; sin ninguno, al buscador.
    const rows = root.current?.querySelectorAll<HTMLElement>("[data-remove]");
    const next = rows?.[index + 1] ?? rows?.[index - 1] ?? root.current?.closest("[data-game-field]")?.querySelector<HTMLElement>("[data-game-focus]");
    next?.focus();
    setAnnounced("");
    onChange(entrants.filter((_, other) => other !== index));
  }

  const endDrag = () => {
    setDragging(null);
    setOver(null);
  };

  const List = ordered ? "ol" : "ul";
  return (
    <div ref={root}>
      {entrants.length > 0 ? (
        <List aria-label={t("pickedList")} className={`grid gap-1.5 ${ordered ? "" : "sm:grid-cols-2"}`}>
          {entrants.map((entrant, index) => (
            <li
              key={entrant.id}
              draggable={ordered}
              onDragStart={(event) => {
                event.dataTransfer.setData("text/plain", entrant.id);
                event.dataTransfer.effectAllowed = "move";
                setDragging(entrant.id);
              }}
              onDragEnd={endDrag}
              onDragOver={(event) => {
                if (!dragging) return;
                event.preventDefault();
                if (over !== index) setOver(index);
              }}
              onDrop={(event) => {
                if (!dragging) return;
                event.preventDefault();
                move(
                  entrants.findIndex((other) => other.id === dragging),
                  index,
                );
                endDrag();
              }}
              className={`flex min-w-0 items-center gap-2.5 rounded-lg bg-ink-surface py-1 pl-2 pr-1 outline-2 ${ordered ? "cursor-grab active:cursor-grabbing" : ""} ${
                dragging === entrant.id ? "opacity-50" : ""
              } ${over === index && dragging !== entrant.id ? "outline-amber" : "outline-transparent"}`}
            >
              {ordered ? <span className="w-5 shrink-0 text-right font-data text-[13px] text-paper-muted">{index + 1}</span> : null}
              <BracketFace face={entrant.face} className="size-9 text-xs" />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate font-display text-[15px] font-medium text-paper">{entrant.title}</span>
                {entrant.subtitle ? <span className="truncate font-data text-xs text-paper-muted">{entrant.subtitle}</span> : null}
              </span>
              <span className="flex shrink-0">
                {ordered ? (
                  <>
                    <button type="button" aria-label={t("up", { name: entrant.title })} aria-disabled={index === 0} onClick={() => move(index, index - 1)} className={ICON}>
                      <span aria-hidden="true">↑</span>
                    </button>
                    <button
                      type="button"
                      aria-label={t("down", { name: entrant.title })}
                      aria-disabled={index === entrants.length - 1}
                      onClick={() => move(index, index + 1)}
                      className={ICON}
                    >
                      <span aria-hidden="true">↓</span>
                    </button>
                  </>
                ) : null}
                {removable ? (
                  <button type="button" data-remove aria-label={t("remove", { name: entrant.title })} onClick={() => remove(index)} className={ICON}>
                    <span aria-hidden="true">×</span>
                  </button>
                ) : null}
              </span>
            </li>
          ))}
        </List>
      ) : null}
      <span aria-live="polite" className="sr-only">
        {announced}
      </span>
    </div>
  );
}
