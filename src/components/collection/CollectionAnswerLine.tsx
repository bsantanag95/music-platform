"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { CollectionAnswer } from "./collection-answer";

const ACTION =
  "inline-flex items-center font-data text-xs text-amber underline decoration-dotted transition-colors hover:text-amber-hover [@media(pointer:coarse)]:min-h-11";

// Respuesta del buscador de /me/collection (openspec: redesign-collection-vitrina-phase2, D2). La región está siempre
// montada para que el lector de pantalla anuncie el cambio; sin texto buscado no ocupa lugar, y con texto reserva su
// línea para que la vitrina no salte mientras llega la respuesta.
export function CollectionAnswerLine({
  q,
  answer,
  onClearFilters,
}: {
  q: string;
  answer: CollectionAnswer | null;
  onClearFilters: () => void;
}) {
  const t = useTranslations("collection");
  const text = q.trim();
  return (
    <div
      role="status"
      aria-live="polite"
      data-answer
      className={text ? "flex min-h-7 flex-wrap items-center gap-x-4 gap-y-1" : "sr-only"}
    >
      {answer ? (
        <>
          <p className="font-display text-lg leading-tight text-paper">
            <AnswerText answer={answer} />
          </p>
          {answer.kind === "filtered" && answer.copies === 0 ? (
            <button type="button" onClick={onClearFilters} className={ACTION}>
              {t("answerClearFilters")}
            </button>
          ) : null}
          {answer.kind === "known" && answer.copies === 0 && answer.wanted === 0 ? (
            <Link href={`/search?type=album&q=${encodeURIComponent(text)}`} className={ACTION}>
              {t("emptyCta")}
            </Link>
          ) : null}
        </>
      ) : null}
    </div>
  );
}

function AnswerText({ answer }: { answer: CollectionAnswer }) {
  const t = useTranslations("collection");
  const locale = useLocale();
  const formats = new Intl.ListFormat(locale, { type: "conjunction" }).format(
    answer.formats.map((format) => t(`format.${format}`)),
  );
  if (answer.kind === "filtered") {
    return <>{answer.copies === 0 ? t("answerFiltered") : t("answerPartial", { copies: answer.copies, formats })}</>;
  }
  const wanted = answer.wantedMore ? t("answerMoreThan", { count: answer.wanted }) : String(answer.wanted);
  if (answer.copies > 0) {
    return (
      <>
        {answer.wanted > 0
          ? t("answerHaveAndWant", { copies: answer.copies, formats, wanted })
          : t("answerHave", { copies: answer.copies, formats })}
      </>
    );
  }
  return <>{answer.wanted > 0 ? t("answerWant") : t("answerNone")}</>;
}
