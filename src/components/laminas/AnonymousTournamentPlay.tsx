"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { BracketDetail } from "@/lib/api/schemas/laminas";
import { ANONYMOUS_PLAY_SAVED, browserStorage, readAnonymousPlay, readAnonymousTie, writeAnonymousPlay, type AnonymousPick } from "@/lib/brackets/anonymous-play";
import { encodeBracketPicks } from "@/lib/brackets/share-code";
import { encodeVersus, otherSide, type VersusSide } from "@/lib/brackets/versus";
import { buildIntentAuthHref } from "@/lib/laminas/intent";
import { LazyShareSheet } from "@/components/share/LazyShareSheet";
import { BracketPlay } from "./BracketPlay";
import { useBracketGame } from "./use-bracket-game";
import { usePlayView } from "./use-play-view";
import { VersusPlay } from "./VersusPlay";
import { versusOf } from "./VersusRows";
import { WinnerStaysPlay } from "./WinnerStaysPlay";

// Jugar un torneo sin sesión (openspec: add-anonymous-tournament-play, design D1 y D5): la misma pantalla de juego que con cuenta, sobre
// el cuadro de vista previa del torneo. Nada va al servidor: cada elección se guarda en este navegador, y «Guarda tu cuadro» lleva al
// registro con la intención `torneo`, que al volver crea el cuadro con lo jugado. Con campeón, «Compartir mi cuadro» abre la imagen «Mi cuadro»
// (add-anonymous-bracket-share-image): lo elegido viaja como código en la referencia, así que tampoco hace falta guardarlo.

const PRIMARY = "inline-flex min-h-11 items-center rounded bg-amber px-4 py-2 font-display text-sm text-ink transition-colors hover:bg-amber-hover disabled:opacity-60";
const QUIET = "inline-flex min-h-11 items-center font-data text-xs text-paper-muted underline-offset-4 transition-colors hover:text-paper hover:underline";

export function AnonymousTournamentPlay({ preview, attribution }: { preview: BracketDetail; attribution: ReactNode }) {
  const t = useTranslations("laminas.tournament");
  // Lo guardado se lee al montar: en el servidor no hay almacenamiento y la primera pintura tiene que coincidir.
  const [stored, setStored] = useState<{ picks: AnonymousPick[]; tieSide: VersusSide | null } | null>(null);
  useEffect(() => {
    const storage = browserStorage();
    const picks = storage ? readAnonymousPlay(storage, preview.tournamentId, preview.items.map((item) => item.id)) : [];
    setStored({ picks, tieSide: storage && picks.length > 0 ? readAnonymousTie(storage, preview.tournamentId) : null });
  }, [preview]);

  if (stored === null) {
    return (
      <button type="button" disabled className={PRIMARY}>
        {t("anonPlay")}
      </button>
    );
  }
  return <LoadedPlay preview={{ ...preview, picks: stored.picks, versus: preview.versus && { ...preview.versus, tieSide: stored.tieSide } }} attribution={attribution} />;
}

function LoadedPlay({ preview, attribution }: { preview: BracketDetail; attribution: ReactNode }) {
  const t = useTranslations("laminas.tournament");
  const store = useMemo(
    () => ({
      save: (picks: BracketDetail["picks"], tieSide: VersusSide | null) => {
        const storage = browserStorage();
        if (storage) writeAnonymousPlay(storage, preview.tournamentId, picks, Date.now(), tieSide);
        window.dispatchEvent(new Event(ANONYMOUS_PLAY_SAVED));
      },
    }),
    [preview.tournamentId],
  );
  const game = useBracketGame(preview, store);
  const { playing, enter, leave } = usePlayView();
  const [sharing, setSharing] = useState(false);
  const tChain = useTranslations("laminas.winnerStays");
  const tVersus = useTranslations("laminas.versus");
  const chain = preview.layout === "winner_stays";
  const versus = preview.layout === "versus" ? { sides: preview.versus!, state: versusOf(game.bracket) } : null;
  const Play = versus ? VersusPlay : chain ? WinnerStaysPlay : BracketPlay;
  if (playing) return <Play game={game} attribution={attribution} onLeave={leave} />;

  const intent = { kind: "tournament" as const, id: preview.tournamentId };
  const started = game.bracket.picks.length > 0;
  const finished = versus ? versus.state.finished : game.champion !== null;
  const side = versus?.state.winner;
  const outcome = versus && side ? tVersus(versus.state.tied ? "own.tied" : "own.won", { name: versus.sides[side].name, own: versus.state.score[side], rival: versus.state.score[otherSide(side)] }) : null;
  const text = (key: "save" | "review" | "share", bracketKey: "anonSave" | "anonReview" | "anonShare") => (versus ? tVersus(key) : chain ? tChain(key) : t(bracketKey));
  const ids = preview.items.map((item) => item.id);
  return (
    <div className="flex flex-col items-start gap-2">
      {finished ? <p className="font-display text-sm text-paper">{outcome ?? t("anonChampion", { name: game.nameOf(game.champion!) })}</p> : null}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        {started ? (
          <>
            <Link href={buildIntentAuthHref("/auth/register", intent)} className={PRIMARY}>
              {text("save", "anonSave")}
            </Link>
            <Link href={buildIntentAuthHref("/auth/login", intent)} className={QUIET}>
              {t("anonLogin")}
            </Link>
            <button type="button" onClick={enter} className={QUIET}>
              {finished ? text("review", "anonReview") : t("anonContinue")}
            </button>
            {finished ? (
              <button type="button" onClick={() => setSharing(true)} className={QUIET}>
                {text("share", "anonShare")}
              </button>
            ) : null}
          </>
        ) : (
          <>
            <button type="button" onClick={enter} className={PRIMARY}>
              {t("anonPlay")}
            </button>
            <Link href={buildIntentAuthHref("/auth/login", intent)} className={QUIET}>
              {t("anonLogin")}
            </Link>
          </>
        )}
      </div>
      <p className="max-w-md font-data text-xs text-paper-muted">{started ? t("anonSaveHint") : t("anonHint")}</p>
      {finished ? (
        <LazyShareSheet
          open={sharing}
          onClose={() => setSharing(false)}
          kind="tournament"
          refId={`${preview.tournamentId}.${versus ? encodeVersus(ids, game.bracket.picks, versus.state.tieSide) : encodeBracketPicks(ids, game.bracket.picks, preview.layout)}`}
        />
      ) : null}
    </div>
  );
}
