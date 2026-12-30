"use client";

import { useEffect, useId, useRef, useState, type ReactNode, type SubmitEventHandler } from "react";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import {
  advancedSearchHref,
  ARTIST_ROLES,
  CATEGORY_VALUES,
  criterionChips,
  formatDuration,
  fromSearchParams,
  parseCriteria,
  parseDurationInput,
  validateAdvancedForm,
  type CriterionChip,
  type FormRangeError,
  type SearchCriteria,
} from "@/services/catalog/search/filters";
import type { SearchType } from "../search-types";
import { useAdvancedSearchTransition } from "./AdvancedSearchPending";
import { CloseFiltersLink } from "./AdvancedSearchDisclosure";
import { CountryMultiPicker } from "./CountryMultiPicker";
import { ADVANCED_FILTERS_TITLE_ID, ADVANCED_FORM_ID } from "./form-id";
import { GenrePicker } from "./GenrePicker";

// Formulario de una pestaña de la búsqueda avanzada (openspec: redesign-advanced-search, refine-advanced-search-phase2),
// al estilo de Metal Archives. Es la columna de filtros (openspec: redesign-advanced-search-phase2): el nombre o título
// va aparte, en `AdvancedMainField`, asociado a este `<form>` con el atributo `form`. Los campos van en grupos con nombre
// (Tipo · Origen · Época, o Artista · Lanzamiento), cada uno una sección plegable; la etiqueta arriba y la ayuda debajo
// del control (openspec: polish-search-forms). Es un formulario GET con campos no controlados: sin JavaScript el
// navegador envía todo (el servidor ignora los vacíos) y valida con `pattern`; con JavaScript valida en español, navega
// solo con lo que tiene valor y la duración en segundos, y el pie cuenta los criterios (fijo al pie en móvil).

type AdvancedType = Exclude<SearchType, "user">;
type RangeKey = "begin" | "active" | "year" | "duration";

/** Premio que se puede elegir en "Premios" (los cargados en el catálogo). */
export interface AwardOption {
  slug: string;
  kind: "competition" | "hall_of_fame";
}

interface Props {
  type: AdvancedType;
  query: string;
  criteria: SearchCriteria;
  /** Premios cargados, para el campo del catálogo (openspec: add-catalog-search-fields). */
  awards?: AwardOption[];
  /** Nombre del género de la URL, ya resuelto en el servidor. */
  genreName?: string | null;
}

const YEAR_PATTERN = "\\d{4}";
const DURATION_PATTERN = "\\d{1,3}(:[0-5]\\d)?";

// Fondo más oscuro que la tarjeta: los campos vacíos se leen como campos.
const fieldClass =
  "h-10 w-full rounded border border-ink-border bg-ink font-body text-sm text-paper placeholder:text-paper-muted focus:border-amber/70 focus:outline-none aria-invalid:border-danger";
const inputClass = `${fieldClass} px-3`;
// El `<select>` nativo suma 4 px de margen propio. Sin elección, el texto va en gris como un texto de ejemplo.
const selectClass = `filter-select ${fieldClass} pl-2 pr-2 has-[option[value='']:checked]:text-paper-muted`;
const labelClass = "font-display text-sm text-paper-muted";
// 12 px como mínimo (openspec: redesign-advanced-search-phase1): las ayudas estaban en 11 px.
const hintClass = "font-data text-xs text-paper-muted";
// Elecciones cortas como pastillas (openspec: redesign-advanced-search-phase1, design D1): un radio o una casilla reales,
// visualmente ocultos dentro de su etiqueta, así el formulario GET envía lo mismo también sin JavaScript.
const pillClass =
  "inline-flex h-9 cursor-pointer select-none items-center rounded-full border border-ink-border px-3.5 font-data text-[13px] text-paper-muted transition-colors hover:border-amber/60 hover:text-paper has-[:checked]:border-amber has-[:checked]:bg-amber/10 has-[:checked]:text-amber has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-amber";

/** Atajos de década de los rangos de año (openspec: redesign-advanced-search-phase3, design D6). */
const DECADES = [1960, 1970, 1980, 1990, 2000, 2010, 2020];
const decadeClass =
  "inline-flex h-8 items-center rounded-full border border-ink-border px-3 font-data text-xs text-paper-muted transition-colors hover:border-amber/60 hover:text-paper aria-pressed:border-amber aria-pressed:bg-amber/10 aria-pressed:text-amber";

/** Banderas que solo tienen sentido con su campo. */
const EXACT_OF: Record<string, string> = { exact: "q", artistExact: "artist", albumExact: "album" };

/** Lo que el formulario enviaría, como parámetros de la URL (solo los campos con valor). */
function formParams(form: HTMLFormElement, type: AdvancedType): URLSearchParams {
  const data = new FormData(form);
  const params = new URLSearchParams({ type });
  for (const [key, raw] of data.entries()) {
    const value = String(raw).trim();
    if (key === "type" || !value) continue;
    const field = EXACT_OF[key];
    if (field && !String(data.get(field) ?? "").trim()) continue;
    if (key === "durMin" || key === "durMax") {
      const seconds = parseDurationInput(value);
      if (seconds !== undefined) params.append(key, String(seconds));
    } else {
      params.append(key, value);
    }
  }
  return params;
}

type ChipId = CriterionChip["id"];

/** Criterios del formulario, como en la barra de criterios (un rango, uno; cada país y tipo, uno): uno por pastilla. */
function activeCriteria(form: HTMLFormElement, type: AdvancedType): ChipId[] {
  const params = formParams(form, type);
  const q = params.get("q") ?? "";
  return criterionChips(type, q, parseCriteria(type, fromSearchParams(params), q)).map((chip) => chip.id);
}

const chevron = (
  <svg
    aria-hidden
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
    className="size-4 shrink-0 text-paper-muted transition-transform group-open/section:rotate-180"
  >
    <path d="m4 6 4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export function AdvancedSearchForm({ type, query, criteria, awards = [], genreName = null }: Props) {
  const t = useTranslations("catalog.search.advanced");
  const tAwards = useTranslations("awards");
  const tCategories = useTranslations("catalog.artist.categories");
  const tSearch = useTranslations("catalog.search");
  const router = useRouter();
  const id = useId();
  const formRef = useRef<HTMLFormElement>(null);
  // Envío en curso: botón deshabilitado y resultados atenuados (openspec: speed-up-search).
  const [isPending, startTransition] = useAdvancedSearchTransition();
  // Sin JavaScript valida el navegador (`pattern`); hidratado, la validación es propia y en español.
  const [hydrated, setHydrated] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<RangeKey, { error: FormRangeError; field: string }>>>({});
  // Lo escrito en los rangos de año con atajos de década: marca el atajo que coincide (openspec:
  // redesign-advanced-search-phase3, design D6).
  const [yearValues, setYearValues] = useState<Record<string, string>>(() => ({
    beginFrom: criteria.beginFrom?.toString() ?? "",
    beginTo: criteria.beginTo?.toString() ?? "",
    yearFrom: criteria.yearFrom?.toString() ?? "",
    yearTo: criteria.yearTo?.toString() ?? "",
  }));
  // Criterios de la URL: deciden qué secciones empiezan abiertas (design D3). Los del formulario, la cifra del pie y de
  // cada sección.
  const [initialActive] = useState<ChipId[]>(() => criterionChips(type, query, criteria).map((chip) => chip.id));
  const [active, setActive] = useState<ChipId[]>(initialActive);
  const count = active.length;

  useEffect(() => setHydrated(true), []);
  // El tipo de artista decide la etiqueta del año y si se ofrecen el rol y la actividad (openspec:
  // add-catalog-search-fields, split-person-search-types).
  const [artistType, setArtistType] = useState(criteria.artistType ?? "");

  // Las etiquetas de países cambian sin evento de campo: se recuenta tras cada interacción.
  const recount = () => {
    requestAnimationFrame(() => {
      if (formRef.current) setActive(activeCriteria(formRef.current, type));
    });
  };

  // El campo principal vive fuera del `<form>` (atributo `form`): sus eventos no llegan al formulario, así que se
  // escuchan en el documento (openspec: redesign-advanced-search-phase2, design D1).
  useEffect(() => {
    const onOutside = (event: Event) => {
      const form = formRef.current;
      const target = event.target as HTMLInputElement | null;
      if (!form || !target || target.form !== form || form.contains(target)) return;
      requestAnimationFrame(() => setActive(activeCriteria(form, type)));
    };
    document.addEventListener("input", onOutside);
    document.addEventListener("change", onOutside);
    return () => {
      document.removeEventListener("input", onOutside);
      document.removeEventListener("change", onOutside);
    };
  }, [type]);

  const onSubmit: SubmitEventHandler<HTMLFormElement> = (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const found = validateAdvancedForm(type, (name) => String(data.get(name) ?? ""));
    setErrors(found);
    const first = Object.values(found)[0];
    if (first) {
      // Un campo con error en una sección cerrada no se vería: se abre antes de enfocarlo (design D3).
      const field = form.querySelector<HTMLElement>(`[name="${first.field}"]`);
      const section = field?.closest("details");
      if (section) section.open = true;
      field?.focus();
      return;
    }
    const params = formParams(form, type);
    startTransition(() => router.push(`/search/advanced?${params.toString()}`));
  };

  const onInput = (name: string, value: string) => {
    if (name in yearValues) setYearValues((current) => ({ ...current, [name]: value.trim() }));
    // Al corregir un campo con error, el mensaje se va.
    const range = (Object.keys(errors) as RangeKey[]).find((key) => RANGE_FIELDS[key].includes(name));
    if (range) {
      setErrors((current) => {
        const next = { ...current };
        delete next[range];
        return next;
      });
    }
  };

  /** Escribe una década (o vacía el rango) como si se hubiera tecleado: el recuento y los errores siguen igual. */
  const setDecade = (key: RangeKey, decade: number | null) => {
    const form = formRef.current;
    if (!form) return;
    const [fromName, toName] = RANGE_FIELDS[key];
    const values: [string, string][] = [
      [fromName, decade === null ? "" : String(decade)],
      [toName, decade === null ? "" : String(decade + 9)],
    ];
    for (const [name, value] of values) {
      const input = form.elements.namedItem(name);
      if (!(input instanceof HTMLInputElement)) continue;
      input.value = value;
      input.dispatchEvent(new Event("input", { bubbles: true }));
    }
  };

  /** Texto con su casilla de coincidencia exacta, debajo. */
  const textField = (name: "artist" | "album", exactName: string, label: string, value: string, exact: boolean) => (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={`${id}-${name}`} className={labelClass}>
        {label}
      </label>
      <input
        id={`${id}-${name}`}
        name={name}
        defaultValue={value}
        maxLength={200}
        autoComplete="off"
        className={inputClass}
      />
      <label className="inline-flex items-center gap-2 font-data text-xs text-paper-muted">
        <input
          type="checkbox"
          name={exactName}
          value="1"
          defaultChecked={exact}
          aria-label={t("exactMatchFor", { field: label })}
          className="form-check"
        />
        {t("exactMatch")}
      </label>
    </div>
  );

  const range = (
    key: RangeKey,
    legend: string,
    hint: string | null,
    from: number | undefined,
    to: number | undefined,
    pattern: string,
    format: (value: number) => string = String,
    /** Formato que hay que escribir, junto a "desde" y "hasta". Sin él (años), basta la palabra. */
    placeholder?: string,
    /** Atajos de década bajo el rango (solo años de nacimiento o formación y de lanzamiento). */
    decades = false,
  ) => {
    const [fromName, toName] = RANGE_FIELDS[key];
    const error = errors[key];
    const errorId = `${id}-${key}-error`;
    return (
      <fieldset className="flex flex-col gap-1.5" aria-describedby={error ? errorId : undefined}>
        <legend className={`${labelClass} mb-1.5`}>{legend}</legend>
        {/* "Desde" y "Hasta" van en el texto de ejemplo, así el control queda a la altura de los de al lado. */}
        <div className="flex gap-2">
          {[
            [fromName, t("from"), from],
            [toName, t("to"), to],
          ].map(([name, label, value]) => (
            <label key={name as string} className="flex min-w-0 flex-1 flex-col">
              <span className="sr-only">{label as string}</span>
              <input
                name={name as string}
                defaultValue={value === undefined ? "" : format(value as number)}
                inputMode={pattern === YEAR_PATTERN ? "numeric" : undefined}
                pattern={pattern}
                title={pattern === DURATION_PATTERN ? t("durationInvalid") : undefined}
                placeholder={placeholder ? `${(label as string).toLowerCase()} ${placeholder}` : (label as string)}
                aria-invalid={error ? true : undefined}
                onInput={(event) => onInput(name as string, event.currentTarget.value)}
                className={inputClass}
              />
            </label>
          ))}
        </div>
        {/* Sin JavaScript serían botones que no hacen nada: se muestran tras hidratar. */}
        {decades && hydrated ? (
          <div className="flex flex-wrap gap-1.5">
            {DECADES.map((decade) => {
              const pressed = yearValues[fromName] === String(decade) && yearValues[toName] === String(decade + 9);
              return (
                <button
                  key={decade}
                  type="button"
                  aria-pressed={pressed}
                  aria-label={t("decade", { from: decade })}
                  onClick={() => setDecade(key, pressed ? null : decade)}
                  className={decadeClass}
                >
                  {decade < 2000 ? `${String(decade).slice(2)}s` : `${decade}s`}
                </button>
              );
            })}
          </div>
        ) : null}
        {hint ? <p className={hintClass}>{hint}</p> : null}
        {error ? (
          <p id={errorId} role="alert" className="font-data text-xs text-danger">
            {t(`errors.${error.error}`)}
          </p>
        ) : null}
      </fieldset>
    );
  };

  const categories = (
    <fieldset className="flex flex-col gap-1.5">
      <legend className={`${labelClass} mb-1.5`}>{t("releaseType")}</legend>
      <div className="flex flex-wrap gap-1.5">
        {CATEGORY_VALUES.map((value) => (
          <label key={value} className={pillClass}>
            <input
              type="checkbox"
              name="category"
              value={value}
              defaultChecked={criteria.category?.includes(value) ?? false}
              className="sr-only"
            />
            {tCategories(value)}
          </label>
        ))}
      </div>
    </fieldset>
  );

  /** Una elección de pocas opciones como pastillas de radio; "Cualquiera" es el valor vacío, que no se envía. */
  const radioPills = (
    name: "artistType" | "ended",
    label: string,
    hint: string | null,
    value: string,
    options: [string, string][],
    onChange?: (value: string) => void,
  ) => (
    <fieldset className="flex flex-col gap-1.5">
      <legend className={`${labelClass} mb-1.5`}>{label}</legend>
      <div className="flex flex-wrap gap-1.5">
        {options.map(([optionValue, optionLabel]) => (
          <label key={optionValue || "any"} className={pillClass}>
            <input
              type="radio"
              name={name}
              value={optionValue}
              defaultChecked={value === optionValue}
              onChange={onChange ? () => onChange(optionValue) : undefined}
              className="sr-only"
            />
            {optionLabel}
          </label>
        ))}
      </div>
      {hint ? <span className={hintClass}>{hint}</span> : null}
    </fieldset>
  );

  const select = (
    name: "role" | "award",
    label: string,
    hint: string | null,
    value: string,
    options: [string, string][],
    onChange?: (value: string) => void,
  ) => (
    <label className="flex flex-col gap-1.5">
      <span className={labelClass}>{label}</span>
      <select
        name={name}
        defaultValue={value}
        onChange={onChange ? (event) => onChange(event.target.value) : undefined}
        className={selectClass}
      >
        {options.map(([optionValue, optionLabel]) => (
          <option key={optionValue} value={optionValue}>
            {optionLabel}
          </option>
        ))}
      </select>
      {hint ? <span className={hintClass}>{hint}</span> : null}
    </label>
  );

  // Premios: cualquiera o uno cargado, y "Solo ganadores" (un salón de la fama cuenta siempre como ganado).
  const awardName = (slug: string) => (tAwards.has(`names.${slug}`) ? tAwards(`names.${slug}`) : slug);
  const awardField = (
    <div className="flex flex-col gap-1.5">
      {select("award", t("award"), null, criteria.award ?? "", [
        ["", t("any")],
        ["any", t("awardAny")],
        ...awards.map((award): [string, string] => [award.slug, awardName(award.slug)]),
      ])}
      <label className="inline-flex items-center gap-2 font-data text-xs text-paper-muted">
        <input type="checkbox" name="awardWon" value="1" defaultChecked={criteria.awardWon ?? false} className="form-check" />
        {t("awardWon")}
      </label>
    </div>
  );
  const genreField = (
    <GenrePicker
      id={`${id}-genre`}
      initial={criteria.genre ? { slug: criteria.genre, name: genreName ?? criteria.genre } : null}
      inputClassName={inputClass}
      onChange={recount}
    />
  );
  const beginLabel = artistType === "group" ? "beginGroup" : artistType ? "beginPerson" : "begin";

  // Cada grupo es una sección plegable de la columna de filtros (openspec: redesign-advanced-search-phase2, design D3);
  // `ids` son los criterios que cuenta y que la abren. El nombre o título va en el campo principal, fuera de los grupos.
  let groups: { legend: string; ids: ChipId[]; fields: ReactNode; hint?: string }[];
  if (type === "artist") {
    groups = [
      {
        legend: t("groups.type"),
        ids: ["artistType", "role"],
        fields: <>
          {radioPills(
            "artistType",
            t("artistType"),
            artistType === "other" ? t("otherHint") : null,
            criteria.artistType ?? "",
            [
              ["", t("any")],
              ["group", t("group")],
              ["solo", t("solo")],
              ["other", t("other")],
            ],
            setArtistType,
          )}
          {/* Solo con Otras personas: al cambiar el tipo el campo sale del formulario y no se envía. */}
          {artistType === "other"
            ? select("role", t("role"), t("roleHint"), criteria.role ?? "", [
                ["", t("any")],
                ...ARTIST_ROLES.map((role): [string, string] => [role, t(`roles.${role}`)]),
              ])
            : null}
        </>,
      },
      {
        legend: t("groups.origin"),
        ids: ["country", "area"],
        fields: <>
          <CountryMultiPicker id={`${id}-country`} initial={criteria.country ?? []} inputClassName={inputClass} />
          <label className="flex flex-col gap-1.5">
            <span className={labelClass}>{t("area")}</span>
            <input name="area" defaultValue={criteria.area ?? ""} maxLength={200} autoComplete="off" className={inputClass} />
            <span className={hintClass}>{t("areaHint")}</span>
          </label>
        </>,
      },
      {
        legend: t("groups.period"),
        ids: ["begin", "ended"],
        fields: <>
          {range("begin", t(beginLabel), null, criteria.beginFrom, criteria.beginTo, YEAR_PATTERN, String, undefined, true)}
          {radioPills("ended", t("ended"), t("endedHint"), criteria.ended === undefined ? "" : criteria.ended ? "1" : "0", [
            ["", t("any")],
            ["0", t("endedActive")],
            ["1", t("endedInactive")],
          ])}
        </>,
      },
      {
        legend: t("groups.catalog"),
        ids: ["active", "genre", "award"],
        hint: t("groups.catalogHint"),
        fields: <>
          {/* La actividad sale de los discos propios: no aplica a Otras personas. */}
          {artistType === "other"
            ? null
            : range("active", t("active"), t("activeHint"), criteria.activeFrom, criteria.activeTo, YEAR_PATTERN)}
          {genreField}
          {awardField}
        </>,
      },
    ];
  } else if (type === "album") {
    groups = [
      {
        legend: t("groups.artist"),
        ids: ["artist"],
        fields: <>
          {textField("artist", "artistExact", t("artist"), criteria.artist ?? "", criteria.artistExact ?? false)}
        </>,
      },
      {
        legend: t("groups.release"),
        ids: ["year", "category"],
        fields: <>
          {range("year", t("releaseYear"), null, criteria.yearFrom, criteria.yearTo, YEAR_PATTERN, String, undefined, true)}
          {categories}
        </>,
      },
      {
        legend: t("groups.catalog"),
        ids: ["genre", "artistCountry", "award"],
        hint: t("groups.catalogHint"),
        fields: <>
          {genreField}
          <CountryMultiPicker
            id={`${id}-artistCountry`}
            name="artistCountry"
            label={t("artistCountry")}
            initial={criteria.artistCountry ?? []}
            inputClassName={inputClass}
          />
          {awardField}
        </>,
      },
    ];
  } else {
    groups = [
      {
        legend: t("groups.artistAlbum"),
        ids: ["artist", "album"],
        fields: <>
          {textField("artist", "artistExact", t("artist"), criteria.artist ?? "", criteria.artistExact ?? false)}
          {textField("album", "albumExact", t("album"), criteria.album ?? "", criteria.albumExact ?? false)}
        </>,
      },
      {
        legend: t("groups.release"),
        ids: ["category", "duration"],
        fields: <>
          {categories}
          {range(
            "duration",
            t("duration"),
            null,
            criteria.durMin,
            criteria.durMax,
            DURATION_PATTERN,
            formatDuration,
            t("durationPlaceholder"),
          )}
        </>,
      },
    ];
  }

  // Sin búsqueda se abren las dos primeras secciones; con una, las que tienen un criterio de la URL (design D3).
  const searching = initialActive.length > 0;

  return (
    <form
      ref={formRef}
      id={ADVANCED_FORM_ID}
      method="get"
      action="/search/advanced"
      noValidate={hydrated}
      onSubmit={onSubmit}
      onInput={recount}
      onChange={recount}
      onClick={recount}
      aria-busy={isPending || undefined}
      aria-label={t("formLabel", { type: t(`tabs.${type}`) })}
      className="flex max-h-[85dvh] w-full flex-col rounded-t-xl border border-ink-border bg-ink-surface lg:max-h-[calc(100dvh-var(--site-header-h)-2rem)] lg:rounded-lg lg:bg-ink-surface/70"
    >
      <input type="hidden" name="type" value={type} />
      {/* Cabecera de la hoja del teléfono (openspec: redesign-advanced-search-phase3, design D4). */}
      <div className="flex items-center justify-between gap-3 border-b border-ink-border px-4 py-2 sm:px-6 lg:hidden">
        <h2 id={ADVANCED_FILTERS_TITLE_ID} className="font-display text-lg text-paper">
          {t("filtersTitle")}
        </h2>
        <CloseFiltersLink label={t("closeFilters")} />
      </div>
      {/* Las secciones se desplazan dentro de la columna o de la hoja y el pie queda siempre a la vista (phase2, D2). */}
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 [scrollbar-width:thin] sm:px-6 lg:px-4">
        {groups.map(({ legend, ids, fields, hint: groupHint }, index) => {
          const inGroup = active.filter((chip) => ids.includes(chip)).length;
          const open = searching ? initialActive.some((chip) => ids.includes(chip)) : index < 2;
          return (
            <details key={legend} open={open} className="group/section border-b border-ink-border last:border-b-0">
              <summary className="flex min-h-12 cursor-pointer list-none flex-wrap items-center gap-x-2 gap-y-1 py-2.5 font-display text-[0.9375rem] text-paper outline-offset-2 focus-visible:outline-2 focus-visible:outline-amber [&::-webkit-details-marker]:hidden">
                {legend}
                {/* El grupo del catálogo cambia lo que se busca: la etiqueta lo dice a la vista (redesign-advanced-search-phase1). */}
                {groupHint ? (
                  <span className="rounded border border-petrol/60 px-1.5 py-0.5 font-data text-xs text-petrol-text">
                    {t("groups.catalogTag")}
                  </span>
                ) : null}
                <span className="ml-auto flex items-center gap-2">
                  {inGroup > 0 ? (
                    <>
                      <span aria-hidden className="font-data text-xs text-amber">
                        {inGroup}
                      </span>
                      <span className="sr-only">{t("criteriaCount", { count: inGroup })}</span>
                    </>
                  ) : null}
                  {chevron}
                </span>
              </summary>
              <fieldset className="flex flex-col gap-4 pb-5 pt-1">
                <legend className="sr-only">{legend}</legend>
                {/* El grupo del catálogo dice que sus campos no buscan en MusicBrainz (openspec: add-catalog-search-fields). */}
                {groupHint ? <p className="font-body text-sm text-paper-muted">{groupHint}</p> : null}
                {/* En la columna, un campo por fila; por debajo de `lg`, dos columnas desde `md`. */}
                <div className="grid gap-x-10 gap-y-5 md:grid-cols-2 lg:grid-cols-1">{fields}</div>
              </fieldset>
            </details>
          );
        })}
      </div>
      {/* Pie de la columna o de la hoja (phase2, design D4): al final del formulario, que tiene su propio alto. */}
      <div className="flex items-center gap-3 border-t border-ink-border bg-ink px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6 lg:rounded-b-lg lg:px-4 lg:pb-3">
        {/* Sin criterios no hay cifra a la vista ni nada que quitar; la región sigue montada para anunciar los cambios. */}
        <span className={count === 0 ? "sr-only" : "font-data text-xs text-paper-muted"} aria-live="polite">
          {t("criteriaCount", { count })}
        </span>
        <span className="ml-auto flex items-center gap-3">
          {count > 0 ? (
            <Link
              href={advancedSearchHref(type, "")}
              className="font-data text-xs text-paper-muted underline-offset-4 hover:text-paper hover:underline"
            >
              {t("clearAll")}
            </Link>
          ) : null}
          <button
            type="submit"
            disabled={isPending}
            className="h-10 rounded bg-amber px-5 font-display text-sm text-ink transition-colors hover:bg-amber-hover disabled:opacity-60"
          >
            {isPending ? tSearch("submitting") : t("apply")}
          </button>
        </span>
      </div>
    </form>
  );
}

/** Nombres de los campos "desde" y "hasta" de cada rango. */
const RANGE_FIELDS: Record<RangeKey, [string, string]> = {
  begin: ["beginFrom", "beginTo"],
  active: ["activeFrom", "activeTo"],
  year: ["yearFrom", "yearTo"],
  duration: ["durMin", "durMax"],
};
