"use client";

import { useEffect, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { Choice, GAME_INPUT, GameField } from "@/components/games/fields";
import { LIVE_LIMITS, LIVE_ROUND_LENGTHS, resolveStart, type LiveRoundLength } from "@/lib/live/rules";

// Cuánto dura y cuándo empieza algo en vivo: lo comparten el alta de un torneo por rondas y la de un «Canción por canción» (add-versus-live).

const MINUTE_MS = 60_000;

/** La hora del navegador, desde que se monta (el servidor no mira el mismo minuto) y al día mientras la página queda abierta. */
function useNow(): Date | null {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const update = () => setNow(new Date());
    update();
    const timer = setInterval(update, MINUTE_MS);
    return () => clearInterval(timer);
  }, []);
  return now;
}

export function useLiveTiming() {
  const format = useFormatter();
  const now = useNow();
  const [roundLength, setRoundLength] = useState<LiveRoundLength>("day");
  const [scheduled, setScheduled] = useState(false);
  // Hora local del navegador (`datetime-local`); se envía en UTC.
  const [startsAt, setStartsAt] = useState("");
  const requested = startsAt ? new Date(startsAt) : null;
  const start = now && (scheduled ? requested && resolveStart(requested, now) : now);
  return {
    roundLength,
    setRoundLength,
    scheduled,
    setScheduled,
    startsAt,
    setStartsAt,
    /** Inicio que resultaría; `null` mientras no se sabe o no vale. */
    start,
    problem: (!scheduled || !now || start ? "ok" : requested ? "range" : "missing") as "ok" | "range" | "missing",
    /** Lo que se envía: `null` para empezar ya. */
    requestedIso: () => (scheduled && requested ? requested.toISOString() : null),
    /** En la zona del navegador, la misma en la que se escribe el inicio. */
    whenShort: (date: Date) =>
      format.dateTime(date, {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      }),
  };
}

export function LiveTimingFields({ timing, label, help }: { timing: ReturnType<typeof useLiveTiming>; label: string; help: string }) {
  const t = useTranslations("duels.gameForm");
  const tLive = useTranslations("duels.live");
  return (
    <div className="grid gap-x-7 gap-y-6 sm:grid-cols-2">
      <GameField label={label} help={help}>
        <Choice options={LIVE_ROUND_LENGTHS.map((value) => ({ value, label: tLive(`roundLength.${value}`) }))} value={timing.roundLength} onChange={timing.setRoundLength} />
      </GameField>
      <GameField label={t("start")} help={t("startHelp", { days: LIVE_LIMITS.maxStartDays })}>
        <Choice
          options={[
            { value: "now", label: t("startNow") },
            { value: "later", label: t("startLater") },
          ]}
          value={timing.scheduled ? "later" : "now"}
          onChange={(value) => timing.setScheduled(value === "later")}
        />
        {timing.scheduled ? (
          <div data-game-field="start" className="rounded-lg outline-2 outline-offset-4 outline-transparent data-[need]:outline-amber">
            <input type="datetime-local" aria-label={t("startDate")} value={timing.startsAt} onChange={(event) => timing.setStartsAt(event.target.value)} className={GAME_INPUT} />
          </div>
        ) : null}
      </GameField>
    </div>
  );
}
