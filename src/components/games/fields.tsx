"use client";

import { useId, type ReactNode } from "react";
import type { GameField as FieldName } from "@/lib/games/form-status";
import { HelpTip } from "./HelpTip";

// Campos de las altas de juegos (openspec: redesign-game-creation-forms): la etiqueta, su ayuda y, si corresponde, una cuenta a la derecha.

export const GAME_INPUT =
  "h-11 w-full rounded-lg border border-ink-border bg-ink-surface px-3 font-body text-base text-paper [color-scheme:dark] placeholder:text-paper-muted";

/** `name` es a dónde se lleva el foco si este campo es lo que falta. */
export function GameField({ label, help, aside, name, children }: { label: string; help?: string; aside?: ReactNode; name?: FieldName; children: ReactNode }) {
  const id = useId();
  return (
    <div
      role="group"
      aria-labelledby={id}
      data-game-field={name}
      className="flex min-w-0 flex-col gap-2 rounded-lg outline-2 outline-offset-8 outline-transparent transition-[outline-color] data-[need]:outline-amber"
    >
      <div className="flex min-h-7 items-center gap-2">
        <span id={id} className="font-display text-[15px] font-medium text-paper">
          {label}
        </span>
        {help ? <HelpTip field={label}>{help}</HelpTip> : null}
        {aside ? <span className="ml-auto font-data text-[13px] text-paper-muted">{aside}</span> : null}
      </div>
      {children}
    </div>
  );
}

/** Opciones cortas; la elegida en papel. Pasan de renglón en vez de apretarse. */
export function Choice<T extends string | number>({
  options,
  value,
  onChange,
}: {
  options: ReadonlyArray<{ value: T; label: string }>;
  value: T | null;
  onChange: (value: T) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className={`min-h-10 min-w-11 rounded-lg border px-3.5 font-display text-sm font-medium transition-colors [@media(pointer:coarse)]:min-h-11 ${
            option.value === value ? "border-paper bg-paper text-ink" : "border-ink-border text-paper-muted hover:border-paper-muted hover:text-paper"
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
