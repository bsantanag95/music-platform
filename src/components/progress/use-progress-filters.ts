"use client";

import { useCallback, useEffect, useState } from "react";
import { afterRouterMount, replaceSearchParams } from "@/lib/router-url";
import type { RawSearchParams } from "@/lib/search-params";
import { useUrlFilters } from "@/lib/use-url-filters";

export type ProgressFilterValues = Record<string, string>;

function writeToUrl(values: ProgressFilterValues, defaults: ProgressFilterValues) {
  const params = new URLSearchParams(window.location.search);
  for (const [key, value] of Object.entries(values)) {
    const trimmed = value.trim();
    if (trimmed && trimmed !== defaults[key]) params.set(key, trimmed);
    else params.delete(key);
  }
  replaceSearchParams(params);
}

// Filtros locales de un listado de /me/progress (búsqueda, orden y estado) reflejados en la URL con `replaceState`, sin
// crear historial y conservando `tab`; solo se escribe lo que difiere del defecto (openspec: refine-progress-page-phase1,
// D5). La página valida los parámetros con `parse` y los pasa como `initial`; el filtrado sigue siendo local.
export function useProgressFilters<T extends ProgressFilterValues>(
  defaults: T,
  parse: (params: RawSearchParams) => Partial<T>,
  initial?: Partial<T>,
) {
  const urlFilters = useUrlFilters<Partial<T> | undefined>(parse, initial);
  const [values, setValues] = useState<T>(() => ({ ...defaults, ...urlFilters }));

  useEffect(() => {
    return afterRouterMount(() => writeToUrl(values, defaults));
    // `defaults` es una constante del módulo que llama: solo importa el cambio de valores.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [values]);

  const set = useCallback(<K extends keyof T>(key: K, value: T[K]) => {
    setValues((current) => (current[key] === value ? current : { ...current, [key]: value }));
  }, []);

  return [values, set] as const;
}
