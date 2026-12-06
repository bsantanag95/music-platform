// Correcciones locales protegidas del catálogo (openspec: add-protected-catalog-corrections, ADR 0072). Módulo puro: lo
// usan el esquema de la base, la validación de la API, el servicio y la interfaz. Los campos y sus columnas deben coincidir
// con los CHECK y los triggers de la migración 0108.
import { mapReleaseGroupCategory } from "@/services/musicbrainz/mappers";
import { CATALOG_REPORT_RELEASE_TYPES, type CatalogReportReleaseType, type CatalogReportTargetType } from "./catalog-reports";
import { isValidReleaseDate, parseDuration, formatTrackDuration, releaseTypeColumns, releaseTypeOf } from "./manual-releases";
import { isValidCountry } from "./personal-info";

export type CatalogCorrectionTarget = CatalogReportTargetType;

/** Campos corregibles por tipo de ficha y las columnas que ocupa cada uno. */
export const CATALOG_CORRECTION_COLUMNS = {
  artist: {
    name: ["name"],
    country: ["country"],
    begin_area: ["begin_area_name"],
    end_area: ["end_area_name"],
    life_begin: ["life_begin"],
    life_end: ["life_end", "life_ended"],
  },
  release_group: {
    title: ["title"],
    type: ["category", "primary_type", "secondary_types"],
    date: ["first_release_date", "first_release_year"],
  },
  recording: {
    title: ["title"],
    duration: ["duration_sec"],
  },
} as const;

export const CATALOG_CORRECTION_TARGETS = ["artist", "release_group", "recording"] as const satisfies readonly CatalogCorrectionTarget[];

export type CatalogCorrectionField = {
  [T in CatalogCorrectionTarget]: keyof (typeof CATALOG_CORRECTION_COLUMNS)[T];
}[CatalogCorrectionTarget];

export function correctionFieldsOf(target: CatalogCorrectionTarget): CatalogCorrectionField[] {
  return Object.keys(CATALOG_CORRECTION_COLUMNS[target]) as CatalogCorrectionField[];
}

export function isCorrectionField(target: CatalogCorrectionTarget, field: string): field is CatalogCorrectionField {
  return Object.hasOwn(CATALOG_CORRECTION_COLUMNS[target], field);
}

export function correctionColumnNames(target: CatalogCorrectionTarget, field: CatalogCorrectionField): readonly string[] {
  return (CATALOG_CORRECTION_COLUMNS[target] as Record<string, readonly string[]>)[field] ?? [];
}

export const CATALOG_CORRECTION_TITLE_MAX = 300;
export const CATALOG_CORRECTION_AREA_MAX = 200;
export const CATALOG_CORRECTION_NOTE_MAX = 500;
export const CATALOG_CORRECTION_URL_MAX = 500;

/** Las columnas de un campo con sus valores, tal como se guardan en la base (y en `catalog_correction`). */
export type CorrectionColumns = Record<string, string | number | boolean | string[] | null>;

/** Lo que escribe quien cura. `life_end` lleva además si terminó (puede saberse sin saber cuándo). */
export type CorrectionInput = string | null | { date: string | null; ended: boolean };

const PARTIAL_DATE = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/;

/** Fecha de la ficha de un artista: año, año y mes, o día (la precisión que haya). */
export function isValidPartialDate(value: string): boolean {
  const match = PARTIAL_DATE.exec(value);
  if (!match) return false;
  const [, year, month, day] = match;
  if (Number(year) < 1 || Number(year) > 2100) return false;
  if (month === undefined) return true;
  if (Number(month) < 1 || Number(month) > 12) return false;
  if (day === undefined) return true;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/** Texto de una línea recortado; vacío es `null`. `undefined` si no vale. */
function textValue(input: unknown, max: number): string | null | undefined {
  if (input === null) return null;
  if (typeof input !== "string") return undefined;
  const value = input.trim();
  if (value.length > max || CONTROL_CHARS.test(value)) return undefined;
  return value === "" ? null : value;
}

type Parser = (input: unknown) => CorrectionColumns | null;

function requiredText(column: string): Parser {
  return (input) => {
    const value = textValue(input, CATALOG_CORRECTION_TITLE_MAX);
    return value ? { [column]: value } : null;
  };
}

function optionalText(column: string, valid: (value: string) => boolean = () => true): Parser {
  return (input) => {
    const value = textValue(input, CATALOG_CORRECTION_AREA_MAX);
    if (value === undefined || (value !== null && !valid(value))) return null;
    return { [column]: value };
  };
}

const lifeEndValue: Parser = (input) => {
  if (typeof input !== "object" || input === null) return null;
  const { date, ended } = input as { date?: unknown; ended?: unknown };
  const value = textValue(date, 10);
  if (value === undefined || typeof ended !== "boolean") return null;
  if (value !== null && !isValidPartialDate(value)) return null;
  // Con fecha de fin, terminó: no puede declararse activo.
  return { life_end: value, life_ended: value !== null || ended };
};

const releaseTypeValue: Parser = (input) => {
  if (!(CATALOG_REPORT_RELEASE_TYPES as readonly unknown[]).includes(input)) return null;
  const types = releaseTypeColumns(input as CatalogReportReleaseType);
  return {
    category: mapReleaseGroupCategory(types.primaryType, types.secondaryTypes),
    primary_type: types.primaryType,
    secondary_types: types.secondaryTypes,
  };
};

const releaseDateValue: Parser = (input) => {
  const value = textValue(input, 10);
  if (value === undefined || (value !== null && !isValidReleaseDate(value))) return null;
  return {
    first_release_date: value !== null && value.length === 10 ? value : null,
    first_release_year: value === null ? null : Number(value.slice(0, 4)),
  };
};

const durationValue: Parser = (input) => {
  const value = textValue(input, 8);
  if (value === undefined) return null;
  if (value === null) return { duration_sec: null };
  const seconds = parseDuration(value);
  return seconds === null ? null : { duration_sec: seconds };
};

const PARSERS: Record<CatalogCorrectionTarget, Partial<Record<CatalogCorrectionField, Parser>>> = {
  artist: {
    name: requiredText("name"),
    country: optionalText("country", isValidCountry),
    begin_area: optionalText("begin_area_name"),
    end_area: optionalText("end_area_name"),
    life_begin: optionalText("life_begin", isValidPartialDate),
    life_end: lifeEndValue,
  },
  release_group: { title: requiredText("title"), type: releaseTypeValue, date: releaseDateValue },
  recording: { title: requiredText("title"), duration: durationValue },
};

/** Las columnas que quedarían al corregir `field` con `input`; `null` si el valor no vale para ese campo. */
export function correctionColumnsFromInput(
  target: CatalogCorrectionTarget,
  field: CatalogCorrectionField,
  input: unknown,
): CorrectionColumns | null {
  return PARSERS[target][field]?.(input) ?? null;
}

const asText = (value: CorrectionColumns[string] | undefined): string | null => (typeof value === "string" ? value : null);
const asNumber = (value: CorrectionColumns[string] | undefined): number | null => (typeof value === "number" ? value : null);

/**
 * Las columnas de un campo escritas como las escribe quien cura: sirve para rellenar el formulario y para mostrar valores.
 */
export function correctionInputFromColumns(
  target: CatalogCorrectionTarget,
  field: CatalogCorrectionField,
  columns: CorrectionColumns,
): CorrectionInput {
  if (field === "type") {
    const secondary = columns.secondary_types;
    return releaseTypeOf(asText(columns.primary_type), Array.isArray(secondary) ? secondary : null);
  }
  if (field === "date") {
    const year = asNumber(columns.first_release_year);
    return asText(columns.first_release_date) ?? (year === null ? null : String(year).padStart(4, "0"));
  }
  if (field === "duration") {
    const seconds = asNumber(columns.duration_sec);
    return seconds === null ? null : formatTrackDuration(seconds);
  }
  if (field === "life_end") return { date: asText(columns.life_end), ended: columns.life_ended === true };
  const [column] = correctionColumnNames(target, field);
  return asText(columns[column!]);
}

function canonical(value: CorrectionColumns[string] | undefined): string {
  // Los tipos secundarios son un conjunto: la fuente no garantiza el orden y "sin tipos" llega como NULL o vacío.
  if (Array.isArray(value)) return JSON.stringify([...value].sort());
  return JSON.stringify(value ?? null);
}

/** Si dos lecturas del mismo campo dicen lo mismo. */
export function sameCorrectionColumns(a: CorrectionColumns, b: CorrectionColumns): boolean {
  const names = new Set([...Object.keys(a), ...Object.keys(b)]);
  return [...names].every((name) => {
    if (name === "secondary_types") return canonical(a[name] ?? []) === canonical(b[name] ?? []);
    return canonical(a[name]) === canonical(b[name]);
  });
}

export const CATALOG_CORRECTION_STATES = ["active", "source_matches", "source_changed"] as const;
export type CatalogCorrectionState = (typeof CATALOG_CORRECTION_STATES)[number];

/**
 * Qué dice la fuente respecto de una corrección vigente (design D4): nada nuevo (no se volvió a leer o sigue diciendo lo
 * que se reemplazó o se dio por visto), ya coincide, o dice otra cosa. Las dos últimas piden la decisión de quien cura.
 */
export function correctionState(correction: {
  value: CorrectionColumns;
  replacedValue: CorrectionColumns;
  sourceValue: CorrectionColumns | null;
}): CatalogCorrectionState {
  const { value, replacedValue, sourceValue } = correction;
  if (sourceValue === null || sameCorrectionColumns(sourceValue, replacedValue)) return "active";
  return sameCorrectionColumns(sourceValue, value) ? "source_matches" : "source_changed";
}

const REPORT_FIELDS: Record<CatalogCorrectionTarget, Record<string, readonly CatalogCorrectionField[]>> = {
  artist: { name: ["name"], dates_place: ["country", "begin_area", "end_area", "life_begin", "life_end"] },
  release_group: { title: ["title"], type: ["type"], date: ["date"] },
  recording: { title: ["title"], duration: ["duration"] },
};

/** Los tipos de reporte que pueden cerrarse corrigiendo el dato aquí. */
export const CATALOG_CORRECTION_REPORT_KINDS = ["wrong_data", "missing_info"] as const;

/** Campos que resuelven un reporte sobre `reportField`; vacío si ese dato no se corrige aquí. */
export function correctionFieldsForReport(
  target: CatalogCorrectionTarget,
  reportField: string | null,
): readonly CatalogCorrectionField[] {
  if (reportField === null) return [];
  return REPORT_FIELDS[target][reportField] ?? [];
}
