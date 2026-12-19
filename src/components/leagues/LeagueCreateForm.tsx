"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { EntrantPicker } from "@/components/games/EntrantPicker";
import type { Entrant } from "@/components/games/entrants";
import { Choice, GameField } from "@/components/games/fields";
import { GameCreateLayout } from "@/components/games/GameCreateLayout";
import { PickedEntrants } from "@/components/games/PickedEntrants";
import { LeaguePreview } from "@/components/games/previews";
import { useCreateError } from "@/components/games/use-create-error";
import { useEntrantDetails } from "@/components/games/use-entrants";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useRouter } from "@/i18n/navigation";
import { createLeague } from "@/lib/api/leagues";
import { DUEL_ENTITY_TYPES, type DuelEntityType } from "@/lib/duels";
import { leagueStatus } from "@/lib/games/form-status";
import { LEAGUE_CADENCES, LEAGUE_LIMITS, matchdayCount, type LeagueCadence } from "@/lib/leagues/rules";

// Alta de una liga (openspec: add-tournaments-phase5, redesign-game-creation-forms): participantes de cada división, cadencia de las jornadas y
// plazas de ascenso, con las tablas armándose al lado. La temporada 1 empieza al crearla.

const { minDivisions, maxDivisions, minDivisionSize, maxDivisionSize, minPromotionSpots, maxPromotionSpots } = LEAGUE_LIMITS;
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, index) => ({ value: from + index, label: String(from + index) }));

export function LeagueCreateForm() {
  const t = useTranslations("duels.gameForm");
  const tLeague = useTranslations("duels.leagues");
  const router = useRouter();
  const [entityType, setEntityType] = useState<DuelEntityType>("artist");
  const [picked, setPicked] = useState<Entrant[][]>([[]]);
  const [active, setActive] = useState(0);
  const [cadence, setCadence] = useState<LeagueCadence>("weekly");
  const [spots, setSpots] = useState(1);
  // Cuántas divisiones se pidió dejar cuando eso quita participantes: espera confirmación.
  const [shrinkTo, setShrinkTo] = useState<number | null>(null);
  const [editedTitle, setEditedTitle] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useCreateError();

  const everyone = useEntrantDetails(
    entityType,
    useMemo(() => picked.flat(), [picked]),
  );
  const offsets = picked.map((_, index) => picked.slice(0, index).reduce((sum, division) => sum + division.length, 0));
  const divisions = picked.map((division, index) => everyone.slice(offsets[index], offsets[index]! + division.length));
  const several = divisions.length > 1;
  const names = divisions.map((_, index) => tLeague(`division.${index + 1}` as "division.1"));
  const current = divisions[active] ?? [];
  const title = editedTitle ?? tLeague(`kind.${entityType}`);
  const status = leagueStatus({ counts: divisions.map((division) => division.length), spots, title });
  const statusText =
    status.message === "missingDivision" ? t("status.missingDivision", { count: status.values.count, name: names[status.values.division - 1]! }) : t(`status.${status.message}`, status.values ?? {});
  const matchdays = Math.max(...divisions.map((division) => matchdayCount(Math.max(division.length, minDivisionSize))));

  function chooseType(next: DuelEntityType) {
    if (next === entityType) return;
    setEntityType(next);
    setPicked(picked.map(() => []));
  }

  function resize(count: number) {
    setPicked(Array.from({ length: count }, (_, index) => picked[index] ?? []));
    setActive(Math.min(active, count - 1));
    setShrinkTo(null);
  }

  function chooseCount(count: number) {
    if (picked.slice(count).some((division) => division.length > 0)) setShrinkTo(count);
    else resize(count);
  }

  const update = (entrants: Entrant[]) => setPicked(picked.map((division, index) => (index === active ? entrants : division)));

  async function submit() {
    setPending(true);
    setError(null);
    try {
      const created = await createLeague({
        title: title.trim(),
        entityType,
        cadence,
        promotionSpots: several ? spots : minPromotionSpots,
        divisions: picked.map((division) => division.map((entrant) => entrant.id)),
      });
      router.push(`/leagues/${created.id}`);
    } catch (reason) {
      setError(reason);
      setPending(false);
    }
  }

  return (
    <>
      <GameCreateLayout
        kind="league"
        title={title}
        titleMax={LEAGUE_LIMITS.titleMax}
        onTitle={setEditedTitle}
        status={status}
        statusText={statusText}
        visibilityHelp={t("visibilityHelp.league", { max: LEAGUE_LIMITS.activePerOwner })}
        pending={pending}
        error={error}
        onMissing={() => {
          if (status.message === "missingDivision") setActive(status.values.division - 1);
        }}
        onSubmit={submit}
        preview={
          <>
            <p className="font-data text-[13px] text-paper-muted">{t("preview.matchdays", { count: matchdays, cadence })}</p>
            <LeaguePreview divisions={divisions} names={names} spots={spots} />
          </>
        }
      >
        <GameField label={t("type")}>
          <Choice options={DUEL_ENTITY_TYPES.map((value) => ({ value, label: t(`types.${value}`) }))} value={entityType} onChange={chooseType} />
        </GameField>

        <div className="grid gap-x-7 gap-y-6 sm:grid-cols-2">
          <GameField label={t("divisions")} help={t("divisionsHelp")}>
            <Choice options={range(minDivisions, maxDivisions)} value={picked.length} onChange={chooseCount} />
          </GameField>
          {several ? (
            <GameField label={t("spots")} help={t("spotsHelp")} name="spots">
              <Choice options={range(minPromotionSpots, maxPromotionSpots)} value={spots} onChange={setSpots} />
            </GameField>
          ) : null}
          <GameField label={t("cadence")} help={t("cadenceHelp")}>
            <Choice options={LEAGUE_CADENCES.map((value) => ({ value, label: t(`cadences.${value}`) }))} value={cadence} onChange={setCadence} />
          </GameField>
        </div>

        <GameField
          label={t("entrants")}
          help={t("entrantsHelp.league", { min: minDivisionSize, max: maxDivisionSize })}
          name="entrants"
          aside={current.length > 0 ? t("picked", { count: current.length }) : null}
        >
          {several ? <Choice options={names.map((name, value) => ({ value, label: `${name} · ${picked[value]!.length}` }))} value={active} onChange={setActive} /> : null}
          <EntrantPicker
            key={entityType}
            entityType={entityType}
            label={several ? t("searchInto", { division: names[active]! }) : t(`search.${entityType}`)}
            picked={everyone}
            full={current.length >= maxDivisionSize}
            max={maxDivisionSize}
            onPick={(entrant) => update([...picked[active]!, entrant])}
          >
            <PickedEntrants key={active} entrants={current} onChange={update} />
          </EntrantPicker>
        </GameField>
      </GameCreateLayout>
      <ConfirmDialog
        open={shrinkTo !== null}
        title={t("removeDivision.title")}
        message={t("removeDivision.message", { count: shrinkTo === null ? 0 : picked.slice(shrinkTo).flat().length })}
        confirmLabel={t("removeDivision.confirm")}
        cancelLabel={t("removeDivision.cancel")}
        danger
        onConfirm={() => resize(shrinkTo!)}
        onCancel={() => setShrinkTo(null)}
      />
    </>
  );
}
