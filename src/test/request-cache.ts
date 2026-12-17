// Doble de `cache()` de React para probar lo que se comparte en una petición. Fuera de un render de servidor el de verdad no memoiza, así que
// un test no vería ni el ahorro ni una clave mal elegida. Este memoiza por argumentos (identidad, como React; también los rechazos) mientras
// dura `inRequest(fn)` y no hace nada fuera de él. Dos peticiones simultáneas no comparten nada.

import { AsyncLocalStorage } from "node:async_hooks";

type Entry = { args: unknown[]; value: unknown };

const requests = new AsyncLocalStorage<Map<unknown, Entry[]>>();

export function requestCache<Args extends unknown[], Result>(fn: (...args: Args) => Result): (...args: Args) => Result {
  return (...args) => {
    const store = requests.getStore();
    if (!store) return fn(...args);
    let entries = store.get(fn);
    if (!entries) store.set(fn, (entries = []));
    const hit = entries.find((entry) => entry.args.length === args.length && entry.args.every((arg, i) => Object.is(arg, args[i])));
    if (hit) return hit.value as Result;
    const value = fn(...args);
    entries.push({ args, value });
    return value;
  };
}

/** Corre `fn` como una petición nueva. */
export function inRequest<T>(fn: () => Promise<T>): Promise<T> {
  return requests.run(new Map(), fn);
}
