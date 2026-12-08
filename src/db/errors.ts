import { inspect, type InspectOptionsStylized } from "node:util";
import { DrizzleQueryError } from "drizzle-orm";

/**
 * Lectura de los errores de Postgres. Desde drizzle-orm 0.44, un fallo de consulta llega envuelto en `DrizzleQueryError`
 * ("Failed query: …") y el error de postgres-js, con su `code` SQLSTATE y `constraint_name`, queda en `cause`. Mirar
 * `error.code` directamente deja de ver la violación y la convierte en un 500. Toda comprobación de un código de Postgres
 * pasa por aquí.
 */

const SQLSTATE = /^[0-9A-Z]{5}$/;
const MAX_DEPTH = 5;

/** El primer error de la cadena `cause` que trae un código SQLSTATE (el de postgres-js), o `undefined`. */
function postgresError(error: unknown): { code: string; constraint_name?: unknown } | undefined {
  let current: unknown = error;
  for (let depth = 0; depth < MAX_DEPTH && typeof current === "object" && current !== null; depth++) {
    const code = (current as { code?: unknown }).code;
    if (typeof code === "string" && SQLSTATE.test(code)) return current as { code: string; constraint_name?: unknown };
    current = (current as { cause?: unknown }).cause;
  }
  return undefined;
}

/** Código SQLSTATE del error (`23505`, `23514`…), esté o no envuelto por drizzle. */
export function pgErrorCode(error: unknown): string | undefined {
  return postgresError(error)?.code;
}

/** Nombre de la restricción violada, si Postgres lo informa. */
export function pgConstraintName(error: unknown): string | undefined {
  const name = postgresError(error)?.constraint_name;
  return typeof name === "string" ? name : undefined;
}

/** Violación de un índice único (`23505`). */
export function isUniqueViolation(error: unknown): boolean {
  return pgErrorCode(error) === "23505";
}

/**
 * Mensaje de un error apto para guardar o mostrar en operación: de un fallo de consulta, el mensaje de Postgres
 * ("canceling statement due to statement timeout", "duplicate key…") en vez del de drizzle, que trae la consulta y sus
 * parámetros (emails, hashes, tokens).
 */
export function safeErrorMessage(error: unknown): string {
  if (error instanceof DrizzleQueryError) {
    const cause = error.cause;
    return cause instanceof Error ? cause.message : "Falló una consulta a la base de datos";
  }
  return error instanceof Error ? error.message : String(error);
}

/** Pila sin las líneas del mensaje (el de drizzle trae los parámetros en sus primeras líneas). */
function frames(stack: string | undefined): string {
  if (!stack) return "";
  const lines = stack.split("\n");
  const first = lines.findIndex((line) => /^\s+at /.test(line));
  return first === -1 ? "" : "\n" + lines.slice(first).join("\n");
}

let redactionInstalled = false;

/**
 * Que ningún log muestre los parámetros de una consulta fallida. `console.error(error)` imprime con `util.inspect`, que
 * con un `DrizzleQueryError` mostraría su mensaje y su propiedad `params`. Con esto muestra la consulta y el error de
 * Postgres de `cause`. Conserva el `digest` que Next le pone a un error de render: es el código de referencia que ve la
 * persona en la pantalla de error (`docs/05-features/error-reporting.md`). Lo instala `src/db/index.ts`, así cubre
 * cualquier `console.error` del servidor.
 */
export function installQueryErrorRedaction(): void {
  if (redactionInstalled) return;
  redactionInstalled = true;
  Object.defineProperty(DrizzleQueryError.prototype, inspect.custom, {
    configurable: true,
    value(this: DrizzleQueryError, _depth: number, options: InspectOptionsStylized, inspectFn: typeof inspect) {
      const head = `DrizzleQueryError: Failed query: ${this.query} (parámetros omitidos)`;
      const { digest } = this as { digest?: unknown };
      const reference = typeof digest === "string" ? `\n  digest: '${digest}'` : "";
      const cause = this.cause === undefined ? "" : `\n  [cause]: ${inspectFn(this.cause, options)}`;
      return head + frames(this.stack) + reference + cause;
    },
  });
}
