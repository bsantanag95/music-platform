"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { OwnShareButton } from "@/components/share/OwnShareSheet";
import { Link } from "@/i18n/navigation";
import { SEGMENT_ROW, segmentOption } from "./form-parts";

// Cierre de los editores de Lámina (openspec: add-lamina-publish-step, spec lamina-publish-step): elegir quién la ve y «Publicar» (o
// «Terminar» si queda en Solo yo). Publicar es guardar la audiencia elegida (design D1); el estado terminado es local (D2) y recién ahí
// aparecen «Ver página» y «Compartir». De inicio queda elegida la audiencia actual, nunca «Pública» por defecto (D3).

export const LAMINA_AUDIENCES = ["public", "followers", "private"] as const;
export type LaminaAudience = (typeof LAMINA_AUDIENCES)[number];

export function LaminaFinishPanel({
  kind,
  refId,
  ownerUsername,
  audience,
  busy,
  canFinish,
  emptyHint,
  onPublish,
}: {
  kind: "top" | "tier" | "bracket";
  refId: string;
  ownerUsername: string;
  audience: LaminaAudience;
  busy: boolean;
  /** `false` sin nada que mostrar (tier list sin nada ubicado, Top N vacío): el botón se desactiva con `emptyHint`. */
  canFinish: boolean;
  emptyHint: string;
  /** Guarda la audiencia; `true` si se guardó. */
  onPublish: (audience: LaminaAudience) => Promise<boolean>;
}) {
  const t = useTranslations("laminas.finish");
  const tAudience = useTranslations("laminas.audience");
  const [choice, setChoice] = useState<LaminaAudience>(audience);
  // La audiencia con que quedó al publicar; `null` mientras se elige.
  const [published, setPublished] = useState<LaminaAudience | null>(null);

  async function finish() {
    if (choice === audience || (await onPublish(choice))) setPublished(choice);
  }

  if (published) {
    return (
      <section aria-labelledby="lamina-finish-heading" className="flex flex-col gap-3 rounded border border-amber/40 bg-ink-surface p-4">
        <div className="flex flex-col gap-1">
          <h2 id="lamina-finish-heading" className="font-display text-base text-paper">
            {t(`done.${published}`)}
          </h2>
          <p className="font-body text-sm text-paper-muted">{t(`doneHint.${published}`)}</p>
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          <OwnShareButton kind={kind} refId={refId} />
          <Link
            href={`/users/${encodeURIComponent(ownerUsername)}/cards/${refId}`}
            className="font-data text-xs text-amber underline underline-offset-4"
          >
            {t("viewPage")}
          </Link>
          <button
            type="button"
            onClick={() => {
              setChoice(published);
              setPublished(null);
            }}
            className="font-data text-xs text-paper-muted underline underline-offset-4 hover:text-paper"
          >
            {t("change")}
          </button>
        </div>
      </section>
    );
  }

  return (
    <section aria-labelledby="lamina-finish-heading" className="flex flex-col gap-3 rounded border border-ink-border bg-ink-surface p-4">
      <h2 id="lamina-finish-heading" className="font-display text-base text-paper">
        {t("heading")}
      </h2>
      <fieldset className="flex flex-col gap-1">
        <legend className="mb-1 font-data text-xs text-paper-muted">{t("audience")}</legend>
        <div className={SEGMENT_ROW}>
          {LAMINA_AUDIENCES.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={choice === option}
              disabled={busy}
              onClick={() => setChoice(option)}
              className={segmentOption(choice === option)}
            >
              {tAudience(option)}
            </button>
          ))}
        </div>
        <p className="font-data text-xs text-paper-muted">{t(`audienceHint.${choice}`)}</p>
      </fieldset>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={busy || !canFinish}
          aria-describedby={canFinish ? undefined : "lamina-finish-empty"}
          onClick={() => void finish()}
          className="inline-flex min-h-10 items-center rounded bg-amber px-4 font-display text-sm text-ink transition-opacity disabled:opacity-50"
        >
          {choice === "private" ? t("finish") : t("publish")}
        </button>
        {canFinish ? null : (
          <p id="lamina-finish-empty" className="font-data text-xs text-paper-muted">
            {emptyHint}
          </p>
        )}
      </div>
    </section>
  );
}
