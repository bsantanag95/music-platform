"use client";

import { useSyncExternalStore } from "react";

// ¿Se cerró la bienvenida en esta pestaña? (openspec: hide-welcome-exit-after-closing). El Header vive en el layout, fuera del
// árbol de `WelcomeFlow`, y decide su variante de foco solo por la ruta: sin este aviso seguía ofreciendo «Terminar más
// tarde» en el resumen, con el onboarding ya cerrado. Estado del cliente, sin persistencia: al volver a `/welcome` con el
// onboarding cerrado, el servidor redirige a Inicio.
let closed = false;
const listeners = new Set<() => void>();

export function setWelcomeClosed(value: boolean): void {
  if (closed === value) return;
  closed = value;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** `true` cuando la bienvenida de esta pestaña ya se cerró (muestra el resumen). En el servidor, siempre `false`. */
export function useWelcomeClosed(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => closed,
    () => false,
  );
}
