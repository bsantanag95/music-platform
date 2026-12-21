"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";

// Reloj de un torneo en vivo (openspec: add-tournaments-phase6, ADR 0086 D5): cuenta regresiva hasta `target` (el cierre de la ronda o
// el inicio) y refresco de la página cada 30 s con la pestaña visible y al llegar a cero. Sin conexión abierta con el servidor.

const REFRESH_MS = 30_000;
/** Margen tras la hora de cierre, para que el servidor ya la dé por vencida. */
const AFTER_CLOSE_MS = 1_000;

/** Lo que falta, en partes. */
export function remaining(ms: number): { days: number; hours: number; minutes: number; seconds: number } {
  const total = Math.max(0, Math.ceil(ms / 1_000));
  return { days: Math.floor(total / 86_400), hours: Math.floor(total / 3_600) % 24, minutes: Math.floor(total / 60) % 60, seconds: total % 60 };
}

const pad = (value: number) => String(value).padStart(2, "0");

export function LiveClock({ target, state }: { target: string; state: "upcoming" | "open" }) {
  const t = useTranslations("duels.live");
  const router = useRouter();
  // `null` hasta montar: el servidor y el navegador no miran el mismo segundo.
  const [left, setLeft] = useState<number | null>(null);

  useEffect(() => {
    const end = new Date(target).getTime();
    const update = () => setLeft(end - Date.now());
    update();
    const ticker = setInterval(update, 1_000);
    const delay = end - Date.now() + AFTER_CLOSE_MS;
    // `setTimeout` no admite esperas de más de 24,8 días; aquí lo más lejano es un inicio a 14.
    const closing = delay > 0 ? setTimeout(() => router.refresh(), delay) : undefined;
    return () => {
      clearInterval(ticker);
      clearTimeout(closing);
    };
  }, [target, router]);

  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    const interval = setInterval(refresh, REFRESH_MS);
    // Al volver a la pestaña, al día enseguida.
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [router]);

  if (left === null) return <p className="min-h-9 md:min-h-[4.5rem]" aria-hidden="true" />;
  const { days, hours, minutes, seconds } = remaining(left);
  const clock = `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  return (
    <p role="timer" className="flex min-h-9 items-baseline justify-between gap-3 md:min-h-[4.5rem] md:flex-col md:items-end md:justify-end md:gap-1" data-live-clock>
      <span className="font-data text-sm text-paper-muted">{t(state === "open" ? "closesIn" : "startsIn")}</span>
      <span className="font-display text-3xl font-bold leading-none tabular-nums tracking-tight text-amber md:text-5xl">{days > 0 ? t("daysAndClock", { days, clock }) : clock}</span>
    </p>
  );
}
