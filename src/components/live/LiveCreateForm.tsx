"use client";

import { useEffect, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { EntrantPicker } from "@/components/games/EntrantPicker";
import type { Entrant } from "@/components/games/entrants";
import { Choice, GAME_INPUT, GameField } from "@/components/games/fields";
import { GameCreateLayout } from "@/components/games/GameCreateLayout";
import { PickedEntrants } from "@/components/games/PickedEntrants";
import { BracketPreview } from "@/components/games/previews";
import { useCreateError } from "@/components/games/use-create-error";
import { useEntrantDetails } from "@/components/games/use-entrants";
import { useRouter } from "@/i18n/navigation";
import { createLive } from "@/lib/api/live";
import { BRACKET_MAX_SIZE } from "@/lib/brackets/seed";
import { DUEL_ENTITY_TYPES, type DuelEntityType } from "@/lib/duels";
import { liveStatus } from "@/lib/games/form-status";
import { previewRounds } from "@/lib/games/preview";
import { LIVE_LIMITS, LIVE_ROUND_LENGTHS, resolveStart, roundWindow, type LiveRoundLength } from "@/lib/live/rules";

// Alta de un torneo en vivo (openspec: add-tournaments-phase6, redesign-game-creation-forms): participantes en orden de siembra, duración de
// las rondas e inicio, con los cruces y el cierre de cada ronda armándose al lado. Empieza solo; no se edita después de creado.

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

export function LiveCreateForm() {
  const t = useTranslations("duels.gameForm");
  const tLive = useTranslations("duels.live");
  const tKinds = useTranslations("laminas.bracket.create.kinds");
  const format = useFormatter();
  const router = useRouter();
  const now = useNow();
  const [entityType, setEntityType] = useState<DuelEntityType>("artist");
  const [picked, setPicked] = useState<Entrant[]>([]);
  const [roundLength, setRoundLength] = useState<LiveRoundLength>("day");
  const [scheduled, setScheduled] = useState(false);
  // Hora local del navegador (`datetime-local`); se envía en UTC.
  const [startsAt, setStartsAt] = useState("");
  const [editedTitle, setEditedTitle] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useCreateError();

  const entrants = useEntrantDetails(entityType, picked);
  const ids = entrants.map((entrant) => entrant.id);
  const rounds = previewRounds(ids, { exact: true });
  const title = editedTitle ?? t("suggestedLive", { kind: tKinds(entityType) });

  const requested = startsAt ? new Date(startsAt) : null;
  const start = now && (scheduled ? requested && resolveStart(requested, now) : now);
  const status = liveStatus({ count: ids.length, title, start: !scheduled || !now || start ? "ok" : requested ? "range" : "missing" });

  // En la zona del navegador, la misma en la que se escribe el inicio.
  const closes = start
    ? rounds.map((_, index) =>
        format.dateTime(roundWindow(start, roundLength, index + 1).closesAt, {
          day: "numeric",
          month: "short",
          hour: "2-digit",
          minute: "2-digit",
          hourCycle: "h23",
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        }),
      )
    : undefined;
  const statusText = status.message === "live" ? t("status.live", { ...status.values, date: closes?.at(-1) ?? "" }) : t(`status.${status.message}`, status.values ?? {});

  function chooseType(next: DuelEntityType) {
    if (next === entityType) return;
    setEntityType(next);
    setPicked([]);
  }

  async function submit() {
    setPending(true);
    setError(null);
    try {
      const created = await createLive({
        title: title.trim(),
        entityType,
        roundLength,
        startsAt: scheduled && requested ? requested.toISOString() : null,
        entries: ids,
      });
      router.push(`/live/${created.id}`);
    } catch (reason) {
      setError(reason);
      setPending(false);
    }
  }

  const full = picked.length >= BRACKET_MAX_SIZE;
  return (
    <GameCreateLayout
      kind="live"
      title={title}
      titleMax={LIVE_LIMITS.titleMax}
      onTitle={setEditedTitle}
      status={status}
      statusText={statusText}
      visibilityHelp={t("visibilityHelp.live")}
      pending={pending}
      error={error}
      onSubmit={submit}
      preview={<BracketPreview rounds={rounds} roster={new Map(entrants.map((entrant) => [entrant.id, entrant]))} closes={closes} />}
    >
      <GameField label={t("type")}>
        <Choice options={DUEL_ENTITY_TYPES.map((value) => ({ value, label: t(`types.${value}`) }))} value={entityType} onChange={chooseType} />
      </GameField>

      <GameField label={t("entrants")} help={t("entrantsHelp.live")} name="entrants" aside={ids.length > 0 ? t("picked", { count: ids.length }) : null}>
        <EntrantPicker
          key={entityType}
          entityType={entityType}
          label={t(`search.${entityType}`)}
          picked={entrants}
          full={full}
          max={BRACKET_MAX_SIZE}
          onPick={(entrant) => setPicked([...picked, entrant])}
        >
          <PickedEntrants entrants={entrants} ordered onChange={setPicked} />
        </EntrantPicker>
      </GameField>

      <div className="grid gap-x-7 gap-y-6 sm:grid-cols-2">
        <GameField label={t("round")} help={t("roundHelp")}>
          <Choice options={LIVE_ROUND_LENGTHS.map((value) => ({ value, label: tLive(`roundLength.${value}`) }))} value={roundLength} onChange={setRoundLength} />
        </GameField>
        <GameField label={t("start")} help={t("startHelp", { days: LIVE_LIMITS.maxStartDays })}>
          <Choice
            options={[
              { value: "now", label: t("startNow") },
              { value: "later", label: t("startLater") },
            ]}
            value={scheduled ? "later" : "now"}
            onChange={(value) => setScheduled(value === "later")}
          />
          {scheduled ? (
            <div data-game-field="start" className="rounded-lg outline-2 outline-offset-4 outline-transparent data-[need]:outline-amber">
              <input type="datetime-local" aria-label={t("startDate")} value={startsAt} onChange={(event) => setStartsAt(event.target.value)} className={GAME_INPUT} />
            </div>
          ) : null}
        </GameField>
      </div>
    </GameCreateLayout>
  );
}
