"use client";

import { useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { ListenLinksEditor } from "@/components/listen/ListenLinksEditor";
import { OwnShareButton } from "@/components/share/OwnShareSheet";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Link, useRouter } from "@/i18n/navigation";
import { deleteLamina } from "@/lib/api/laminas";
import type { BracketDetail } from "@/lib/api/schemas/laminas";
import { versusAgreement, type VersusVotes } from "@/lib/brackets/versus";
import { BracketAudience } from "./BracketAudience";
import { useBracketGame } from "./use-bracket-game";
import { usePlayView, useReturnFromPlay } from "./use-play-view";
import { VersusCrossingsEditor } from "./VersusCrossingsEditor";
import { VersusPlay } from "./VersusPlay";
import { VersusResult } from "./VersusResult";
import { versusOf, VersusRows, VersusScore, versusSongs } from "./VersusRows";
import { VersusTie } from "./VersusTie";

// La página de una partida propia de «Canción por canción» (openspec: add-versus-albums, spec versus-duels): los cruces antes de jugar, cómo va y cómo
// terminó. Los cruces no dependen entre sí, así que cambiar uno se hace aquí mismo, sobre la lista.

const QUIET = "inline-flex min-h-10 items-center font-data text-xs underline-offset-4 hover:underline disabled:opacity-50 [@media(pointer:coarse)]:min-h-11";

export function VersusWorkspace({
  initial,
  ownerUsername,
  attribution,
  community,
}: {
  initial: BracketDetail;
  ownerUsername: string;
  attribution: ReactNode;
  /** Los votos de todas las partidas, si el torneo tiene página y ya son suficientes. */
  community: VersusVotes[] | null;
}) {
  const t = useTranslations("laminas.versus");
  const tBracket = useTranslations("laminas.bracket");
  const tLaminas = useTranslations("laminas");
  const router = useRouter();
  const game = useBracketGame(initial);
  const { bracket, busy } = game;
  const { playing, enter, leave } = usePlayView();
  const [confirming, setConfirming] = useState<"reset" | "delete" | null>(null);
  const [editing, setEditing] = useState(false);
  const [changing, setChanging] = useState(false);
  const [notice, setNotice] = useState("");
  const playButton = useRef<HTMLButtonElement>(null);
  const resultHeading = useRef<HTMLHeadingElement>(null);
  useReturnFromPlay(playing, () => resultHeading.current ?? playButton.current);

  if (playing) return <VersusPlay game={game} attribution={attribution} onLeave={leave} />;
  const sides = bracket.versus;
  if (!sides) return null;

  const { choices, score, resolved, total, tied, finished } = versusOf(bracket);
  const moment = resolved === 0 ? "ready" : finished ? "done" : resolved === total ? "tie" : "playing";
  const agreement = finished && community ? versusAgreement(choices, community) : null;
  const pageHref = `/users/${encodeURIComponent(ownerUsername)}/cards/${bracket.id}`;
  // El aviso de los cruces es de antes de jugar.
  const saved = moment === "ready" ? notice : "";
  const audience = <BracketAudience audience={bracket.audience} busy={busy} pageHref={pageHref} onSave={game.saveAudience} />;

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-8">
      <Link href="/me/games?tab=brackets" className="w-fit font-data text-xs text-paper-muted hover:text-paper">
        ← {tBracket("back")}
      </Link>

      {finished ? (
        // Quien ganó ya nombra la partida: el título queda para el lector de pantalla.
        <h1 className="sr-only">{bracket.title}</h1>
      ) : (
        <header className="flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
          <div className="flex min-w-0 flex-col gap-2">
            <h1 className="break-words font-display text-3xl font-bold text-paper sm:text-4xl">{bracket.title}</h1>
            <p className="font-body text-base text-paper-muted">{t("summary", { count: total, mode: sides.mode })}</p>
          </div>
          {moment === "tie" ? null : (
            <button
              ref={playButton}
              type="button"
              disabled={busy || editing}
              onClick={enter}
              className="inline-flex min-h-12 items-center justify-center rounded bg-amber px-7 font-display text-base font-medium text-ink transition-colors hover:bg-amber-hover disabled:opacity-50 max-sm:w-full"
            >
              {t(moment === "ready" ? "start" : "continue")}
            </button>
          )}
        </header>
      )}

      {game.failed ? (
        <p role="alert" className="font-data text-sm text-danger">
          {tBracket("saveError")}
        </p>
      ) : null}

      {finished ? (
        <>
          <VersusResult bracket={bracket} headingRef={resultHeading} />
          <div className="flex flex-wrap items-start gap-3">
            <OwnShareButton kind="bracket" notice="versus" refId={bracket.id} prominent onChanged={game.markPublic} />
          </div>
        </>
      ) : null}
      {moment === "tie" ? <VersusTie sides={sides} score={score.a} busy={busy} onAnswer={(side) => void game.answerTie(side)} /> : null}
      {audience}

      <section aria-labelledby="versus-heading" className="flex flex-col gap-4">
        <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-6 gap-y-2">
          <h2 id="versus-heading" className="font-display text-xl font-semibold text-paper">
            {t(moment === "ready" ? "crossings" : "rows")}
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
                {t("edit.open")}
              </button>
            ) : null
          ) : (
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
              {moment === "playing" ? (
                <span className="font-data text-xs text-paper-muted">{t("resolved", { resolved, total })}</span>
              ) : (
                <button type="button" aria-pressed={changing} onClick={() => setChanging(!changing)} className={`${QUIET} text-paper`}>
                  {t(changing ? "changeDone" : "change")}
                </button>
              )}
              <button type="button" disabled={busy} onClick={() => setConfirming("reset")} className={`${QUIET} text-paper-muted`}>
                {tBracket("reset")}
              </button>
            </div>
          )}
        </div>
        <p role="status" className={saved || agreement || changing ? "font-body text-[15px] text-paper-muted" : "sr-only"}>
          {saved || (changing ? t("changeHint", { mode: sides.mode }) : agreement && agreement.voted > 0 ? t("agreement", agreement) : "")}{" "}
          {agreement && !changing ? (
            <Link href={`/tournaments/${bracket.tournamentId}`} className="text-paper underline underline-offset-4 hover:text-amber">
              {t("seeCommunity")}
            </Link>
          ) : null}
        </p>
        {editing ? (
          <VersusCrossingsEditor
            bracket={bracket}
            busy={busy}
            onCancel={() => setEditing(false)}
            onSave={async (targetIds) => {
              const saved = await game.saveParticipants(targetIds);
              if (saved) {
                setEditing(false);
                setNotice(t("edit.saved"));
              }
              return saved;
            }}
          />
        ) : (
          <>
            {finished ? null : <VersusScore sides={sides} score={score} />}
            <VersusRows
              sides={sides}
              songs={versusSongs(bracket.items)}
              choices={choices}
              busy={busy}
              onPick={changing && (finished || tied) ? (slot, side) => (choices[slot] === side ? undefined : void game.pick(game.rounds[0]![slot]!, bracket.items[slot * 2 + (side === "a" ? 0 : 1)]!.id)) : undefined}
            />
          </>
        )}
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
          setChanging(false);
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
