// Rate limiting de entrada, en memoria del proceso (docs/02-architecture/auth.md sección 4). Las claves son por usuario,
// por identificador y por IP; la IP sale de `getAuthClientIp` y solo existe detrás de un proxy de confianza configurado.

type Attempt = { at: number };

const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 10;
const MAX_KEYS = 10_000;
const attempts = new Map<string, Attempt[]>();
let operationsSincePrune = 0;

export interface AttemptLimitOptions {
  /** Intentos permitidos por ventana (por defecto 10). */
  max?: number;
  /** Duración de la ventana en milisegundos (por defecto 15 minutos). */
  windowMs?: number;
}

export function consumeAuthAttempt(keys: string[], now = Date.now(), options: AttemptLimitOptions = {}): boolean {
  const max = options.max ?? MAX_ATTEMPTS;
  const windowMs = options.windowMs ?? WINDOW_MS;
  operationsSincePrune++;
  if (operationsSincePrune >= 100) {
    operationsSincePrune = 0;
    pruneAttempts(now);
  }

  const primaryKey = keys[0];
  if (primaryKey && !consumeKey(primaryKey, now, max, windowMs)) return false;

  let allowed = true;
  for (const key of keys.slice(1)) {
    if (!consumeKey(key, now, max, windowMs)) allowed = false;
  }
  return allowed;
}

export function clearAuthAttempts(keys?: string[]): void {
  if (!keys) {
    attempts.clear();
    return;
  }
  for (const key of keys) attempts.delete(key);
}

/**
 * Error de configuración del rate limiting por IP: en producción `AUTH_TRUSTED_PROXY` debe decir explícitamente cuántos
 * proxies de confianza hay delante (0 si ninguno). Sin esa decisión no hay forma de saber la IP del cliente: Next 15 no
 * la expone en los route handlers (`request.ip` ya no existe), así que la única fuente es `X-Forwarded-For`.
 */
export class AuthProxyConfigError extends Error {
  readonly code = "AUTH_PROXY_CONFIG_MISSING" as const;

  constructor(value: string | undefined) {
    super(
      value === undefined
        ? "Falta AUTH_TRUSTED_PROXY: el número de proxies de confianza delante de la app (0 si ninguno)"
        : `AUTH_TRUSTED_PROXY inválido: "${value}" (un entero de 0 a 10)`,
    );
    this.name = "AuthProxyConfigError";
  }
}

const MAX_TRUSTED_PROXIES = 10;

/**
 * Proxies de confianza delante de la app (`AUTH_TRUSTED_PROXY`). Sin valor: 0 fuera de producción; en producción falla
 * cerrado (`AuthProxyConfigError`), igual que el email y el almacenamiento: no se despliega sin decidirlo.
 */
export function trustedProxyHops(env: NodeJS.ProcessEnv = process.env): number {
  const value = env.AUTH_TRUSTED_PROXY?.trim();
  if (value === undefined || value === "") {
    if (env.NODE_ENV === "production") throw new AuthProxyConfigError(undefined);
    return 0;
  }
  const hops = Number(value);
  if (!Number.isInteger(hops) || hops < 0 || hops > MAX_TRUSTED_PROXIES) throw new AuthProxyConfigError(value);
  return hops;
}

/**
 * IP del cliente, o `null` si no se puede saber. Con `hops` proxies de confianza, la IP es la entrada de
 * `X-Forwarded-For` en esa posición contando desde la derecha: cada proxy AÑADE la IP de quien le habló, así que las de
 * la izquierda las escribe el cliente y se pueden falsificar. Sin proxies (o sin la cabecera) es `null`.
 */
export function getAuthClientIp(headers: Headers): string | null {
  const hops = trustedProxyHops();
  if (hops === 0) return null;
  const chain = (headers.get("x-forwarded-for") ?? "")
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
  const candidate = chain[chain.length - hops];
  return candidate && isIpAddress(candidate) ? candidate : null;
}

const IPV4 = /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;

/**
 * ¿Es una dirección IPv4 o IPv6? Validación propia y sin `node:net`: este módulo también lo importa
 * `src/instrumentation.ts`, que Next compila además para el runtime edge.
 */
export function isIpAddress(value: string): boolean {
  if (IPV4.test(value)) return true;
  if (value.length > 45 || !value.includes(":") || !/^[0-9a-fA-F:.]+$/.test(value)) return false;
  // IPv6: como mucho un «::», grupos de 1–4 hex y, opcionalmente, una IPv4 embebida al final.
  if (value.includes(":::") || (value.match(/::/g) ?? []).length > 1) return false;
  const groups = value.split(":");
  const last = groups[groups.length - 1]!;
  const embedded = last.includes(".");
  if (embedded && !IPV4.test(last)) return false;
  const hexGroups = embedded ? groups.slice(0, -1) : groups;
  if (!hexGroups.every((group) => group === "" || /^[0-9a-fA-F]{1,4}$/.test(group))) return false;
  const filled = hexGroups.filter((group) => group !== "").length + (embedded ? 2 : 0);
  return value.includes("::") ? filled < 8 : filled === 8;
}

/**
 * Clave por IP para `consumeAuthAttempt`, o ninguna si la IP no se conoce. Una IP desconocida NO es una clave: si lo
 * fuera, todos los clientes sin IP compartirían el mismo contador y el intento número 11 de cualquiera bloquearía a todos.
 */
export function ipAttemptKeys(scope: string, ip: string | null): string[] {
  return ip ? [`${scope}:ip:${ip}`] : [];
}

function pruneAttempts(now: number): void {
  for (const [key, items] of attempts) {
    const recent = items.filter((item) => now - item.at < WINDOW_MS);
    if (recent.length) attempts.set(key, recent);
    else attempts.delete(key);
  }
}

function consumeKey(key: string, now: number, max: number, windowMs: number): boolean {
  const recent = (attempts.get(key) ?? []).filter((item) => now - item.at < windowMs);
  if (recent.length >= max) {
    attempts.set(key, recent);
    return false;
  }

  recent.push({ at: now });
  if (attempts.has(key) || attempts.size < MAX_KEYS || admitKey(now)) {
    attempts.set(key, recent);
    return true;
  }

  // No expulsamos claves activas: una clave nueva no puede desplazar el estado existente.
  return false;
}

function admitKey(now: number): boolean {
  for (const [key, items] of attempts) {
    if (!items.some((item) => now - item.at < WINDOW_MS)) {
      attempts.delete(key);
      return true;
    }
  }
  return false;
}
