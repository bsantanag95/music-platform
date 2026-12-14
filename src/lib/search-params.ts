// Lectura de los parámetros de la URL con la forma que Next entrega a una página. Sin "use client": las mismas funciones que
// validan los filtros corren en la página (servidor) y en el listado (cliente, `useUrlFilters`).

export type RawSearchParams = Record<string, string | string[] | undefined>;

/** Un parámetro repetido se ignora. */
export function singleParam(value: string | string[] | undefined): string | undefined {
  return typeof value === "string" ? value : undefined;
}

/** El valor si está en el vocabulario; si no, `undefined`. */
export function enumParam<T extends string>(value: string | string[] | undefined, allowed: readonly T[]): T | undefined {
  return (allowed as readonly unknown[]).includes(value) ? (value as T) : undefined;
}

export function toRawSearchParams(params: URLSearchParams): RawSearchParams {
  const raw: RawSearchParams = {};
  for (const key of new Set(params.keys())) {
    const values = params.getAll(key);
    raw[key] = values.length > 1 ? values : values[0];
  }
  return raw;
}
