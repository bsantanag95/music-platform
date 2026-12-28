"use client";

import { useId, useRef, type ReactNode, type SubmitEventHandler } from "react";
import { useTranslations } from "next-intl";
import type { GameStatus } from "@/lib/games/form-status";
import { HelpTip } from "./HelpTip";

// Marco de las altas de cuadro, torneo en vivo y liga (openspec: redesign-game-creation-forms, D7, D8 y D11): los campos y, al lado, cómo
// queda, qué falta, quién lo verá y el botón. En pantallas angostas la vista previa va después de los campos y el cierre queda pegado abajo:
// es el mismo botón, movido con CSS.

export type GameKind = "bracket" | "winnerStays" | "versus" | "live" | "league";

const NEED_MS = 1_600;

export function GameCreateLayout({
  kind,
  copy = kind,
  title,
  titleMax = 100,
  onTitle,
  status,
  statusText,
  visibilityHelp,
  pending,
  error,
  onMissing,
  onSubmit,
  preview,
  children,
}: {
  kind: GameKind;
  /** Qué textos de «quién lo ve» y del botón usar: los de `kind`, salvo un torneo oficial (nace sin publicar) y un duelo en vivo (es público). */
  copy?: GameKind | "officialBracket" | "versusLive";
  title: string;
  titleMax?: number;
  onTitle: (title: string) => void;
  status: GameStatus;
  statusText: string;
  visibilityHelp: string;
  pending: boolean;
  /** Por qué el servidor no lo creó. */
  error: string | null;
  /** Antes de llevar el foco a lo que falta (una liga pasa a la división incompleta). */
  onMissing?: () => void;
  onSubmit: () => void;
  preview: ReactNode;
  children: ReactNode;
}) {
  const t = useTranslations("duels.gameForm");
  const form = useRef<HTMLFormElement>(null);
  const nameId = useId();

  function showMissing(field: string) {
    onMissing?.();
    const target = form.current?.querySelector<HTMLElement>(`[data-game-field="${field}"]`);
    if (!target) return;
    const focusable = target.querySelector<HTMLElement>("[data-game-focus]") ?? target.querySelector<HTMLElement>("input, select, button:not([data-help])");
    focusable?.focus({ preventScroll: true });
    target.scrollIntoView?.({ block: "center" });
    target.dataset.need = "";
    setTimeout(() => delete target.dataset.need, NEED_MS);
  }

  const submit: SubmitEventHandler<HTMLFormElement> = (event) => {
    event.preventDefault();
    if (pending) return;
    if (status.ok) onSubmit();
    else showMissing(status.field);
  };

  return (
    <form
      ref={form}
      onSubmit={submit}
      data-game-create={kind}
      className="flex flex-col gap-8 min-[960px]:grid min-[960px]:grid-cols-[minmax(0,1fr)_430px] min-[960px]:items-start"
    >
      <div className="flex min-w-0 flex-col gap-6">{children}</div>
      {/* En angosto no genera caja: así el cierre se pega al pie durante todo el formulario y no solo sobre la vista previa. */}
      <div className="contents min-[960px]:sticky min-[960px]:top-20 min-[960px]:flex min-[960px]:max-h-[calc(100dvh-6rem)] min-[960px]:flex-col min-[960px]:overflow-hidden min-[960px]:rounded-xl min-[960px]:bg-ink-surface">
        <section aria-label={t("preview.label")} className="flex min-w-0 flex-col gap-4 rounded-xl bg-ink-surface p-4 min-[960px]:min-h-0 min-[960px]:overflow-y-auto min-[960px]:rounded-none min-[960px]:p-5 min-[960px]:[scrollbar-width:thin]">
          <div data-game-field="name" className="flex flex-col gap-1 rounded-sm outline-2 outline-offset-4 outline-transparent data-[need]:outline-amber">
            <label htmlFor={nameId} className="font-data text-[13px] text-paper-muted">
              {t("name")}
            </label>
            <input
              id={nameId}
              value={title}
              maxLength={titleMax}
              autoComplete="off"
              onChange={(event) => onTitle(event.target.value)}
              onKeyDown={(event) => {
                // Intro termina de escribir el nombre; crear es un paso aparte.
                if (event.key === "Enter") event.preventDefault();
              }}
              className="min-h-10 w-full border-b border-dashed border-paper-muted/60 bg-transparent font-display text-xl font-semibold text-paper transition-colors focus:border-solid focus:border-amber focus:outline-none"
            />
          </div>
          {preview}
        </section>
        <div className="sticky bottom-0 z-20 -mx-4 border-t border-ink-border bg-ink px-4 py-3 sm:-mx-6 sm:px-6 min-[960px]:static min-[960px]:mx-0 min-[960px]:bg-transparent min-[960px]:p-5" data-game-end>
          {error ? (
            <p role="alert" className="mb-3 font-body text-[15px] text-danger">
              {error}
            </p>
          ) : null}
          <div className="flex items-center gap-4 min-[960px]:flex-col min-[960px]:items-stretch">
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <p role="status" className="font-display text-[15px] font-medium leading-snug text-paper">
                {statusText}
              </p>
              <p className="flex items-center gap-2 font-body text-sm leading-snug text-paper-muted">
                {t(`visibility.${copy}`)}
                <HelpTip field={t("visibilityField")}>{visibilityHelp}</HelpTip>
              </p>
            </div>
            {/* Nunca deshabilitado por datos que faltan: al tocarlo, lleva a lo que falta. */}
            <button
              type="submit"
              disabled={pending}
              className={`min-h-12 shrink-0 rounded-lg px-4 font-display text-[15px] font-semibold transition-colors disabled:opacity-60 sm:px-6 ${
                status.ok ? "bg-amber text-ink hover:bg-amber-hover" : "bg-ink-border text-paper hover:bg-paper-muted/30"
              }`}
            >
              {pending ? t("pending") : t(`submit.${copy}`)}
            </button>
          </div>
        </div>
      </div>
    </form>
  );
}
