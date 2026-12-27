import { log } from "@/lib/log";
/**
 * Caché en memoria con vigencia, para lecturas pesadas y poco cambiantes de páginas públicas (las carátulas y los géneros
 * de las familias de `/explore`, la popularidad, las tendencias). Sin dependencias ni infraestructura: el valor vive en la
 * instancia y se recalcula al vencer o al reiniciarla.
 *
 * - **Fresco** (dentro de la vigencia): devuelve el valor guardado, sin leer.
 * - **Stale-while-revalidate**: vencido pero dentro de `staleMs`, devuelve el valor anterior al instante y lo recalcula en
 *   segundo plano. Nadie espera el recálculo: antes, la primera visita tras el vencimiento pagaba la consulta entera.
 * - **Request coalescing**: las llamadas simultáneas comparten una sola lectura (promesa en vuelo), también la de fondo.
 * - **Último valor bueno**: si una lectura falla y hay un valor anterior, se sigue sirviendo (y se reintenta en la próxima
 *   llamada); `onError` (el valor degradado, p. ej. un mapa vacío) solo cuando nunca hubo uno.
 * - **TTL con jitter**: cada carga vence entre `ttlMs × (1 − jitter)` y `ttlMs`. Todas las cachés nacen al arrancar el
 *   servidor; sin jitter vencerían a la vez y recalcularían juntas (una estampida contra la base cada `ttlMs`).
 */
export interface TtlCache<T> {
  /** El valor vigente o una lectura nueva. `now` es inyectable para probar el vencimiento sin reloj. */
  get(now?: number): Promise<T>;
  /** Vacía la caché (solo para pruebas). */
  reset(): void;
}

/** Fracción del TTL que se recorta al azar en cada carga (0,1 = hasta un 10 % antes). */
export const DEFAULT_TTL_JITTER = 0.1;

export function createTtlCache<T>(options: {
  ttlMs: number;
  load: () => Promise<T>;
  /** Valor que se devuelve (sin guardarlo) si la lectura falla y no hay ningún valor anterior. */
  onError: () => T;
  /** Mensaje del registro de errores. */
  errorLabel: string;
  /** Cuánto tiempo, pasada la vigencia, se sirve el valor anterior mientras se recalcula. Por defecto, un TTL más. */
  staleMs?: number;
  /** Fracción de jitter del TTL (0 la desactiva). Por defecto `DEFAULT_TTL_JITTER`. */
  jitter?: number;
  /** Fuente de azar del jitter (inyectable en pruebas). */
  random?: () => number;
}): TtlCache<T> {
  const staleMs = options.staleMs ?? options.ttlMs;
  const jitter = Math.min(Math.max(options.jitter ?? DEFAULT_TTL_JITTER, 0), 0.5);
  const random = options.random ?? Math.random;
  let cached: { value: T; freshUntil: number; staleUntil: number } | null = null;
  let inFlight: Promise<T> | null = null;

  function refresh(now: number): Promise<T> {
    inFlight ??= options
      .load()
      .then((value) => {
        const ttl = options.ttlMs * (1 - jitter * random());
        cached = { value, freshUntil: now + ttl, staleUntil: now + ttl + staleMs };
        return value;
      })
      .catch((error) => {
        log.error(options.errorLabel, { error });
        // El último valor bueno sigue vigente como stale: la próxima llamada reintenta sin dejar la página vacía.
        return cached ? cached.value : options.onError();
      })
      .finally(() => {
        inFlight = null;
      });
    return inFlight;
  }

  return {
    async get(now: number = Date.now()): Promise<T> {
      if (cached && now < cached.freshUntil) return cached.value;
      if (cached && now < cached.staleUntil) {
        void refresh(now);
        return cached.value;
      }
      return refresh(now);
    },
    reset() {
      cached = null;
      inFlight = null;
    },
  };
}

export interface KeyedTtlCache<T> {
  get(key: string, now?: number): Promise<T>;
  /** Vacía la caché (solo para pruebas). */
  reset(): void;
}

/**
 * Una `createTtlCache` por clave (un género, un artista…), con tope: al superarlo se descarta la clave usada hace más tiempo. Para claves que
 * vienen de la URL, donde un mapa sin tope crecería con cada página visitada.
 */
export function createKeyedTtlCache<T>(options: {
  ttlMs: number;
  maxEntries: number;
  load: (key: string) => Promise<T>;
  onError: () => T;
  errorLabel: string;
  jitter?: number;
}): KeyedTtlCache<T> {
  const { maxEntries, load, ...shared } = options;
  const caches = new Map<string, TtlCache<T>>();
  return {
    get(key, now) {
      const cache = caches.get(key) ?? createTtlCache<T>({ ...shared, load: () => load(key) });
      // Se reinserta al final: el primero del mapa es siempre el menos reciente.
      caches.delete(key);
      caches.set(key, cache);
      if (caches.size > maxEntries) caches.delete(caches.keys().next().value!);
      return cache.get(now);
    },
    reset: () => caches.clear(),
  };
}
