"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { toRawSearchParams, type RawSearchParams } from "@/lib/search-params";

/**
 * Filtros con los que arranca un listado: los de la URL, no los que resolvió el servidor. Al volver atrás, Next monta la página
 * guardada, con las props de cuando se pidió, pero la URL trae los filtros que se eligieron después. En la primera carga
 * coinciden, porque `parse` es la misma función que usa la página. Solo se leen al montar.
 */
export function useUrlFilters<T>(parse: (params: RawSearchParams) => T, fallback: T): T {
  // `null` fuera del App Router (pruebas sin router).
  const searchParams = useSearchParams() as URLSearchParams | null;
  const [filters] = useState<T>(() => (searchParams ? parse(toRawSearchParams(searchParams)) : fallback));
  return filters;
}
