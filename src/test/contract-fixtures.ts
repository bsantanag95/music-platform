import type { z } from "zod";

// Fixtures que cumplen el contrato del cliente (docs/06-operations/contract-testing.md). Los tests de route handlers
// validan cada respuesta contra el esquema zod con que el cliente la parsea, así que el mock de un servicio debe devolver
// algo con esa forma. `sampleOf(Schema, overrides)` arma el valor mínimo válido del esquema (opcionales fuera, `nullable`
// en `null`, arrays vacíos, textos y números que respetan sus mínimos) y le aplica los overrides del test:
//
//   mocks.createLamina.mockResolvedValue(sampleOf(LaminaDetailSchema, { id: ID, title: "Mis discos" }));
//
// Si el esquema tiene un refinamiento que el generador no puede adivinar, lanza con los motivos: se completa con overrides.

type Def = { type: string; [key: string]: unknown };
type AnySchema = { _zod: { def: Def } };

const DATETIME = "2026-01-01T00:00:00.000Z";

let uuidCounter = 0;
/** UUID v4 determinista (zod 4 exige la versión y la variante RFC; `00000000-0000-0000-…` no la cumple). */
export function testUuid(n = ++uuidCounter): string {
  return `00000000-0000-4000-8000-${n.toString(16).padStart(12, "0")}`;
}

function checksOf(def: Def): { check?: string; value?: unknown; inclusive?: boolean; minimum?: number; maximum?: number; format?: string }[] {
  const checks = (def.checks as { _zod?: { def: unknown } }[] | undefined) ?? [];
  return checks.map((c) => (c._zod?.def ?? c) as ReturnType<typeof checksOf>[number]);
}

function sampleString(def: Def): string {
  switch (def.format) {
    case "uuid":
    case "guid":
      return testUuid();
    case "datetime":
      return DATETIME;
    case "date":
      return DATETIME.slice(0, 10);
    case "time":
      return "00:00:00";
    case "url":
      return "https://example.com/x";
    case "email":
      return "ana@example.com";
    default:
      break;
  }
  let min = 0;
  let max = Infinity;
  for (const check of checksOf(def)) {
    if (check.check === "min_length" && typeof check.minimum === "number") min = Math.max(min, check.minimum);
    if (check.check === "max_length" && typeof check.maximum === "number") max = Math.min(max, check.maximum);
    if (check.check === "length_equals" && typeof (check as { length?: number }).length === "number") {
      min = max = (check as { length: number }).length;
    }
  }
  const base = "texto";
  const text = base.length >= min ? base : base.padEnd(min, "x");
  return text.slice(0, Math.max(min, Math.min(text.length, max)));
}

function sampleNumber(def: Def): number {
  let value = 1;
  let isInt = false;
  for (const check of checksOf(def)) {
    if (check.check === "number_format" && typeof check.format === "string" && /int/.test(check.format)) isInt = true;
    if (check.check === "greater_than" && typeof check.value === "number") {
      value = Math.max(value, check.inclusive ? check.value : check.value + (isInt ? 1 : 0.5));
    }
    if (check.check === "less_than" && typeof check.value === "number" && value > check.value) {
      value = check.inclusive ? check.value : check.value - (isInt ? 1 : 0.5);
    }
  }
  return isInt ? Math.ceil(value) : value;
}

function sample(schema: AnySchema): unknown {
  const def = schema._zod.def;
  switch (def.type) {
    case "object": {
      const out: Record<string, unknown> = {};
      for (const [key, child] of Object.entries(def.shape as Record<string, AnySchema>)) {
        if (child._zod.def.type === "optional") continue;
        out[key] = sample(child);
      }
      return out;
    }
    case "string":
      return sampleString(def);
    case "number":
      return sampleNumber(def);
    case "int":
      return 1;
    case "boolean":
      return false;
    case "literal":
      return (def.values as unknown[])[0];
    case "enum":
      return Object.values(def.entries as Record<string, unknown>)[0];
    case "array": {
      const checks = checksOf(def);
      const exact = (checks.find((c) => c.check === "length_equals") as { length?: number } | undefined)?.length;
      const min = exact ?? checks.find((c) => c.check === "min_length")?.minimum ?? 0;
      return Array.from({ length: min }, () => sample(def.element as AnySchema));
    }
    case "tuple":
      return (def.items as AnySchema[]).map(sample);
    case "nullable":
    case "null":
      return null;
    case "optional":
    case "undefined":
    case "void":
      return undefined;
    case "default":
    case "prefault":
      return typeof def.defaultValue === "function" ? (def.defaultValue as () => unknown)() : def.defaultValue;
    case "union": {
      const options = def.options as (AnySchema & z.ZodType)[];
      for (const option of options) {
        const value = sample(option);
        if (option.safeParse(value).success) return value;
      }
      if (!options[0]) throw new Error("sampleOf: unión sin opciones");
      return sample(options[0]);
    }
    case "intersection":
      return { ...(sample(def.left as AnySchema) as object), ...(sample(def.right as AnySchema) as object) };
    case "record":
      return {};
    case "lazy":
      return sample((def.getter as () => AnySchema)());
    case "pipe":
      return sample(def.in as AnySchema);
    case "readonly":
    case "catch":
    case "nonoptional":
      return sample(def.innerType as AnySchema);
    case "date":
      return new Date(DATETIME);
    case "any":
    case "unknown":
      return null;
    default:
      throw new Error(`sampleOf: tipo zod no soportado: ${def.type}`);
  }
}

type DeepPartial<T> = T extends readonly unknown[] ? T : T extends object ? { [K in keyof T]?: DeepPartial<T[K]> } : T;

function merge(base: unknown, overrides: unknown): unknown {
  if (overrides === undefined) return base;
  if (
    base && overrides && typeof base === "object" && typeof overrides === "object"
    && !Array.isArray(base) && !Array.isArray(overrides) && !(overrides instanceof Date)
  ) {
    const out: Record<string, unknown> = { ...(base as Record<string, unknown>) };
    for (const [key, value] of Object.entries(overrides as Record<string, unknown>)) out[key] = merge(out[key], value);
    return out;
  }
  return overrides;
}

/** El valor mínimo que cumple `schema`, con `overrides` mezclados en profundidad (los arrays se reemplazan enteros). */
export function sampleOf<S extends z.ZodType>(schema: S, overrides?: DeepPartial<z.input<S>>): z.input<S> {
  const value = merge(sample(schema as unknown as AnySchema), overrides);
  const parsed = schema.safeParse(value);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join(".") || "(raíz)"}: ${i.message}`).join("; ");
    throw new Error(`sampleOf: el valor generado no cumple el esquema (completar con overrides) — ${issues}`);
  }
  return value as z.input<S>;
}
