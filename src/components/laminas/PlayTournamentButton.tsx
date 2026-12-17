"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { playTournament } from "@/lib/api/laminas";

// "Arma la tuya" sobre un cuadro (openspec: add-tournaments-phase2, spec tournaments): crea el cuadro propio en el mismo torneo, con
// los mismos participantes y sin elecciones, y lleva al editor. Si ya lo jugaste, lleva al tuyo.
export function PlayTournamentButton({
  tournamentId,
  title,
  fromBracketId,
  label,
}: {
  tournamentId: string;
  /** El título que ve quien juega: el del cuadro o el del torneo. */
  title: string;
  fromBracketId?: string;
  /** Texto del botón; sin él, «Arma la tuya». */
  label?: string;
}) {
  const t = useTranslations("laminas.tournament");
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function play() {
    setBusy(true);
    setFailed(false);
    try {
      const { bracket } = await playTournament(tournamentId, { title, ...(fromBracketId ? { fromBracketId } : {}) });
      router.push(`/me/cards/${bracket.id}`);
    } catch {
      setFailed(true);
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col items-start gap-1">
      <button
        type="button"
        onClick={() => void play()}
        disabled={busy}
        className="min-h-11 rounded bg-amber px-4 py-2 font-display text-sm text-ink transition-colors hover:bg-amber-hover disabled:opacity-60"
      >
        {busy ? t("playing") : (label ?? t("play"))}
      </button>
      {failed ? (
        <p role="alert" className="font-data text-xs text-danger">
          {t("playFailed")}
        </p>
      ) : null}
    </div>
  );
}
