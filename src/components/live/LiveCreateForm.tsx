"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { EntrantPicker } from "@/components/games/EntrantPicker";
import type { Entrant } from "@/components/games/entrants";
import { Choice, GameField } from "@/components/games/fields";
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
import { LIVE_LIMITS, roundWindow } from "@/lib/live/rules";
import { LiveTimingFields, useLiveTiming } from "./LiveTimingFields";

// Alta de un torneo en vivo (openspec: add-tournaments-phase6, redesign-game-creation-forms): participantes en orden de siembra, duración de
// las rondas e inicio, con los cruces y el cierre de cada ronda armándose al lado. Empieza solo; no se edita después de creado.

export function LiveCreateForm() {
  const t = useTranslations("duels.gameForm");
  const tKinds = useTranslations("laminas.bracket.create.kinds");
  const router = useRouter();
  const timing = useLiveTiming();
  const [entityType, setEntityType] = useState<DuelEntityType>("artist");
  const [picked, setPicked] = useState<Entrant[]>([]);
  const [editedTitle, setEditedTitle] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useCreateError();

  const entrants = useEntrantDetails(entityType, picked);
  const ids = entrants.map((entrant) => entrant.id);
  const rounds = previewRounds(ids, { exact: true });
  const title = editedTitle ?? t("suggestedLive", { kind: tKinds(entityType) });

  const status = liveStatus({ count: ids.length, title, start: timing.problem });

  const closes = timing.start ? rounds.map((_, index) => timing.whenShort(roundWindow(timing.start!, timing.roundLength, index + 1).closesAt)) : undefined;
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
        roundLength: timing.roundLength,
        startsAt: timing.requestedIso(),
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

      <LiveTimingFields timing={timing} label={t("round")} help={t("roundHelp")} />
    </GameCreateLayout>
  );
}
