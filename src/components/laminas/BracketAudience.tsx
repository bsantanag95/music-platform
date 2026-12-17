"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { BracketDetail } from "@/lib/api/schemas/laminas";
import { SEGMENT_ROW, segmentOption } from "./form-parts";

// Quién ve un cuadro (openspec: redesign-bracket-play, design D10). Muestra la audiencia actual y solo la cambia al guardar: publicar es un
// gesto explícito, no un toque en un selector.

type Audience = BracketDetail["audience"];
const AUDIENCES = ["public", "followers", "private"] as const;

export function BracketAudience({
  audience,
  busy,
  pageHref,
  onSave,
}: {
  audience: Audience;
  busy: boolean;
  pageHref: string;
  onSave: (audience: Audience) => Promise<boolean>;
}) {
  const t = useTranslations("laminas.bracket.audience");
  // Lo elegido sin guardar; `null` si coincide con lo guardado.
  const [draft, setDraft] = useState<Audience | null>(null);
  const [saved, setSaved] = useState(false);
  const choice = draft ?? audience;

  async function save() {
    if (await onSave(choice)) {
      setDraft(null);
      setSaved(true);
    }
  }

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1.5 font-body text-sm text-paper-muted">{t("label")}</legend>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className={SEGMENT_ROW}>
          {AUDIENCES.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={choice === option}
              disabled={busy}
              onClick={() => {
                setDraft(option === audience ? null : option);
                setSaved(false);
              }}
              className={`${segmentOption(choice === option)} [@media(pointer:coarse)]:min-h-11`}
            >
              {t(`options.${option}`)}
            </button>
          ))}
        </div>
        {draft ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => void save()}
            className="inline-flex min-h-10 items-center rounded bg-amber px-4 font-display text-sm text-ink transition-colors hover:bg-amber-hover disabled:opacity-50 [@media(pointer:coarse)]:min-h-11"
          >
            {t("save")}
          </button>
        ) : (
          <Link href={pageHref} className="inline-flex min-h-10 items-center font-data text-xs text-amber underline underline-offset-4">
            {t("viewPage")}
          </Link>
        )}
      </div>
      <p role="status" className="font-data text-xs text-paper-muted">
        {saved && !draft ? `${t("saved")} ` : null}
        {t(`hint.${choice}`)}
      </p>
    </fieldset>
  );
}
