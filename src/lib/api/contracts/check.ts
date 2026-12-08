import type { z } from "zod";
import { ApiErrorSchema } from "../schemas/errors";
import manifestJson from "./manifest.json";
import type { ContractEntry, ContractManifest } from "./analysis";

// Validación de una respuesta real de la API contra el contrato del cliente (docs/06-operations/contract-testing.md).
// La usan el setup de vitest (cada respuesta de un route handler en los tests) y los E2E (cada respuesta `/api/` del
// navegador). Solo pruebas: nunca se importa desde la app.

const manifest = manifestJson as ContractManifest;

/** Carga un módulo de esquemas por su especificador (`@/lib/api/schemas/feed`); cada entorno de prueba resuelve el alias. */
export type SchemaLoader = (module: string) => Promise<Record<string, unknown>>;

export interface ResponseSample {
  method: string;
  /** Ruta de la URL, sin query (`/api/lists/123`). */
  pathname: string;
  status: number;
  contentType: string | null;
  /** Texto del cuerpo (vacío en un 204). */
  bodyText: string;
}

const ROUTES = manifest.contracts.map((entry) => ({ entry, segments: entry.route.split("/").slice(1) }));

function isDynamic(segment: string): boolean {
  return segment.startsWith("[") && segment.endsWith("]");
}

/** El contrato de una petición concreta: como Next, un segmento estático gana a uno dinámico. */
export function findContract(method: string, pathname: string): ContractEntry | null {
  const parts = pathname.replace(/\/$/, "").split("/").slice(1);
  let best: { entry: ContractEntry; staticCount: number } | null = null;
  for (const { entry, segments } of ROUTES) {
    if (entry.method !== method.toUpperCase()) continue;
    const catchAll = segments.findIndex((s) => s.startsWith("[..."));
    const comparable = catchAll >= 0 ? segments.slice(0, catchAll) : segments;
    if (catchAll >= 0 ? parts.length <= comparable.length : parts.length !== segments.length) continue;
    let staticCount = 0;
    let ok = true;
    for (const [i, segment] of comparable.entries()) {
      if (isDynamic(segment)) continue;
      if (segment !== decodeSegment(parts[i] ?? "")) {
        ok = false;
        break;
      }
      staticCount++;
    }
    if (ok && (!best || staticCount > best.staticCount)) best = { entry, staticCount };
  }
  return best?.entry ?? null;
}

function decodeSegment(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

function describeIssues(error: z.ZodError): string {
  return error.issues
    .slice(0, 5)
    .map((issue) => `${issue.path.join(".") || "(raíz)"}: ${issue.message}`)
    .join("; ");
}

/**
 * Problemas de contrato de una respuesta (vacío si cumple):
 *   - un 2xx debe cumplir cada esquema con el que el cliente parsea esa ruta y método;
 *   - un 4xx/5xx JSON debe tener la forma uniforme `{ error, code }` con un código del catálogo (docs/04-api/errors.md).
 * Una ruta sin contrato en el manifiesto solo se revisa en su forma de error.
 */
export async function contractProblems(sample: ResponseSample, load: SchemaLoader): Promise<string[]> {
  const label = `${sample.method.toUpperCase()} ${sample.pathname} → ${sample.status}`;
  const isJson = (sample.contentType ?? "").includes("application/json");
  let body: unknown = null;
  if (sample.bodyText !== "") {
    if (!isJson) {
      // Redirecciones, imágenes y texto: fuera del contrato JSON.
      return [];
    }
    try {
      body = JSON.parse(sample.bodyText);
    } catch {
      return [`${label}: el cuerpo dice ser JSON y no lo es`];
    }
  }

  const contract = findContract(sample.method, sample.pathname);
  if (sample.status >= 400) {
    // 499: el cliente abortó la petición y nadie lee la respuesta.
    if (sample.status === 499) return [];
    // Un error sin cuerpo solo incumple en una ruta que el cliente llama (`/api/metrics` responde 404 vacío a propósito).
    if (sample.bodyText === "") return contract ? [`${label}: un error sin cuerpo; se espera { error, code }`] : [];
    const parsed = ApiErrorSchema.safeParse(body);
    return parsed.success ? [] : [`${label}: el error no tiene la forma { error, code } — ${describeIssues(parsed.error)}`];
  }
  if (sample.status < 200 || sample.status >= 300) return [];

  if (!contract) return [];
  // Varios esquemas para la misma ruta y método son respuestas alternativas según la petición (`/api/catalog/search` por
  // `type`, `/api/me/cards` lámina o tier list): la respuesta debe cumplir al menos uno.
  const failures: string[] = [];
  for (const { module, name } of contract.schemas) {
    if (module === "zod" && name === "null") {
      if (body === null) return [];
      failures.push("z.null(): el cliente espera un cuerpo vacío o null");
      continue;
    }
    const schema = (await load(module))[name] as z.ZodType | undefined;
    if (!schema || typeof (schema as { safeParse?: unknown }).safeParse !== "function") {
      return [`${label}: ${module} no exporta el esquema ${name}`];
    }
    const parsed = schema.safeParse(body);
    if (parsed.success) return [];
    failures.push(`${name} — ${describeIssues(parsed.error)}`);
  }
  return [`${label}: no cumple el contrato del cliente (${contract.callers[0]}): ${failures.join(" | ")}`];
}
