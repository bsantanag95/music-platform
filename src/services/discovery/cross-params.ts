import { GENRE_FAMILIES, type FamilyKey } from "@/services/genres/families";
import { isValidDecade } from "./constants";

// Contrato de URL del cruce de género y década de la portada de `/explore` (`?cruce=rock-1970`, openspec:
// redesign-explore-cross-phase1). Módulo puro: lo comparten el servicio, la página y el componente cliente.

export interface Cross {
  /** Familia de sonido. */
  sound: FamilyKey;
  /** Año de inicio de la década; `null` = todas las épocas. */
  decade: number | null;
}

/** Familias que pueden cruzarse, en el orden de la taxonomía: solo las de sonido. */
export const CROSS_SOUNDS: readonly FamilyKey[] = GENRE_FAMILIES.filter((family) => family.axis === "sound").map((family) => family.key);

export function parseSound(value: string | null | undefined): FamilyKey | null {
  return CROSS_SOUNDS.find((key) => key === value) ?? null;
}

/** Clave estable de un cruce y valor de `?cruce=`: `rock-1970`, o `rock` con todas las épocas. */
export function crossKey({ sound, decade }: Cross): string {
  return decade === null ? sound : `${sound}-${decade}`;
}

/** Lee `?cruce=`. Las familias llevan guiones (`hip-hop`): el último solo separa la década si lo que sigue es una década. */
export function parseCross(value: string | null | undefined): Cross | null {
  if (!value) return null;
  const match = /^(.+)-(\d{4})$/.exec(value);
  const decade = match ? Number(match[2]) : null;
  if (decade !== null && !isValidDecade(decade)) return null;
  const sound = parseSound(match ? match[1] : value);
  return sound ? { sound, decade } : null;
}

/** Portada abierta en ese cruce; el ancla la usa quien navega sin JavaScript. */
export function crossHref(cross: Cross): string {
  return `/explore?cruce=${crossKey(cross)}#generos`;
}

/** Listado completo del cruce. */
export function crossListHref({ sound, decade }: Cross): string {
  return decade === null ? `/explore?familia=${sound}` : `/explore?familia=${sound}&decada=${decade}`;
}

/** Otro cruce al azar, distinto del actual; `null` si no hay otro. */
export function randomCross(keys: readonly string[], currentKey: string, random: () => number = Math.random): Cross | null {
  const others = keys.filter((key) => key !== currentKey);
  return parseCross(others[Math.floor(random() * others.length)]);
}
