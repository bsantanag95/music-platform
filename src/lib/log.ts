import { pgErrorCode, safeErrorMessage } from "@/db/errors";
import { defineCounter } from "./metrics";
import { currentRequestContext } from "./request-context";

// Registro estructurado del servidor (ADR 0071, docs/06-operations/observability.md). Toda línea de registro de `src/`
// pasa por aquí: ESLint prohíbe `console` fuera de este módulo.
//
// - En producción, una línea JSON por evento (`time`, `level`, `msg`, contexto y campos): la lee cualquier colector de
//   logs (el del hosting, Loki, Better Stack) sin reglas de parseo. En desarrollo, texto legible.
// - Dentro de una petición a la API, cada línea lleva `requestId`, `method` y `route` (`@/lib/request-context`).
// - Un `Error` en los campos se serializa con el mensaje seguro de `safeErrorMessage` (el de un fallo de consulta trae
//   los parámetros: emails, hashes, tokens) y la pila sin las líneas del mensaje.
// - Las claves con nombre de secreto o de dato personal (`password`, `token`, `cookie`, `email`…) se reemplazan.
// - Cada advertencia y cada error suma en `app_log_events_total`: la tasa de errores es la primera alerta.

export type LogLevel = "debug" | "info" | "warn" | "error";
export type LogFields = Record<string, unknown>;

const LEVELS: Record<LogLevel, number> = { debug: 10, info: 20, warn: 30, error: 40 };

const SENSITIVE_KEY = /pass(word)?|token|secret|authorization|cookie|api[-_]?key|e-?mail/i;
const REDACTED = "[redactado]";
const MAX_DEPTH = 4;

const logEvents = defineCounter("app_log_events_total", "Líneas de registro de nivel warn o error, por nivel.");

function minimumLevel(): number {
  const configured = process.env.LOG_LEVEL?.toLowerCase();
  if (configured && configured in LEVELS) return LEVELS[configured as LogLevel];
  // En los tests, una línea de acceso por cada handler ejercitado solo taparía los fallos.
  return process.env.NODE_ENV === "test" ? LEVELS.warn : LEVELS.info;
}

function jsonFormat(): boolean {
  const format = process.env.LOG_FORMAT?.toLowerCase();
  if (format === "json") return true;
  if (format === "pretty") return false;
  return process.env.NODE_ENV === "production";
}

/** Pila sin las primeras líneas, que repiten el mensaje (y el de drizzle trae la consulta con sus parámetros). */
function frames(stack: string | undefined): string | undefined {
  if (!stack) return undefined;
  const lines = stack.split("\n");
  const first = lines.findIndex((line) => /^\s+at /.test(line));
  return first === -1 ? undefined : lines.slice(first).map((line) => line.trim()).join("\n");
}

/** Un error, en una forma apta para registrar: tipo, mensaje seguro, código de Postgres, `digest` de Next y pila. */
/** Nunca lanza: un registro que falla taparía el error que intentaba contar. */
function attempt<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

export function serializeError(error: unknown, depth = 0): Record<string, unknown> {
  if (!(error instanceof Error)) return { message: attempt(() => safeErrorMessage(error), String(error)) };
  const out: Record<string, unknown> = { type: error.name, message: attempt(() => safeErrorMessage(error), error.message) };
  const ownCode = (error as { code?: unknown }).code;
  const code = attempt(() => pgErrorCode(error), undefined) ?? (typeof ownCode === "string" ? ownCode : undefined);
  if (code) out.code = code;
  const { digest } = error as { digest?: unknown };
  if (typeof digest === "string") out.digest = digest;
  const stack = frames(error.stack);
  if (stack) out.stack = stack;
  // Un nivel de `cause` basta para ver el error de origen; drizzle ya queda resuelto en `safeErrorMessage`.
  if (error.cause !== undefined && depth === 0 && error.name !== "DrizzleQueryError") {
    out.cause = serializeError(error.cause, depth + 1);
  }
  return out;
}

function sanitize(value: unknown, depth: number): unknown {
  if (value instanceof Error) return serializeError(value);
  if (value === null || typeof value !== "object") {
    return typeof value === "bigint" ? value.toString() : value;
  }
  if (value instanceof Date) return value.toISOString();
  if (depth >= MAX_DEPTH) return "[…]";
  if (Array.isArray(value)) return value.map((item) => sanitize(item, depth + 1));
  const out: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value)) {
    out[key] = SENSITIVE_KEY.test(key) ? REDACTED : sanitize(item, depth + 1);
  }
  return out;
}

/** El registro que se escribe: contexto de la petición, luego los campos (que no pueden pisar `time`, `level`, `msg`). */
export function buildRecord(level: LogLevel, msg: string, fields: LogFields | undefined, time: Date): Record<string, unknown> {
  const context = currentRequestContext();
  const record: Record<string, unknown> = { time: time.toISOString(), level, msg };
  if (context) Object.assign(record, context);
  const clean = fields ? (sanitize(fields, 0) as Record<string, unknown>) : {};
  for (const [key, value] of Object.entries(clean)) {
    if (key === "time" || key === "level" || key === "msg") record[`field_${key}`] = value;
    else record[key] = value;
  }
  return record;
}

function pretty(record: Record<string, unknown>): string {
  const { time, level, msg, ...rest } = record;
  const clock = String(time).slice(11, 23);
  const stacks: string[] = [];
  const pairs = Object.entries(rest).map(([key, value]) => {
    if (value && typeof value === "object" && "stack" in value) {
      const { stack, ...error } = value as { stack?: string };
      if (stack) stacks.push(stack.replace(/^/gm, "    "));
      return `${key}=${JSON.stringify(error)}`;
    }
    return `${key}=${typeof value === "string" ? value : JSON.stringify(value)}`;
  });
  const head = `${clock} ${String(level).toUpperCase().padEnd(5)} ${String(msg)}${pairs.length ? " " + pairs.join(" ") : ""}`;
  return stacks.length ? `${head}\n${stacks.join("\n")}` : head;
}

function safeStringify(record: Record<string, unknown>): string {
  try {
    return JSON.stringify(record);
  } catch {
    // Un ciclo o un valor raro no debe perder la línea: queda al menos el mensaje.
    return JSON.stringify({ time: record.time, level: record.level, msg: record.msg, logError: "campos no serializables" });
  }
}

function write(level: LogLevel, msg: string, fields?: LogFields): void {
  if (level === "warn" || level === "error") logEvents.inc({ level });
  if (LEVELS[level] < minimumLevel()) return;
  let line: string;
  try {
    const record = buildRecord(level, msg, fields, new Date());
    line = jsonFormat() ? safeStringify(record) : pretty(record);
  } catch {
    line = safeStringify({ time: new Date().toISOString(), level, msg, logError: "no se pudieron serializar los campos" });
  }
  /* eslint-disable no-console -- único punto de salida del registro */
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
  /* eslint-enable no-console */
}

export const log = {
  debug: (msg: string, fields?: LogFields) => write("debug", msg, fields),
  info: (msg: string, fields?: LogFields) => write("info", msg, fields),
  warn: (msg: string, fields?: LogFields) => write("warn", msg, fields),
  error: (msg: string, fields?: LogFields) => write("error", msg, fields),
};
