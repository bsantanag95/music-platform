"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { OwnShareButton } from "@/components/share/OwnShareSheet";
import { ListenLinksEditor } from "@/components/listen/ListenLinksEditor";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Link, useRouter } from "@/i18n/navigation";
import { deleteLamina } from "@/lib/api/laminas";
import type { BracketDetail } from "@/lib/api/schemas/laminas";
import { bracketMoment, bracketProgress } from "@/lib/brackets/view";
import { participantKind } from "@/lib/musicians";
import { replaceUrl } from "@/lib/router-url";
import { BracketAudience } from "./BracketAudience";
import { BoardCredits, BracketBoard, toBoardItems } from "./BracketBoard";
import { BracketChampion } from "./BracketChampion";
import { BracketParticipantsEditor } from "./BracketParticipantsEditor";
import { BracketPlay } from "./BracketPlay";
import { OfficialBracketControls } from "./OfficialBracketControls";
import { TierFromBracketButton } from "./TierFromBracketButton";
import { useBracketGame } from "./use-bracket-game";

// La página de un cuadro propio (spec bracket-laminas, openspec: redesign-bracket-play; mockups/bracket-play-2026-12, propuesta A). Tres
// momentos, sin pestañas: «Así quedará el cuadro» con la siembra, «Así va el cuadro» y «Así terminó el cuadro» con el campeón, compartir y
// quién lo ve. Jugar es otra pantalla (`BracketPlay`), en la misma ruta con `?view=play`: así «Atrás» sale del juego, recargar vuelve a él y
// las dos comparten el estado.
// Antes de jugar, el dueño de un torneo que nadie más jugó puede quitar, reemplazar y agregar participantes (add-bracket-byes).

const QUIET = "inline-flex min-h-10 items-center font-data text-xs underline-offset-4 hover:underline disabled:opacity-50 [@media(pointer:coarse)]:min-h-11";
const PRIMARY =
  "inline-flex min-h-12 items-center justify-center rounded bg-amber px-7 font-display text-base font-medium text-ink transition-colors hover:bg-amber-hover disabled:opacity-50 max-sm:w-full";

const isPlayUrl = () => new URLSearchParams(window.location.search).get("view") === "play";

/** Entrar y salir del juego con el historial del navegador. */
function usePlayView() {
  const params = useSearchParams();
  const [playing, setPlaying] = useState(params.get("view") === "play");
  const pathname = useRef<string | null>(null);
  // Entró con el botón de la página: salir es volver atrás. Por enlace directo no hay página a la que volver.
  const pushed = useRef(false);

  useEffect(() => {
    pathname.current = window.location.pathname;
    const onPopState = () => {
      if (window.location.pathname !== pathname.current) return;
      setPlaying(isPlayUrl());
      pushed.current = isPlayUrl();
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  return {
    playing,
    enter() {
      window.history.pushState(null, "", `${window.location.pathname}?view=play`);
      pushed.current = true;
      setPlaying(true);
    },
    leave() {
      setPlaying(false);
      if (pushed.current) window.history.back();
      else replaceUrl(window.location.pathname);
      pushed.current = false;
    },
  };
}

export function BracketWorkspace({ initial, ownerUsername, attribution }: { initial: BracketDetail; ownerUsername: string; /** La atribución de datos y carátulas del pie, que la pantalla de juego tapa. */ attribution: ReactNode }) {
  const t = useTranslations("laminas.bracket");
  const tLaminas = useTranslations("laminas");
  const router = useRouter();
  const game = useBracketGame(initial);
  const { bracket, rounds, busy } = game;
  const { playing, enter, leave } = usePlayView();
  const [confirming, setConfirming] = useState<"reset" | "delete" | null>(null);
  // Siembra en edición: los ids en su orden nuevo y el primero tocado.
  const [seedOrder, setSeedOrder] = useState<string[] | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [editingParticipants, setEditingParticipants] = useState(false);
  const [notice, setNotice] = useState("");
  const playButton = useRef<HTMLButtonElement>(null);
  const championHeading = useRef<HTMLHeadingElement>(null);

  // Al volver del juego, el foco va a lo que sigue; y se refresca lo que el router guardó, para que otras páginas (y «Atrás») no
  // muestren el cuadro de antes de jugar.
  const wasPlaying = useRef(playing);
  useEffect(() => {
    if (wasPlaying.current && !playing) {
      window.scrollTo(0, 0);
      (championHeading.current ?? playButton.current)?.focus({ preventScroll: true });
      router.refresh();
    }
    wasPlaying.current = playing;
  }, [playing, router]);

  if (playing) return <BracketPlay game={game} attribution={attribution} onLeave={leave} />;

  const moment = bracketMoment(rounds);
  const progress = bracketProgress(rounds);
  const items = toBoardItems(bracket.items);
  const byId = new Map(items.map((item) => [item.id, item]));
  const shownItems = seedOrder ? seedOrder.map((id, index) => ({ ...byId.get(id)!, seed: index + 1 })) : items;
  const pageHref = `/users/${encodeURIComponent(ownerUsername)}/cards/${bracket.id}`;

  function swap(id: string) {
    setNotice("");
    if (selected === null || selected === id) {
      setSelected(selected === id ? null : id);
      return;
    }
    const other = selected;
    setSeedOrder((order) => order!.map((current) => (current === id ? other : current === other ? id : current)));
    setSelected(null);
    setNotice(t("seedsSwapped", { a: byId.get(other)!.title, b: byId.get(id)!.title }));
  }

  function closeSeeds() {
    setSeedOrder(null);
    setSelected(null);
  }

  async function saveSeeds() {
    const order = seedOrder!;
    if (order.every((id, index) => id === items[index]!.id)) {
      setNotice("");
      return closeSeeds();
    }
    if (await game.saveSeeds(order)) {
      closeSeeds();
      setNotice(t("seedsSaved"));
    }
  }

  const audience = <BracketAudience audience={bracket.audience} busy={busy} pageHref={pageHref} onSave={game.saveAudience} />;

  return (
    <div className="flex flex-col gap-8">
      <Link href="/me/games?tab=brackets" className="w-fit font-data text-xs text-paper-muted hover:text-paper">
        ← {t("back")}
      </Link>

      {moment === "done" ? (
        // El campeón ya nombra el cuadro: el título queda para el lector de pantalla.
        <h1 className="sr-only">{bracket.title}</h1>
      ) : (
        <header className="flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
          <div className="flex min-w-0 flex-col gap-2">
            <h1 className="break-words font-display text-3xl font-bold text-paper sm:text-4xl">{bracket.title}</h1>
            <p className="font-body text-base text-paper-muted">
              {t(`summary.${participantKind(bracket.entityType, bracket.instrument)}`, { count: bracket.items.length })}, {t(`summary.${bracket.layout}`)}.
              {bracket.official ? "" : ` ${t(`audience.hint.${bracket.audience}`)}`}
            </p>
            {bracket.official ? <p className="w-fit rounded border border-amber/60 px-2 py-0.5 font-data text-xs text-amber">{t("official.badge")}</p> : null}
          </div>
          {bracket.official ? (
            // Un torneo oficial no se juega desde acá: se publica y lo juega cada persona con «Arma la tuya».
            <OfficialBracketControls
              bracket={bracket}
              busy={busy}
              disabled={seedOrder !== null || editingParticipants}
              onPublish={game.publishOfficial}
              onWithdraw={game.withdrawOfficial}
            />
          ) : (
            <button ref={playButton} type="button" disabled={busy || seedOrder !== null || editingParticipants} onClick={enter} className={PRIMARY}>
              {moment === "ready" ? t("start") : t("continue")}
            </button>
          )}
        </header>
      )}

      {game.failed ? (
        <p role="alert" className="font-data text-sm text-danger">
          {t("saveError")}
        </p>
      ) : null}

      {moment === "done" ? (
        <BracketChampion bracket={bracket} headingRef={championHeading}>
          <div className="flex flex-wrap items-start gap-3">
            <OwnShareButton kind="bracket" refId={bracket.id} prominent onChanged={game.markPublic} />
            <TierFromBracketButton bracket={bracket} />
          </div>
          {audience}
        </BracketChampion>
      ) : bracket.audience !== "private" && !bracket.official ? (
        // Un cuadro que ya se ve y volvió a empezar: sin esto no habría cómo dejarlo privado.
        audience
      ) : null}

      <section aria-labelledby="bracket-board-heading" className="flex flex-col gap-4">
        <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-6 gap-y-2">
          <h2 id="bracket-board-heading" className="font-display text-xl font-semibold text-paper">
            {t(`moment.${moment}`)}
          </h2>
          {moment === "ready" ? (
            seedOrder ? (
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    closeSeeds();
                    setNotice("");
                  }}
                  className={`${QUIET} text-paper-muted`}
                >
                  {tLaminas("cancel")}
                </button>
                <button type="button" disabled={busy} onClick={() => void saveSeeds()} className="inline-flex min-h-11 items-center rounded bg-amber px-4 font-display text-sm text-ink transition-colors hover:bg-amber-hover disabled:opacity-50">
                  {t("seedsSave")}
                </button>
              </div>
            ) : editingParticipants ? null : (
              <div className="flex flex-wrap items-center gap-2">
                {bracket.editsParticipants ? (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingParticipants(true);
                      setNotice("");
                    }}
                    className="inline-flex min-h-11 items-center rounded border border-ink-border px-4 font-display text-sm text-paper transition-colors hover:border-amber"
                  >
                    {t("participants.edit")}
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => {
                    setSeedOrder(items.map((item) => item.id));
                    setNotice("");
                  }}
                  className="inline-flex min-h-11 items-center rounded border border-ink-border px-4 font-display text-sm text-paper transition-colors hover:border-amber"
                >
                  {t("seedsEdit")}
                </button>
              </div>
            )
          ) : (
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
              {moment === "playing" ? (
                <span className="flex items-center gap-3 font-data text-xs text-paper-muted">
                  {t("resolved", progress)}
                  <span aria-hidden="true" className="h-1.5 w-32 overflow-hidden rounded-full bg-ink-border">
                    <span className="block h-full rounded-full bg-amber" style={{ width: `${(progress.resolved / progress.total) * 100}%` }} />
                  </span>
                </span>
              ) : (
                <button type="button" onClick={enter} className={`${QUIET} text-paper`}>
                  {t("changeResult")}
                </button>
              )}
              <button type="button" disabled={busy} onClick={() => setConfirming("reset")} className={`${QUIET} text-paper-muted`}>
                {t("reset")}
              </button>
            </div>
          )}
        </div>
        {seedOrder ? (
          <p className="font-body text-sm text-paper-muted">{selected ? t("seedsSecond", { name: byId.get(selected)!.title }) : bracket.layout === "groups" ? t("seedsHintGroups") : t("seedsHint")}</p>
        ) : null}
        <p role="status" className={notice ? "font-data text-xs text-paper-muted" : "sr-only"}>
          {notice}
        </p>
        {editingParticipants ? (
          <BracketParticipantsEditor
            bracket={bracket}
            busy={busy}
            onCancel={() => setEditingParticipants(false)}
            onSave={async (targetIds) => {
              const saved = await game.saveParticipants(targetIds);
              if (saved) {
                setEditingParticipants(false);
                setNotice(t("participants.saved"));
              }
              return saved;
            }}
          />
        ) : (
          <BracketBoard items={shownItems} picks={bracket.picks} layout={bracket.layout} action={seedOrder ? { type: "swap", selected, onSelect: swap } : undefined} />
        )}
        <BoardCredits items={items} />
      </section>

      {bracket.editsListenLinks ? (
        <ListenLinksEditor
          container="tournament"
          id={bracket.tournamentId}
          onSaved={({ targetId, link }) => game.setListen(targetId, link && !link.hidden ? { id: link.id, provider: link.provider, url: link.url } : null)}
        />
      ) : null}

      {bracket.official ? null : (
        <button type="button" onClick={() => setConfirming("delete")} className={`${QUIET} w-fit text-danger`}>
          {t("delete")}
        </button>
      )}

      <ConfirmDialog
        open={confirming === "reset"}
        title={t("resetTitle")}
        message={t("resetMessage")}
        confirmLabel={t("reset")}
        cancelLabel={tLaminas("cancel")}
        danger
        onConfirm={() => {
          setConfirming(null);
          void game.reset();
        }}
        onCancel={() => setConfirming(null)}
      />
      <ConfirmDialog
        open={confirming === "delete"}
        title={t("deleteTitle")}
        message={tLaminas("deleteMessage")}
        confirmLabel={t("delete")}
        cancelLabel={tLaminas("cancel")}
        danger
        onConfirm={() => {
          setConfirming(null);
          void deleteLamina(bracket.id).then(() => router.push("/me/games"));
        }}
        onCancel={() => setConfirming(null)}
      />
    </div>
  );
}
