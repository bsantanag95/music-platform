"use client";

import { useCallback, useEffect, useRef } from "react";

/** Alto (px) de la franja junto al borde donde el arrastre desplaza la página. */
export const AUTOSCROLL_ZONE = 96;
/** Píxeles por cuadro en el borde mismo; baja hasta 0 en el límite interior de la franja. */
export const AUTOSCROLL_MAX_STEP = 22;

/**
 * Cuánto desplazar la página en un cuadro según dónde está el puntero.
 * `top` es el borde superior útil (bajo la cabecera fija) y `bottom` el inferior de la ventana.
 * Negativo sube, positivo baja, 0 fuera de las franjas.
 */
export function autoscrollStep(y: number, top: number, bottom: number, zone = AUTOSCROLL_ZONE, max = AUTOSCROLL_MAX_STEP): number {
  if (bottom - top < zone * 2) zone = Math.max(0, (bottom - top) / 3);
  if (zone <= 0) return 0;
  if (y < top + zone) return -Math.ceil(max * Math.min(1, (top + zone - y) / zone));
  if (y > bottom - zone) return Math.ceil(max * Math.min(1, (y - (bottom - zone)) / zone));
  return 0;
}

/** Borde inferior de la cabecera fija: el arrastre nativo solo desplaza en el borde de la ventana, que queda tapado por ella. */
function stickyHeaderBottom(): number {
  const header = document.querySelector("header");
  if (!header || getComputedStyle(header).position !== "sticky") return 0;
  return Math.max(0, header.getBoundingClientRect().bottom);
}

/**
 * Desplaza la página mientras se arrastra un elemento cerca del borde superior o inferior.
 * El arrastre nativo de HTML apenas lo hace (y nada bajo una cabecera fija), lo que hace muy difícil
 * llevar un disco desde la bandeja hasta los primeros niveles. `start` va en `onDragStart`, `stop` en `onDragEnd`.
 */
export function useDragAutoscroll() {
  const pointerY = useRef<number | null>(null);
  const frame = useRef<number | null>(null);
  const cleanup = useRef<(() => void) | null>(null);

  const stop = useCallback(() => {
    cleanup.current?.();
    cleanup.current = null;
  }, []);

  const start = useCallback(() => {
    stop();
    pointerY.current = null;
    const onDragOver = (event: DragEvent) => {
      // Algunos navegadores mandan (0,0) en el último dragover; no es una posición real.
      if (event.clientX === 0 && event.clientY === 0) return;
      pointerY.current = event.clientY;
    };
    const tick = () => {
      const y = pointerY.current;
      if (y !== null) {
        const step = autoscrollStep(y, stickyHeaderBottom(), window.innerHeight);
        if (step !== 0) window.scrollBy(0, step);
      }
      frame.current = requestAnimationFrame(tick);
    };
    document.addEventListener("dragover", onDragOver);
    document.addEventListener("drop", stop);
    frame.current = requestAnimationFrame(tick);
    cleanup.current = () => {
      document.removeEventListener("dragover", onDragOver);
      document.removeEventListener("drop", stop);
      if (frame.current !== null) cancelAnimationFrame(frame.current);
      frame.current = null;
      pointerY.current = null;
    };
  }, [stop]);

  useEffect(() => stop, [stop]);

  return { start, stop };
}
