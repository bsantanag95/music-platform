"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { ApiError } from "@/lib/api/client";
import { createDuel } from "@/lib/api/duels";
import { VERSUS_MODES, versusSideType } from "@/lib/brackets/versus";
import type { DuelEntityType } from "@/lib/duels";
import { DuelEntitySearch } from "./DuelEntitySearch";

// Creación de un duelo (openspec: add-tournaments-phase1, spec duel-page): un lado fijado y un buscador del mismo tipo para el otro. Entre dos discos
// (add-versus-albums) o dos artistas (add-versus-artists) se pregunta antes cómo se vota: enteros, que es este duelo, o canción por canción o disco por disco,
// que siguen en su alta.

const OPTION = "flex w-full flex-col gap-0.5 rounded-lg border border-ink-border px-4 py-3.5 text-left transition-colors hover:border-amber disabled:opacity-60";

export function DuelCreator({ entityType, fixedId }: { entityType: DuelEntityType; fixedId: string }) {
  const t = useTranslations("duels.create");
  const tErrors = useTranslations("errors");
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /** El otro disco o artista, a la espera de cómo se vota. */
  const [other, setOther] = useState<string | null>(null);
  const question = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (other) question.current?.focus();
  }, [other]);

  function choose(otherId: string) {
    if (otherId === fixedId) return setError(t("sameEntity"));
    setError(null);
    if (entityType === "recording") void create(otherId);
    else setOther(otherId);
  }

  async function create(otherId: string) {
    setPending(true);
    setError(null);
    try {
      const { id } = await createDuel({ entityType, first: fixedId, second: otherId });
      router.push(`/duels/${id}`);
    } catch (caught) {
      setError(tErrors(`${caught instanceof ApiError ? caught.code : "INTERNAL_ERROR"}.description`));
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <DuelEntitySearch entityType={entityType} onPick={choose} confirmLabel={t("confirm")} pending={pending} pendingLabel={t("pending")} />
      {other && entityType !== "recording" ? (
        <section aria-labelledby="versus-how" className="flex flex-col gap-3 rounded-xl border border-ink-border bg-ink-surface p-5">
          <h2 id="versus-how" ref={question} tabIndex={-1} className="font-display text-lg font-semibold text-paper outline-none">
            {t("how.title")}
          </h2>
          {VERSUS_MODES.filter((mode) => versusSideType(mode) === entityType).map((mode) => (
            <Link key={mode} href={`/versus/new?mode=${mode}&a=${fixedId}&b=${other}`} className={OPTION}>
              <span className="font-display text-[17px] font-semibold text-paper">{t(`how.${mode}.title`)}</span>
              <span className="font-body text-[15px] text-paper-muted">{t(`how.${mode}.text`)}</span>
            </Link>
          ))}
          <button type="button" disabled={pending} onClick={() => void create(other)} className={OPTION}>
            <span className="font-display text-[17px] font-semibold text-paper">{t(entityType === "artist" ? "how.wholeArtist" : "how.whole.title")}</span>
            <span className="font-body text-[15px] text-paper-muted">{t("how.whole.text")}</span>
          </button>
        </section>
      ) : null}
      {error ? <p role="alert" className="font-data text-sm text-danger">{error}</p> : null}
    </div>
  );
}
