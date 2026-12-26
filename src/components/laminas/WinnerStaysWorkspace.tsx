"use client";

import { useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { ListenLinksEditor } from "@/components/listen/ListenLinksEditor";
import { OwnShareButton } from "@/components/share/OwnShareSheet";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Link, useRouter } from "@/i18n/navigation";
import { deleteLamina } from "@/lib/api/laminas";
import type { BracketDetail } from "@/lib/api/schemas/laminas";
import { BracketAudience } from "./BracketAudience";
import { BoardCredits, toBoardItems } from "./BracketBoard";
import { BracketParticipantsEditor } from "./BracketParticipantsEditor";
import { TierFromBracketButton } from "./TierFromBracketButton";
import { useBracketGame } from "./use-bracket-game";
import { usePlayView, useReturnFromPlay } from "./use-play-view";
import { WinnerStaysPlay } from "./WinnerStaysPlay";
import { WinnerStaysChain, WinnerStaysChampion, WinnerStaysEntrants, winnerStaysOf } from "./WinnerStaysResult";

// La página de una partida propia de «El que gana sigue» (openspec: add-winner-stays-format, spec winner-stays), con los mismos tres momentos que
// un cuadro: quiénes participan (sin decir el orden), cómo va la cadena y cómo terminó. No hay siembra que cambiar: el orden es del torneo.

const QUIET = "inline-flex min-h-10 items-center font-data text-xs underline-offset-4 hover:underline disabled:opacity-50 [@media(pointer:coarse)]:min-h-11";

export function WinnerStaysWorkspace({ initial, ownerUsername, attribution }: { initial: BracketDetail; ownerUsername: string; attribution: ReactNode }) {
  const t = useTranslations("laminas.winnerStays");
  const tBracket = useTranslations("laminas.bracket");
  const tLaminas = useTranslations("laminas");
  const router = useRouter();
  const game = useBracketGame(initial);
  const { bracket, busy } = game;
  const { playing, enter, leave } = usePlayView();
  const [confirming, setConfirming] = useState<"reset" | "delete" | null>(null);
  const [editing, setEditing] = useState(false);
  const [notice, setNotice] = useState("");
  const playButton = useRef<HTMLButtonElement>(null);
  const championHeading = useRef<HTMLHeadingElement>(null);
  useReturnFromPlay(playing, () => championHeading.current ?? playButton.current);

  if (playing) return <WinnerStaysPlay game={game} attribution={attribution} onLeave={leave} />;

  const { resolved, total } = winnerStaysOf(bracket);
  const moment = resolved === 0 ? "ready" : resolved === total ? "done" : "playing";
  const pageHref = `/users/${encodeURIComponent(ownerUsername)}/cards/${bracket.id}`;
  const audience = <BracketAudience audience={bracket.audience} busy={busy} pageHref={pageHref} onSave={game.saveAudience} />;

  return (
    <div className="flex flex-col gap-8">
      <Link href="/me/games?tab=brackets" className="w-fit font-data text-xs text-paper-muted hover:text-paper">
        ← {tBracket("back")}
      </Link>

      {moment === "done" ? (
        // El campeón ya nombra la partida: el título queda para el lector de pantalla.
        <h1 className="sr-only">{bracket.title}</h1>
      ) : (
        <header className="flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
          <div className="flex min-w-0 flex-col gap-2">
            <h1 className="break-words font-display text-3xl font-bold text-paper sm:text-4xl">{bracket.title}</h1>
            <p className="font-body text-base text-paper-muted">
              {t("summary", { entrants: tBracket(`summary.${bracket.entityType}`, { count: bracket.items.length }) })} {bracket.entryOrder ? t(`order.${bracket.entryOrder}`) : null}
            </p>
          </div>
          <button
            ref={playButton}
            type="button"
            disabled={busy || editing}
            onClick={enter}
            className="inline-flex min-h-12 items-center justify-center rounded bg-amber px-7 font-display text-base font-medium text-ink transition-colors hover:bg-amber-hover disabled:opacity-50 max-sm:w-full"
          >
            {t(moment === "ready" ? "start" : "continue")}
          </button>
        </header>
      )}

      {game.failed ? (
        <p role="alert" className="font-data text-sm text-danger">
          {tBracket("saveError")}
        </p>
      ) : null}

      {moment === "done" ? (
        <WinnerStaysChampion bracket={bracket} headingRef={championHeading}>
          <div className="flex flex-wrap items-start gap-3">
            <OwnShareButton kind="bracket" notice="winnerStays" refId={bracket.id} prominent onChanged={game.markPublic} />
            <TierFromBracketButton bracket={bracket} />
          </div>
          {audience}
        </WinnerStaysChampion>
      ) : (
        audience
      )}

      <section aria-labelledby="winner-stays-heading" className="flex flex-col gap-4">
        <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-6 gap-y-2">
          <h2 id="winner-stays-heading" className="font-display text-xl font-semibold text-paper">
            {moment === "ready" ? t("entrants") : t(`chain.${moment}`)}
          </h2>
          {moment === "ready" ? (
            bracket.editsParticipants && !editing ? (
              <button
                type="button"
                onClick={() => {
                  setEditing(true);
                  setNotice("");
                }}
                className="inline-flex min-h-11 items-center rounded border border-ink-border px-4 font-display text-sm text-paper transition-colors hover:border-amber"
              >
                {tBracket("participants.edit")}
              </button>
            ) : null
          ) : (
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
              {moment === "playing" ? (
                <span className="flex items-center gap-3 font-data text-xs text-paper-muted">
                  {t("resolved", { resolved, total })}
                  <span aria-hidden="true" className="h-1.5 w-32 overflow-hidden rounded-full bg-ink-border">
                    <span className="block h-full rounded-full bg-amber" style={{ width: `${(resolved / total) * 100}%` }} />
                  </span>
                </span>
              ) : (
                <button type="button" onClick={enter} className={`${QUIET} text-paper`}>
                  {t("change")}
                </button>
              )}
              <button type="button" disabled={busy} onClick={() => setConfirming("reset")} className={`${QUIET} text-paper-muted`}>
                {tBracket("reset")}
              </button>
            </div>
          )}
        </div>
        <p role="status" className={notice ? "font-data text-xs text-paper-muted" : "sr-only"}>
          {notice}
        </p>
        {editing ? (
          <BracketParticipantsEditor
            bracket={bracket}
            busy={busy}
            onCancel={() => setEditing(false)}
            onSave={async (targetIds) => {
              const saved = await game.saveParticipants(targetIds);
              if (saved) {
                setEditing(false);
                setNotice(tBracket("participants.saved"));
              }
              return saved;
            }}
          />
        ) : moment === "ready" ? (
          <WinnerStaysEntrants items={bracket.items} />
        ) : (
          <WinnerStaysChain bracket={bracket} />
        )}
        <WinnerStaysCredits bracket={bracket} />
      </section>

      {bracket.editsListenLinks ? (
        <ListenLinksEditor
          container="tournament"
          id={bracket.tournamentId}
          onSaved={({ targetId, link }) => game.setListen(targetId, link && !link.hidden ? { id: link.id, provider: link.provider, url: link.url } : null)}
        />
      ) : null}

      <button type="button" onClick={() => setConfirming("delete")} className={`${QUIET} w-fit text-danger`}>
        {t("delete")}
      </button>

      <ConfirmDialog
        open={confirming === "reset"}
        title={t("resetTitle")}
        message={t("resetMessage")}
        confirmLabel={tBracket("reset")}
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

/** Los créditos de las fotos que se ven: a medias, solo los que ya aparecieron. Por nombre, para no adelantar el orden. */
function WinnerStaysCredits({ bracket }: { bracket: BracketDetail }) {
  const { resolved, total } = winnerStaysOf(bracket);
  const shown = resolved > 0 && resolved < total ? bracket.items.slice(0, resolved + 1) : [...bracket.items].sort((a, b) => a.target.title.localeCompare(b.target.title));
  return <BoardCredits items={toBoardItems(shown)} />;
}
