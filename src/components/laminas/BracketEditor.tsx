"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useRouter } from "@/i18n/navigation";
import { deleteLamina, resetBracketPicks, setBracketPicks, setBracketSeeds, updateBracket } from "@/lib/api/laminas";
import type { BracketDetail } from "@/lib/api/schemas/laminas";
import { GROUP_MATCHES, groupLetter, groupOfSlot } from "@/lib/brackets/groups";
import {
  applyPick,
  bracketChampion,
  bracketRounds,
  findMatch,
  nextOpenMatch,
  roundMatches,
  ratingKey,
  resolveByRatings,
  resolveRound,
  seedIndex,
  type BracketMatch,
  type BracketPick as SeedPick,
} from "@/lib/brackets/seed";
import { BracketRoundsView, stageKey } from "./BracketRoundsView";

/** Una elección con su origen: `automatic` si salió de "Resolver por mis notas" o "No conozco a ninguno". */
type BracketPick = SeedPick & { automatic?: boolean };
import { SEGMENT_ROW, segmentOption } from "./form-parts";
import { LaminaFinishPanel, type LaminaAudience } from "./LaminaFinishPanel";
import { TierFromBracketButton } from "./TierFromBracketButton";

// Editor y juego de un cuadro propio (spec bracket-laminas, dirección D): en el teléfono, una pila de duelos (el próximo cruce, dos
// botones grandes); en escritorio, la quiniela de la ronda en curso. Cada elección se ve al instante con las reglas puras de
// `src/lib/brackets/seed.ts` y se guarda sola; si el servidor la rechaza, vuelve atrás. Cambiar una elección temprana avisa antes de
// borrar las que dependían de ella. Elegir nunca cambia una valoración.
//
// Grupos + eliminación (add-tournaments-phase4): primero la fase de grupos, un grupo a la vez (la quiniela muestra sus seis duelos y su
// tabla), y la eliminación cuando todos los grupos están decididos.

type Tab = "play" | "seeds" | "rounds";

export function BracketEditor({ initial, ownerUsername }: { initial: BracketDetail; ownerUsername: string }) {
  const t = useTranslations("laminas.bracket");
  const tLaminas = useTranslations("laminas");
  const router = useRouter();
  const [bracket, setBracket] = useState(initial);
  const [tab, setTab] = useState<Tab>("play");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  // Una elección que borra otras espera la confirmación.
  const [pendingChange, setPendingChange] = useState<{ pick: BracketPick; removed: number } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [seedOrder, setSeedOrder] = useState(() => initial.items.map((item) => item.id));
  const [confirmSeeds, setConfirmSeeds] = useState(false);
  const [seedsSaved, setSeedsSaved] = useState(false);

  const ids = bracket.items.map((item) => item.id);
  const layout = bracket.layout;
  const byId = new Map(bracket.items.map((item) => [item.id, item]));
  const rounds = bracketRounds(ids, bracket.picks, layout);
  const open = nextOpenMatch(rounds);
  const champion = bracketChampion(rounds);
  const scoreOf = (id: string) => ratingKey(byId.get(id)?.score ?? null);
  const nameOf = (id: string | null) => (id ? (byId.get(id)?.target.title ?? "") : "");

  /** Las elecciones vigentes con su origen: las nuevas toman el suyo, las demás conservan el que tenían. */
  function withOrigin(live: readonly BracketPick[], changed: readonly BracketPick[]) {
    const origin = new Map([...bracket.picks, ...changed].map((pick) => [`${pick.round}:${pick.slot}`, pick.automatic ?? false]));
    return live.map((pick) => ({ round: pick.round, slot: pick.slot, winner: pick.winner, automatic: origin.get(`${pick.round}:${pick.slot}`) ?? false }));
  }

  async function save(picks: BracketPick[], optimistic: BracketPick[]) {
    const previous = bracket;
    setBracket({ ...bracket, picks: withOrigin(optimistic, picks) });
    setFailed(false);
    setBusy(true);
    try {
      setBracket(await setBracketPicks(bracket.id, picks));
    } catch {
      setBracket(previous);
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  /**
   * Elige; si borra elecciones posteriores, primero lo confirma. `automatic` si sale de "Resolver por mis notas" o "No conozco a
   * ninguno": avanza el cuadro pero no cuenta como voto del torneo.
   */
  function choose(match: BracketMatch, winner: string, { confirmed = false, automatic = false } = {}) {
    const pick = { round: match.round, slot: match.slot, winner, automatic };
    const result = applyPick(ids, bracket.picks, pick, layout);
    if (!result) return;
    if (result.removed.length > 0 && !confirmed) {
      setPendingChange({ pick, removed: result.removed.length });
      return;
    }
    setAnnouncement(t("announce", { name: nameOf(winner) }));
    void save([pick], result.picks);
  }

  function resolveMany(resolved: BracketPick[]) {
    if (resolved.length === 0) return;
    const picks = resolved.map((pick) => ({ ...pick, automatic: true }));
    let current: BracketPick[] = bracket.picks;
    for (const pick of picks) current = applyPick(ids, current, pick, layout)?.picks ?? current;
    setAnnouncement(picks.map((pick) => t("announce", { name: nameOf(pick.winner) })).join(" "));
    void save(picks, current);
  }

  function resolveOne(match: BracketMatch) {
    if (match.a === null || match.b === null) return;
    choose(match, resolveByRatings(match.a, match.b, scoreOf, seedIndex(ids)), { automatic: true });
  }

  async function reset() {
    setConfirmReset(false);
    setBusy(true);
    try {
      setBracket(await resetBracketPicks(bracket.id));
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  async function saveSeeds() {
    setConfirmSeeds(false);
    setBusy(true);
    setFailed(false);
    try {
      const saved = await setBracketSeeds(bracket.id, seedOrder);
      setBracket(saved);
      setSeedOrder(saved.items.map((item) => item.id));
      setSeedsSaved(true);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  function moveSeed(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= seedOrder.length) return;
    const next = [...seedOrder];
    [next[index], next[target]] = [next[target]!, next[index]!];
    setSeedOrder(next);
    setSeedsSaved(false);
  }

  async function publish(audience: LaminaAudience): Promise<boolean> {
    try {
      setBracket(await updateBracket(bracket.id, { audience }));
      return true;
    } catch {
      setFailed(true);
      return false;
    }
  }

  const seedsChanged = seedOrder.some((id, index) => id !== ids[index]);
  // En la fase de grupos, "la ronda en curso" es el grupo del próximo duelo.
  const openGroup = open && open.round === 0 ? groupOfSlot(open.slot) : null;
  const currentRound = open
    ? roundMatches(rounds, open.round).filter((match) => openGroup === null || groupOfSlot(match.slot) === openGroup)
    : null;
  const openIndex = currentRound && open ? currentRound.filter((match) => match.a !== null && match.b !== null).findIndex((match) => match.slot === open.slot) : -1;
  const stageLabel = openGroup !== null ? t("group", { letter: groupLetter(openGroup) }) : currentRound ? t(`stages.${stageKey(currentRound.length * 2)}`) : "";
  const progressLabel =
    openGroup !== null
      ? t("groupProgress", { letter: groupLetter(openGroup), current: openIndex + 1, total: GROUP_MATCHES })
      : currentRound
        ? t("progress", { stage: stageLabel, current: openIndex + 1, total: currentRound.length })
        : "";
  const resolveCurrent = () =>
    open
      ? resolveMany(
          resolveRound(ids, bracket.picks, open.round, scoreOf, layout, (match) => openGroup === null || groupOfSlot(match.slot) === openGroup),
        )
      : undefined;

  function sideButton(match: BracketMatch, id: string, size: "large" | "row") {
    const item = byId.get(id)!;
    const chosen = match.winner === id;
    return (
      <button
        type="button"
        aria-pressed={chosen}
        aria-label={chosen ? t("chosen", { name: item.target.title }) : t("choose", { name: item.target.title })}
        disabled={busy}
        onClick={() => choose(match, id)}
        className={
          size === "large"
            ? `flex min-h-28 w-full flex-col items-start justify-center gap-1 rounded-lg border p-4 text-left transition-colors disabled:opacity-60 ${chosen ? "border-amber bg-amber/10" : "border-ink-border bg-ink-surface hover:border-amber"}`
            : `flex min-h-11 flex-1 items-center gap-2 rounded border px-3 py-2 text-left transition-colors disabled:opacity-60 ${chosen ? "border-amber bg-amber/10" : match.winner ? "border-ink-border opacity-50" : "border-ink-border bg-ink-surface hover:border-amber"}`
        }
      >
        <span className="font-data text-[11px] text-paper-muted">{t("seed", { seed: item.seed })}</span>
        <span className={`min-w-0 truncate font-display ${size === "large" ? "text-xl" : "text-sm"} ${chosen ? "text-amber" : "text-paper"}`}>{item.target.title}</span>
        {item.target.artistName ? <span className="min-w-0 truncate font-data text-xs text-paper-muted">{item.target.artistName}</span> : null}
      </button>
    );
  }

  return (
    <section className="flex flex-col gap-5">
      <header className="flex flex-col gap-1">
        <p className="font-data text-xs uppercase tracking-wider text-paper-muted">
          {layout === "groups" ? t("formatGroups", { size: bracket.size }) : t("format", { size: bracket.size })}
        </p>
        <h1 className="font-display text-2xl text-paper">{bracket.title}</h1>
      </header>

      <div role="group" aria-label={t("tabs.label")} className={SEGMENT_ROW}>
        {(["play", "seeds", "rounds"] as const).map((option) => (
          <button key={option} type="button" aria-pressed={tab === option} onClick={() => setTab(option)} className={segmentOption(tab === option)}>
            {t(`tabs.${option}`)}
          </button>
        ))}
      </div>

      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>
      {failed ? (
        <p role="alert" className="font-data text-xs text-danger">
          {t("saveError")}
        </p>
      ) : null}

      {tab === "play" ? (
        open && currentRound ? (
          <div className="flex flex-col gap-4">
            {/* Teléfono: la pila de duelos, uno a la vez. */}
            <div className="flex flex-col gap-3 sm:hidden">
              <p className="font-data text-xs text-paper-muted">{progressLabel}</p>
              {sideButton(open, open.a!, "large")}
              {sideButton(open, open.b!, "large")}
              <div className="flex flex-wrap gap-x-5 gap-y-2">
                <button type="button" disabled={busy} onClick={() => resolveOne(open)} className="min-h-11 font-data text-xs text-paper-muted underline-offset-4 hover:text-paper hover:underline">
                  {t("dontKnow")}
                </button>
                <button type="button" disabled={busy} onClick={() => resolveOne(open)} className="min-h-11 font-data text-xs text-amber underline-offset-4 hover:underline">
                  {t("resolveMatch")}
                </button>
              </div>
            </div>
            {/* Escritorio: la quiniela de la ronda en curso. */}
            <div className="hidden flex-col gap-3 sm:flex">
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <h2 className="font-display text-lg text-paper">{stageLabel}</h2>
                <button type="button" disabled={busy} onClick={resolveCurrent} className="min-h-9 font-data text-xs text-amber underline-offset-4 hover:underline">
                  {openGroup !== null ? t("resolveGroup") : t("resolveRound")}
                </button>
              </div>
              <ol className="flex flex-col gap-2">
                {currentRound.map((match) =>
                  match.a !== null && match.b !== null ? (
                    <li key={match.slot} className="flex items-center gap-2">
                      {sideButton(match, match.a, "row")}
                      <span aria-hidden className="font-data text-xs text-paper-muted">
                        vs
                      </span>
                      {sideButton(match, match.b, "row")}
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => resolveOne(match)}
                        aria-label={`${t("dontKnow")}: ${t("matchLabel", { a: nameOf(match.a), b: nameOf(match.b) })}`}
                        className="min-h-11 shrink-0 px-2 font-data text-[11px] text-paper-muted hover:text-paper"
                      >
                        ?
                      </button>
                    </li>
                  ) : null,
                )}
              </ol>
            </div>
            <p className="font-data text-xs text-paper-muted">{t("resolveHint")}</p>
          </div>
        ) : (
          <div className="flex flex-col gap-2 rounded border border-amber/40 bg-ink-surface p-4">
            <h2 className="font-display text-lg text-paper">{t("doneTitle")}</h2>
            <p className="font-body text-sm text-paper-muted">{t("doneText", { name: nameOf(champion) })}</p>
            <TierFromBracketButton bracket={bracket} />
          </div>
        )
      ) : null}

      {tab === "rounds" ? (
        <BracketRoundsView
          items={bracket.items.map((item) => ({ id: item.id, seed: item.seed, title: item.target.title, artistName: item.target.artistName }))}
          picks={bracket.picks}
          layout={layout}
          onPick={busy ? undefined : (match, winner) => choose(match, winner)}
        />
      ) : null}

      {tab === "seeds" ? (
        <div className="flex flex-col gap-3">
          <p className="font-body text-sm text-paper-muted">{layout === "groups" ? t("seedsHintGroups") : t("seedsHint")}</p>
          <ol className="flex flex-col gap-1">
            {seedOrder.map((id, index) => {
              const item = byId.get(id)!;
              return (
                <li key={id} className="flex items-center gap-2 rounded border border-ink-border bg-ink-surface px-2 py-1">
                  <span className="w-7 text-center font-data text-sm text-paper-muted">{index + 1}</span>
                  <span className="min-w-0 flex-1 truncate font-display text-sm text-paper">{item.target.title}</span>
                  <button type="button" disabled={index === 0} onClick={() => moveSeed(index, -1)} aria-label={t("moveUp", { name: item.target.title })} className="min-h-9 min-w-9 font-data text-paper-muted hover:text-paper disabled:opacity-30">
                    ↑
                  </button>
                  <button
                    type="button"
                    disabled={index === seedOrder.length - 1}
                    onClick={() => moveSeed(index, 1)}
                    aria-label={t("moveDown", { name: item.target.title })}
                    className="min-h-9 min-w-9 font-data text-paper-muted hover:text-paper disabled:opacity-30"
                  >
                    ↓
                  </button>
                </li>
              );
            })}
          </ol>
          <div className="flex items-center gap-3">
            <button
              type="button"
              disabled={!seedsChanged || busy}
              onClick={() => (bracket.picks.length > 0 ? setConfirmSeeds(true) : void saveSeeds())}
              className="rounded bg-amber px-4 py-2 font-display text-sm text-ink transition-colors hover:bg-amber-hover disabled:opacity-50"
            >
              {t("seedsSave")}
            </button>
            {seedsSaved ? <span className="font-data text-xs text-paper-muted">{t("seedsSaved")}</span> : null}
          </div>
        </div>
      ) : null}

      <LaminaFinishPanel
        kind="bracket"
        refId={bracket.id}
        ownerUsername={ownerUsername}
        audience={bracket.audience}
        busy={busy}
        canFinish
        emptyHint={t("emptyHint")}
        onPublish={publish}
      />

      <div className="flex flex-wrap gap-x-5 gap-y-2">
        {bracket.picks.length > 0 ? (
          <button type="button" onClick={() => setConfirmReset(true)} className="font-data text-xs text-paper-muted underline-offset-2 hover:underline">
            {t("reset")}
          </button>
        ) : null}
        <button type="button" onClick={() => setConfirmDelete(true)} className="font-data text-xs text-danger underline-offset-2 hover:underline">
          {tLaminas("delete")}
        </button>
      </div>

      <ConfirmDialog
        open={pendingChange !== null}
        title={t("changeTitle")}
        message={t("changeMessage", { count: pendingChange?.removed ?? 0 })}
        confirmLabel={t("changeConfirm")}
        cancelLabel={tLaminas("cancel")}
        danger
        onConfirm={() => {
          const change = pendingChange;
          setPendingChange(null);
          if (!change) return;
          const match = findMatch(rounds, change.pick.round, change.pick.slot);
          if (match) choose(match, change.pick.winner, { confirmed: true, automatic: change.pick.automatic ?? false });
        }}
        onCancel={() => setPendingChange(null)}
      />
      <ConfirmDialog
        open={confirmReset}
        title={t("resetTitle")}
        message={t("resetMessage")}
        confirmLabel={t("reset")}
        cancelLabel={tLaminas("cancel")}
        danger
        onConfirm={() => void reset()}
        onCancel={() => setConfirmReset(false)}
      />
      <ConfirmDialog
        open={confirmSeeds}
        title={t("seedsTitle")}
        message={t("seedsMessage")}
        confirmLabel={t("seedsSave")}
        cancelLabel={tLaminas("cancel")}
        danger
        onConfirm={() => void saveSeeds()}
        onCancel={() => setConfirmSeeds(false)}
      />
      <ConfirmDialog
        open={confirmDelete}
        title={tLaminas("deleteTitle")}
        message={tLaminas("deleteMessage")}
        confirmLabel={tLaminas("delete")}
        cancelLabel={tLaminas("cancel")}
        danger
        onConfirm={() => {
          setConfirmDelete(false);
          void deleteLamina(bracket.id).then(() => router.push("/me/games"));
        }}
        onCancel={() => setConfirmDelete(false)}
      />
    </section>
  );
}
