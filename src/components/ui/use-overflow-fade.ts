"use client";

import { useCallback, useEffect, useRef, useState } from "react";

// Máscara del borde derecho de una fila con desplazamiento horizontal: se aplica mientras la fila desborda y no se llegó al
// final, para indicar que hay más elementos fuera de la vista.
export const OVERFLOW_FADE_CLASS = "[mask-image:linear-gradient(to_right,black_80%,transparent)]";

// `fadeEnd` es `true` mientras el contenedor desborda en horizontal y quedan elementos fuera a la derecha. Lo comparten la
// barra de pestañas y los chips de tipo de `/activity` (redesign-activity-phase1; antes vivía dentro de `ActivityTabs`).
export function useOverflowFade<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [fadeEnd, setFadeEnd] = useState(false);

  const update = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    setFadeEnd(el.scrollLeft + el.clientWidth < el.scrollWidth - 1);
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    update();
    el.addEventListener("scroll", update, { passive: true });
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(update);
    observer?.observe(el);
    return () => {
      el.removeEventListener("scroll", update);
      observer?.disconnect();
    };
  }, [update]);

  return { ref, fadeEnd };
}
