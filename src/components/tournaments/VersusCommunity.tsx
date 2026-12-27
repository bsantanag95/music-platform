"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { versusSongsFinished } from "@/components/laminas/versus-anonymous";
import { VersusRows, VersusScore, type VersusSidesView, type VersusSongView } from "@/components/laminas/VersusRows";
import { ANONYMOUS_PLAY_SAVED } from "@/lib/brackets/anonymous-play";
import { crossingWinner, versusAgreement, type VersusChoice, type VersusCommunity as Community, type VersusVotes } from "@/lib/brackets/versus";

// Lo que votó la gente en «Canción por canción» (openspec: add-versus-albums, D9): el marcador y el reparto de cada cruce. A quien no terminó su
// partida se le oculta hasta que la termine o pida verlo, para no influir en lo que elija.

export function VersusCommunity({
  tournamentId,
  sides,
  songs,
  community,
  missing,
  viewer,
}: {
  tournamentId: string;
  sides: VersusSidesView;
  songs: VersusSongView[];
  community: (Community & { crossings: VersusVotes[] }) | null;
  /** Jugadas que faltan para que haya resultado. */
  missing: number;
  /** Las elecciones de su partida terminada; `null` sin terminar; `anonymous` sin sesión: se mira en el navegador. */
  viewer: VersusChoice[] | "anonymous" | null;
}) {
  const t = useTranslations("laminas.versus");
  const [asked, setAsked] = useState(false);
  const [local, setLocal] = useState<VersusChoice[] | null>(null);
  useEffect(() => {
    if (viewer !== "anonymous") return;
    const read = () => setLocal(versusSongsFinished(tournamentId, songs.map((song) => song.id)));
    read();
    window.addEventListener(ANONYMOUS_PLAY_SAVED, read);
    return () => window.removeEventListener(ANONYMOUS_PLAY_SAVED, read);
  }, [viewer, tournamentId, songs]);

  const own = viewer === "anonymous" ? local : viewer;
  const shown = community && (own || asked) ? community : null;
  const agreement = own && shown ? versusAgreement(own, shown.crossings) : null;
  const blank = Array.from({ length: songs.length / 2 }, () => null);
  return (
    <section className="flex flex-col gap-4" aria-labelledby="comunidad">
      <h2 id="comunidad" className="font-display text-xl text-paper">
        {t("community.title")}
      </h2>
      <VersusScore sides={sides} score={shown?.score ?? null}>
        {!community ? (
          t("community.missing", { count: missing })
        ) : !shown ? (
          <span className="flex flex-col items-center gap-1">
            {t("community.hidden")}
            <button type="button" onClick={() => setAsked(true)} className="min-h-11 text-[15px] text-amber underline-offset-4 hover:underline">
              {t("community.reveal")}
            </button>
          </span>
        ) : !shown.winner ? (
          t("community.tied")
        ) : (
          <>
            {t("community.winner", { name: sides[shown.winner].name })}
            {shown.basis === "votes" ? <span className="block text-[15px] font-normal text-paper-muted">{t("community.byVotes", shown.votes)}</span> : null}
          </>
        )}
      </VersusScore>
      <p role="status" className={agreement && agreement.voted > 0 ? "font-body text-[15px] text-paper-muted" : "sr-only"}>
        {agreement && agreement.voted > 0 ? t("agreement", agreement) : ""}
      </p>
      <VersusRows sides={sides} songs={songs} choices={shown ? shown.crossings.map(crossingWinner) : blank} votes={shown?.crossings} />
      {shown ? <p className="font-data text-xs text-paper-muted">{t("community.hint", { mode: sides.mode })}</p> : null}
    </section>
  );
}
