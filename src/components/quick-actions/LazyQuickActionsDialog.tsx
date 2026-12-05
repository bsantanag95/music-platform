"use client";

import dynamic from "next/dynamic";

// Carga diferida del diálogo "+ Añadir" (auditoría de frontend, 2026-12-04). El diálogo y sus nueve paneles (listas,
// colección, recorridos, escucha, marcas, valoración…) se importaban de forma estática desde el Header y entraban en el
// JavaScript inicial de todas las páginas aunque casi nunca se abra. Todos sus disparadores lo montan solo al abrirlo, así que
// basta con pedir su código entonces. `preloadQuickActionsDialog` lo pide antes (al acercar el puntero o enfocar el botón)
// para que el primer clic no espere la red. Sin SSR: nunca se renderiza en el servidor (empieza cerrado).
const loadDialog = () => import("./QuickActionsDialog");

export const QuickActionsDialog = dynamic(() => loadDialog().then((module) => module.QuickActionsDialog), {
  ssr: false,
});

/** Adelanta la descarga del diálogo; idempotente (el navegador reutiliza el módulo ya pedido). */
export function preloadQuickActionsDialog(): void {
  void loadDialog();
}
