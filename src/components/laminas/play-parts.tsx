"use client";

import { useEffect, useRef, type ReactNode, type RefObject } from "react";
import { useTranslations } from "next-intl";
import { NamedContent } from "@/components/ui/NamedContent";
import { CoverThumb } from "@/components/catalog/CoverThumb";
import { ListenMenu } from "@/components/listen/ListenMenu";
import { AppImage } from "@/components/ui/AppImage";
import type { BracketDetail, BracketItem } from "@/lib/api/schemas/laminas";
import { isPhotoSide } from "@/lib/duels";

// Lo que comparten las pantallas de juego a pantalla completa: la del cuadro (`BracketPlay`) y la de «El que gana sigue» (`WinnerStaysPlay`).

/** Lo que dura quieto el duelo elegido, mientras crece el ganador. */
export const REVEAL_MS = 650;
export const QUIET =
  "inline-flex min-h-11 items-center gap-1.5 font-data text-xs text-paper-muted underline-offset-4 transition-colors hover:text-paper hover:underline disabled:pointer-events-none disabled:opacity-40";

export const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
export const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * El juego tapa la página: lo de atrás (cabecera, pie) queda inerte y no se desplaza. El foco va a `[data-autofocus]` cada vez que cambia
 * `screen`; con `null` se queda donde está.
 */
export function usePlayScreen(root: RefObject<HTMLElement | null>, screen: string | null) {
  useEffect(() => {
    const main = root.current?.closest("main") ?? root.current;
    const covered = [...(main?.parentElement?.children ?? [])].filter((element): element is HTMLElement => element instanceof HTMLElement && element !== main && !element.inert);
    for (const element of covered) element.inert = true;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      for (const element of covered) element.inert = false;
      document.body.style.overflow = overflow;
    };
  }, [root]);

  useEffect(() => {
    if (screen === null) return;
    root.current?.querySelector<HTMLElement>("[data-autofocus]")?.focus({ preventScroll: true });
  }, [root, screen]);
}

interface PlayKeys {
  /** Con una confirmación abierta no hace nada: el foco y Escape son suyos. */
  blocked: boolean;
  onLeave: () => void;
  onBack: () => void;
  /** Elegir con las flechas: `first` es el lado izquierdo o de arriba. `null` si no hay duelo en pantalla. */
  onChoose: ((first: boolean) => void) | null;
}

/** Teclado: flechas para elegir, Z para volver al anterior y Escape para salir. */
export function usePlayKeys(root: RefObject<HTMLElement | null>, { blocked, onLeave, onBack, onChoose }: PlayKeys) {
  const keys = useRef<(event: KeyboardEvent) => void>(() => {});
  useEffect(() => {
    keys.current = (event) => {
      if (blocked || event.altKey || event.ctrlKey || event.metaKey) return;
      // Un diálogo encima del juego (reportar un enlace) se queda con sus teclas.
      const dialog = event.target instanceof Element ? event.target.closest("[role=dialog]") : null;
      if (dialog && dialog !== root.current) return;
      if (event.key === "Escape") {
        event.preventDefault();
        return onLeave();
      }
      if (event.key === "z" || event.key === "Z") return onBack();
      if (!onChoose) return;
      const first = event.key === "ArrowLeft" || event.key === "ArrowUp";
      if (!first && event.key !== "ArrowRight" && event.key !== "ArrowDown") return;
      // Con el foco en otro control, las flechas no eligen.
      const target = event.target as HTMLElement;
      if (target !== document.body && !target.closest("[data-arena]")) return;
      event.preventDefault();
      onChoose(first);
    };
  });
  useEffect(() => {
    const listener = (event: KeyboardEvent) => keys.current(event);
    document.addEventListener("keydown", listener);
    return () => document.removeEventListener("keydown", listener);
  }, []);
}

export function ExitButton({ onClick }: { onClick: () => void }) {
  const t = useTranslations("laminas.bracket");
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={t("exit")}
      title={t("exit")}
      className="flex size-11 shrink-0 items-center justify-center rounded text-paper-muted transition-colors hover:bg-ink-surface hover:text-paper"
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
        <path d="M6 6l12 12M18 6L6 18" />
      </svg>
    </button>
  );
}

/** «Ayuda y créditos», abierto hacia arriba desde el pie del juego. */
export function PlayCredits({ children }: { children: ReactNode }) {
  const t = useTranslations("laminas.bracket");
  return (
    <details className="font-data text-xs text-paper-muted">
      <summary className="flex min-h-11 cursor-pointer list-none items-center underline-offset-4 hover:text-paper hover:underline">{t("credits")}</summary>
      <div className="absolute bottom-full right-2 z-20 flex max-h-[60dvh] w-[min(24rem,calc(100vw-1rem))] flex-col gap-3 overflow-y-auto rounded border border-ink-border bg-ink-surface p-4">{children}</div>
    </details>
  );
}

/** Las fotos del duelo que sigue, cargándose mientras crece el ganador. */
export function PreloadPhotos({ items }: { items: readonly BracketItem[] }) {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute size-px overflow-hidden opacity-0">
      {items.map(({ id, face }) => (isPhotoSide("artist", face.imageKind) && face.imageUrl ? <AppImage key={id} src={face.imageUrl} alt="" fill loading="eager" sizes={HALF_SIZES} /> : null))}
    </div>
  );
}

const HALF_SIZES = "(min-width: 768px) 60vw, 100vw";
export const toCredited = (item: BracketItem) => ({ id: item.id, name: item.target.title, imageCredit: item.face.imageCredit });

/** Un lado del duelo: la foto o la carátula, el nombre y «Escuchar». Tocarlo elige. */
export function DuelHalf({
  item,
  entityType,
  second,
  chosen,
  state,
  disabled,
  detail,
  badge,
  label,
  entering = false,
  compact = false,
  onPick,
}: {
  item: BracketItem;
  entityType: BracketDetail["entityType"];
  second: boolean;
  chosen: boolean;
  state: "idle" | "won" | "lost";
  disabled: boolean;
  /** Lo que va junto al artista, debajo del nombre: su siembra o qué hace en el duelo. */
  detail?: string;
  /** Sobre el nombre: la racha de quien viene ganando. */
  badge?: ReactNode;
  /** Nombre del botón mientras no está elegido. */
  label?: string;
  /** Acaba de llegar: entra desde su lado. */
  entering?: boolean;
  /** Con otra cosa al lado: el nombre, más chico. */
  compact?: boolean;
  onPick: () => void;
}) {
  const t = useTranslations("laminas.bracket");
  const { face, target } = item;
  return (
    <div
      className={`relative min-h-0 min-w-0 basis-0 transition-[flex-grow,opacity,filter] duration-500 ease-out motion-reduce:transition-none ${
        state === "won" ? "grow-[1.9]" : state === "lost" ? "grow opacity-40 grayscale" : "grow"
      } ${
        entering
          ? `motion-safe:animate-[challenger-in_450ms_cubic-bezier(.2,.8,.2,1)] ${second ? "[--enter-y:100%] md:[--enter-x:100%]" : "[--enter-y:-100%] md:[--enter-x:-100%]"} md:[--enter-y:0]`
          : ""
      }`}
    >
      <button
        type="button"
        data-autofocus={second ? undefined : ""}
        aria-pressed={chosen}
        // Sin `disabled`: el foco no debe perderse mientras se guarda.
        aria-disabled={disabled || undefined}
        onClick={() => (disabled ? undefined : onPick())}
        className="group absolute inset-0 overflow-hidden text-left focus-visible:z-[5] focus-visible:outline focus-visible:outline-[3px] focus-visible:-outline-offset-[6px] focus-visible:outline-amber"
        style={{ backgroundColor: face.color }}
      >
        <NamedContent name={chosen ? t("chosen", { name: target.title }) : (label ?? t("choose", { name: target.title }))}>
          <span aria-hidden="true" className="absolute inset-0 flex items-center justify-center transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100">
            {isPhotoSide(entityType, face.imageKind) ? (
              face.imageUrl ? (
                <AppImage src={face.imageUrl} alt="" fill priority sizes={HALF_SIZES} className="object-cover object-[center_25%]" />
              ) : (
                <span className="pb-16 font-display text-[8rem] font-bold leading-none text-white/25 md:text-[14rem]">{face.initials}</span>
              )
            ) : (
              // La carátula a su tamaño de miniatura, nunca ampliada, sobre el color de su mitad.
              <span className="pb-20 md:pb-32">
                <CoverThumb
                  cover={face.imageUrl}
                  label=""
                  priority
                  className="size-36 rounded shadow-lg md:size-[250px] max-md:[@media(max-height:760px)]:size-24"
                  fallback={<span className="flex size-36 max-md:[@media(max-height:760px)]:size-24 items-center justify-center rounded bg-black/25 font-display text-5xl font-bold text-white md:size-[250px] md:text-7xl">{face.initials}</span>}
                />
              </span>
            )}
          </span>
          <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 via-40% to-transparent to-65%" />
          <span className={`absolute inset-x-0 bottom-0 z-[1] flex flex-col gap-1 px-5 md:px-10 md:pb-10 ${second ? "pb-4 md:items-end md:text-right" : "pb-9"}`}>
            {badge}
            <span
              className={`line-clamp-3 max-w-full text-balance break-words font-display font-bold leading-[1.15] tracking-tight ${chosen ? "text-amber" : "text-white"} ${
                target.title.length > 24
                  ? compact
                    ? "text-2xl lg:text-3xl"
                    : "text-2xl md:text-4xl"
                  : compact
                    ? "text-3xl lg:text-4xl xl:text-5xl"
                    : entityType === "artist" ? "text-4xl md:text-6xl xl:text-7xl" : "text-3xl md:text-5xl"
              }`}
            >
              {target.title}
            </span>
            <span className="max-w-full truncate font-data text-xs text-white md:text-sm">
              {/* Las bandas al final: si no caben, se corta su nombre y no la siembra. */}
              {[target.artistName, detail, ...item.bands].filter(Boolean).join(" · ")}
            </span>
          </span>
        </NamedContent>
      </button>
      {/* Hermano del botón de elegir, no hijo: escuchar nunca elige. Mientras crece el ganador no está. */}
      {state === "idle" ? (
        <ListenMenu
          name={target.title}
          artistName={target.artistName}
          link={item.listen}
          authenticated
          variant="label"
          align={second ? "right" : "left"}
          className={`absolute top-3 z-20 md:top-5 ${second ? "right-3 md:right-5" : "left-3 md:left-5"}`}
        />
      ) : null}
    </div>
  );
}
