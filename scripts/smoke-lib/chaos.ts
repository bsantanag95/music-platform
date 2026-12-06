// Inyección de fallos para los smoke tests de tolerancia a fallos (auditoría de testing, fase 2; ADR 0074).
//
// Los fallos se inyectan dentro del proceso, sin dependencias nuevas:
// - APIs externas: `installFaultyFetch` reemplaza `global.fetch` y decide por proveedor (MusicBrainz, Wikimedia,
//   ListenBrainz) si responde bien, con 503, con un error de red o sin responder nunca (solo termina cuando la
//   `signal` de la petición se aborta, como un servidor colgado ante el timeout del cliente).
// - `next/server.after`: fuera de Next no existe. `captureAfter` lo reemplaza por una cola que el script vacía cuando
//   quiere (`drain`), así el trabajo en segundo plano corre de verdad y se ve si falla.
// - Rechazos no atrapados: `trackUnhandledRejections` los anota; un fallo en segundo plano no debe dejar ninguno.
//
// Los fallos de Postgres (conexiones terminadas, bloqueos, pool agotado) se provocan con SQL real desde una conexión
// aparte en el propio smoke test (`smoke-test-chaos-db.ts`).
import { createRequire } from "node:module";

export type Provider = "musicbrainz" | "wikimedia" | "listenbrainz";
export type FaultMode = "ok" | "http503" | "network" | "hang";

export interface FetchCall {
  provider: Provider;
  url: URL;
}

export interface FaultyFetch {
  /** Modo actual de cada proveedor; se cambia entre escenarios. */
  mode: Record<Provider, FaultMode>;
  /** Respuesta del modo `ok` (por defecto, `{}`). */
  okBody: (call: FetchCall) => unknown;
  /** Demora del modo `ok`, en ms. */
  okDelayMs: number;
  /** `Retry-After` del modo `http503` (segundos); `null` para no mandarlo. */
  retryAfterSeconds: number | null;
  calls: FetchCall[];
  /** Llamadas a un proveedor desde `since` (un índice de `calls`). */
  callsTo(provider: Provider, since?: number): FetchCall[];
  restore(): void;
}

function providerOf(url: URL): Provider | null {
  const host = url.hostname;
  if (host === "musicbrainz.org" || host.endsWith(".musicbrainz.org")) return "musicbrainz";
  if (host.endsWith("listenbrainz.org")) return "listenbrainz";
  if (host.endsWith("wikipedia.org") || host.endsWith("wikidata.org") || host.endsWith("wikimedia.org")) return "wikimedia";
  return null;
}

/** Como un `fetch` real ante un servidor que nunca responde: termina solo cuando se aborta la petición. */
function hangUntilAborted(signal: AbortSignal | null | undefined): Promise<Response> {
  return new Promise<Response>((_, reject) => {
    if (!signal) return; // Sin señal, cuelga para siempre: ningún cliente de la app pide sin timeout.
    const abort = () => reject(signal.reason ?? new DOMException("Aborted", "AbortError"));
    if (signal.aborted) abort();
    else signal.addEventListener("abort", abort, { once: true });
  });
}

export function installFaultyFetch(): FaultyFetch {
  const original = global.fetch;
  const state: FaultyFetch = {
    mode: { musicbrainz: "ok", wikimedia: "ok", listenbrainz: "ok" },
    okBody: () => ({}),
    okDelayMs: 0,
    retryAfterSeconds: null,
    calls: [],
    callsTo(provider, since = 0) {
      return state.calls.slice(since).filter((call) => call.provider === provider);
    },
    restore() {
      global.fetch = original;
    },
  };
  global.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(input instanceof Request ? input.url : input.toString());
    const provider = providerOf(url);
    // Ninguna petición sale a internet: un destino desconocido es un error del propio smoke test.
    if (!provider) throw new Error(`chaos: petición inesperada a ${url.hostname}`);
    const call = { provider, url };
    state.calls.push(call);
    switch (state.mode[provider]) {
      case "http503":
        return new Response("Service Unavailable", {
          status: 503,
          headers: state.retryAfterSeconds === null ? {} : { "Retry-After": String(state.retryAfterSeconds) },
        });
      case "network":
        // Lo mismo que lanza `fetch` ante un DNS que no resuelve o una conexión rechazada.
        throw new TypeError("fetch failed");
      case "hang":
        return hangUntilAborted(init?.signal ?? (input instanceof Request ? input.signal : undefined));
      case "ok": {
        if (state.okDelayMs > 0) await new Promise((resolve) => setTimeout(resolve, state.okDelayMs));
        return new Response(JSON.stringify(state.okBody(call)), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
    }
  }) as typeof fetch;
  return state;
}

export interface CapturedAfter {
  pending: number;
  /** Corre lo programado con `after()` (también lo que se programe mientras tanto) y devuelve los errores. */
  drain(): Promise<unknown[]>;
}

/**
 * Reemplaza `after` de `next/server` por una cola propia. Instalar ANTES de importar código de la app (usa el mismo
 * patrón `nodeModule._load` que `smoke-test-routes.ts`).
 */
export function captureAfter(): CapturedAfter {
  const queue: (() => unknown)[] = [];
  const req = createRequire(import.meta.url);
  const nodeModule = req("node:module") as {
    _load: (request: string, parent: object | null, isMain: boolean) => unknown;
  };
  const originalLoad = nodeModule._load;
  nodeModule._load = function (request, parent, isMain) {
    const loaded = originalLoad.call(this, request, parent, isMain);
    if (request === "next/server") {
      return {
        ...(loaded as Record<string, unknown>),
        after: (task: unknown) => {
          if (typeof task === "function") queue.push(task as () => unknown);
        },
      };
    }
    return loaded;
  };
  return {
    get pending() {
      return queue.length;
    },
    async drain() {
      const errors: unknown[] = [];
      while (queue.length > 0) {
        const batch = queue.splice(0);
        const results = await Promise.allSettled(batch.map((task) => Promise.resolve().then(task)));
        for (const result of results) if (result.status === "rejected") errors.push(result.reason);
      }
      return errors;
    },
  };
}

export interface UnhandledTracker {
  readonly rejections: unknown[];
  stop(): void;
}

export function trackUnhandledRejections(): UnhandledTracker {
  const rejections: unknown[] = [];
  const onRejection = (reason: unknown) => {
    rejections.push(reason);
  };
  process.on("unhandledRejection", onRejection);
  return {
    rejections,
    stop() {
      process.off("unhandledRejection", onRejection);
    },
  };
}

/**
 * Orden de llegada de varias promesas, sin medir tiempos (un umbral de milisegundos es una fuente de intermitencia en
 * un runner compartido; ver `ci-list.test.ts`). `track(p)` devuelve la misma promesa y anota en qué puesto terminó.
 */
export function finishOrder() {
  let next = 0;
  return {
    track<T>(promise: Promise<T>): Promise<{ value: T; position: number }> {
      return promise.then((value) => ({ value, position: next++ }));
    },
  };
}

/** ¿Es el cuerpo de error estándar de la API (`{ error, code }`, docs/04-api/errors.md)? */
export function isErrorBody(body: unknown, code?: string): boolean {
  if (typeof body !== "object" || body === null) return false;
  const { error, code: actual } = body as { error?: unknown; code?: unknown };
  return typeof error === "string" && typeof actual === "string" && (code === undefined || actual === code);
}
