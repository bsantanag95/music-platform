"use client";

import { useId } from "react";
import { useTranslations } from "next-intl";
import { COLLECTION_FORMATS, attributesForFormat, groupedAttributes } from "@/services/collection/vocabulary";
import { COLLECTION_NOTE_MAX } from "@/lib/api/schemas/collection";
import type { CollectionFormat, EditionAttribute } from "@/services/collection/vocabulary";
import type { DiaryAudience } from "@/lib/api/schemas/common";
import { IncompatibleAttributesNotice } from "./IncompatibleAttributesNotice";

const AUDIENCES: DiaryAudience[] = ["private", "followers", "public"];

export interface CollectionEntryFormValue {
  format: CollectionFormat;
  attributes: EditionAttribute[];
  note: string;
  audience: DiaryAudience;
}

export const EMPTY_ENTRY_FORM: CollectionEntryFormValue = {
  format: "vinyl",
  attributes: [],
  note: "",
  audience: "followers",
};

interface CollectionEntryFormProps {
  value: CollectionEntryFormValue;
  onChange: (next: CollectionEntryFormValue) => void;
  /** Muestra los controles de audiencia (edición); el alta usa el default. */
  showAudience?: boolean;
  disabled?: boolean;
  /** Atributos guardados de la entrada que se edita: avisa si alguno no aplica al formato. */
  savedAttributes?: readonly string[];
}

// Formulario controlado de una copia física: formato (obligatorio), atributos de
// edición (cero o más, vocabulario cerrado) y nota libre (≤140). Compartido por
// la acción de alta en la página de álbum y por el panel de edición en línea de
// `/me/collection`.
export function CollectionEntryForm({
  value,
  onChange,
  showAudience,
  disabled,
  savedAttributes,
}: CollectionEntryFormProps) {
  const t = useTranslations("collection");
  const fieldId = useId();

  const toggleAttribute = (attribute: EditionAttribute) => {
    const next = value.attributes.includes(attribute)
      ? value.attributes.filter((item) => item !== attribute)
      : [...value.attributes, attribute];
    onChange({ ...value, attributes: next });
  };

  const changeFormat = (format: CollectionFormat) => {
    const allowed = new Set(attributesForFormat(format));
    onChange({ ...value, format, attributes: value.attributes.filter((item) => allowed.has(item)) });
  };

  const availableAttributes = attributesForFormat(value.format);

  return (
    <div className="flex w-full flex-col gap-3">
      <label className="flex flex-col gap-1 font-data text-xs text-paper-muted">
        {t("formatLabel")}
        <select
          value={value.format}
          disabled={disabled}
          onChange={(event) => changeFormat(event.target.value as CollectionFormat)}
          className="rounded border border-ink-border bg-ink px-2 py-1.5 font-data text-sm text-paper disabled:opacity-50"
        >
          {COLLECTION_FORMATS.map((format) => (
            <option key={format} value={format}>
              {t(`format.${format}`)}
            </option>
          ))}
        </select>
      </label>

      {savedAttributes ? (
        <IncompatibleAttributesNotice format={value.format} savedAttributes={savedAttributes} />
      ) : null}

      <fieldset className="flex flex-col gap-1" disabled={disabled}>
        <legend className="font-data text-xs text-paper-muted">{t("attributesLabel")}</legend>
        {/* Por grupo (Edición, Soporte, Región y contenido, Otros); los grupos sin opciones para el formato no se
            muestran. */}
        <div className="flex flex-col gap-2">
          {groupedAttributes(availableAttributes).map((group) => (
            <div key={group.key} className="flex flex-col gap-1">
              <span className="font-data text-[0.65rem] uppercase tracking-wide text-paper-muted/70">
                {t(`attributeGroup.${group.key}`)}
              </span>
              <div className="flex flex-wrap gap-1.5">
                {group.attributes.map((attribute) => {
                  const active = value.attributes.includes(attribute);
                  return (
                    <label
                      key={attribute}
                      className={`inline-flex cursor-pointer items-center rounded border px-2 py-1 font-data text-xs transition-colors [@media(pointer:coarse)]:min-h-11 ${
                        active
                          ? "border-amber bg-amber/10 text-amber"
                          : "border-ink-border text-paper-muted hover:text-paper"
                      }`}
                    >
                      <input
                        type="checkbox"
                        className="sr-only"
                        checked={active}
                        onChange={() => toggleAttribute(attribute)}
                      />
                      {t(`attribute.${attribute}`)}
                    </label>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </fieldset>

      <label
        className="flex flex-col gap-1 font-data text-xs text-paper-muted"
        htmlFor={`${fieldId}-note`}
      >
        {t("noteLabel")}
        <input
          id={`${fieldId}-note`}
          type="text"
          value={value.note}
          maxLength={COLLECTION_NOTE_MAX}
          disabled={disabled}
          onChange={(event) => onChange({ ...value, note: event.target.value })}
          placeholder={t("notePlaceholder")}
          className="rounded border border-ink-border bg-ink px-2 py-1.5 font-data text-sm text-paper disabled:opacity-50"
        />
      </label>

      {showAudience ? (
        <fieldset className="flex flex-col gap-1" disabled={disabled}>
          <legend className="font-data text-xs text-paper-muted">{t("audienceLabel")}</legend>
          <div className="flex flex-wrap gap-1.5">
            {AUDIENCES.map((audience) => {
              const active = value.audience === audience;
              return (
                <label
                  key={audience}
                  className={`cursor-pointer rounded border px-2 py-1 font-data text-xs transition-colors ${
                    active
                      ? "border-amber bg-amber/10 text-amber"
                      : "border-ink-border text-paper-muted hover:text-paper"
                  }`}
                >
                  <input
                    type="radio"
                    name={`${fieldId}-audience`}
                    className="sr-only"
                    checked={active}
                    onChange={() => onChange({ ...value, audience })}
                  />
                  {t(`audience.${audience}`)}
                </label>
              );
            })}
          </div>
        </fieldset>
      ) : null}
    </div>
  );
}
