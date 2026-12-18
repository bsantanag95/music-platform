"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { DuelCard } from "@/components/duels/DuelCard";
import { Link } from "@/i18n/navigation";
import { skipDuel } from "@/lib/api/duels";
import type { Duel } from "@/lib/api/schemas/duels";

// Tanda de duelos de la portada de Torneos (openspec: redesign-tournaments-home-phase1, spec play-hub): de a uno, todos ya cargados, así
// que avanzar no pide nada. Nunca avanza sola: tras votar se ve el reparto y la persona decide seguir.

export function DuelBatch({ duels: initial, authenticated, hasMore }: { duels: Duel[]; authenticated: boolean; hasMore: boolean }) {
  const t = useTranslations("duels.play.batch");
  // Los del principio, aunque la página se vuelva a pedir: filtrar la lista después de votar traería otra selección a mitad de la tanda.
  const [duels] = useState(initial);
  const [index, setIndex] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  const current = duels[index];

  // El botón que avanzó desaparece con su duelo: el foco pasa al encabezado, que precede al nuevo.
  useEffect(() => {
    if (moved.current) heading.current?.focus({ preventScroll: true });
  }, [index]);

  function next() {
    moved.current = true;
    setIndex((value) => value + 1);
  }

  function skip(id: string) {
    // Recordarlo no hace falta para seguir: si falla, ese duelo volverá a ofrecerse y la persona puede descartarlo otra vez.
    skipDuel(id).catch(() => undefined);
    next();
  }

  return (
    <section aria-labelledby="play-batch" data-duel-batch className="flex min-w-0 flex-col gap-3">
      <header className="flex items-baseline justify-between gap-4">
        <h2 ref={heading} id="play-batch" tabIndex={-1} className="text-balance font-display text-2xl font-bold leading-tight tracking-tight text-paper outline-none">
          {t("title")}
        </h2>
        {duels.length > 1 && current ? (
          <p className="flex shrink-0 items-center gap-2 font-data text-xs text-paper-muted">
            <span role="status">{t("position", { current: index + 1, total: duels.length })}</span>
            <span aria-hidden="true" className="flex gap-1">
              {duels.map((duel, position) => (
                <span key={duel.id} className={`h-[3px] w-2.5 rounded-full sm:w-4 ${position <= index ? "bg-amber" : "bg-ink-border"}`} />
              ))}
            </span>
          </p>
        ) : null}
      </header>
      {current ? (
        <DuelCard
          key={current.id}
          initial={current}
          authenticated={authenticated}
          wide
          batch={{ onNext: next, onSkip: () => skip(current.id), nextLabel: duels.length === 1 ? null : index < duels.length - 1 ? t("next") : t("finish") }}
        />
      ) : (
        <div className="flex min-h-64 flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-ink-border px-4 py-10 text-center sm:min-h-[21rem]">
          <p className="font-display text-lg font-semibold text-paper">{t("endTitle")}</p>
          <p className="font-body text-paper-muted">{t("endText")}</p>
          <Link
            href={hasMore ? "/duels" : "/duels/new"}
            className="mt-2 inline-flex items-center rounded border border-ink-border px-4 py-2 font-display text-sm text-paper transition-colors hover:border-amber [@media(pointer:coarse)]:min-h-11"
          >
            {hasMore ? t("endAll") : t("endCreate")}
          </Link>
        </div>
      )}
    </section>
  );
}
