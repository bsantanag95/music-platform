"use client";

import { createContext, useContext } from "react";

/**
 * Nombres de los dos lados del duelo cuyos comentarios se muestran (openspec: add-tournaments-phase1, spec comment-box): la fila del
 * comentario los lee para decir «votó por X» sin pasar el duelo por cada componente intermedio (lista, hilo, respuesta).
 */
export interface DuelSideNames {
  a: string;
  b: string;
}

const DuelSidesContext = createContext<DuelSideNames | null>(null);

export const DuelSidesProvider = DuelSidesContext.Provider;

/** Lados del duelo en curso, o `null` fuera de un duelo. */
export function useDuelSideNames(): DuelSideNames | null {
  return useContext(DuelSidesContext);
}
