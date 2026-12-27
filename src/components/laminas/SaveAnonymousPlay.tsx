"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { playTournament } from "@/lib/api/laminas";
import { browserStorage, clearAnonymousPlay, readAnonymousPlay, readAnonymousTie, type AnonymousPick } from "@/lib/brackets/anonymous-play";

// Guardar lo jugado sin sesión, ya con ella (openspec: add-anonymous-tournament-play, design D3). Con `autoSave` (se volvió del registro con
// la intención `torneo`) guarda sin otro toque; si no, lo ofrece. Lo guarda la página, nunca el flujo de autenticación. Sin nada guardado en
// el navegador muestra lo de siempre (`fallback`). Si la cuenta ya tenía cuadro en el torneo, se queda el suyo y la copia se borra.

type State =
  | { step: "reading" }
  | { step: "none" }
  | { step: "ready"; picks: AnonymousPick[] }
  | { step: "saving" }
  | { step: "failed"; picks: AnonymousPick[] }
  | { step: "kept"; bracketId: string }
  | { step: "dropped"; bracketId: string };

const PRIMARY = "inline-flex min-h-11 items-center rounded bg-amber px-4 py-2 font-display text-sm text-ink transition-colors hover:bg-amber-hover disabled:opacity-60";
const LINK = "font-display text-sm text-amber underline-offset-4 hover:underline";

export function SaveAnonymousPlay({
  tournamentId,
  title,
  participants,
  ownBracketId,
  autoSave,
  ownLabel,
  fallback,
}: {
  tournamentId: string;
  title: string;
  participants: string[];
  /** El cuadro que la cuenta ya tiene en este torneo, si lo jugó. */
  ownBracketId: string | null;
  autoSave: boolean;
  /** Cómo se llama el cuadro propio; sin él, «Tu cuadro en este torneo». */
  ownLabel?: string;
  fallback: ReactNode;
}) {
  const t = useTranslations("laminas.tournament");
  const router = useRouter();
  const [state, setState] = useState<State>({ step: "reading" });
  const started = useRef(false);

  async function save(picks: AnonymousPick[]) {
    setState({ step: "saving" });
    try {
      const storage = browserStorage();
      const tieSide = storage && readAnonymousTie(storage, tournamentId);
      const result = await playTournament(tournamentId, { title, picks, ...(tieSide ? { tieSide } : {}) });
      if (storage) clearAnonymousPlay(storage, tournamentId);
      if (result.existing) setState({ step: "kept", bracketId: result.bracket.id });
      else if (result.picksDropped) setState({ step: "dropped", bracketId: result.bracket.id });
      else router.replace(`/me/cards/${result.bracket.id}`);
    } catch {
      setState({ step: "failed", picks });
    }
  }

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const storage = browserStorage();
    const picks = storage ? readAnonymousPlay(storage, tournamentId, participants) : [];
    if (picks.length === 0) return setState({ step: "none" });
    if (ownBracketId) {
      // Ya jugó con su cuenta: lo de este navegador no pisa lo suyo.
      if (storage) clearAnonymousPlay(storage, tournamentId);
      return setState({ step: "kept", bracketId: ownBracketId });
    }
    if (autoSave) void save(picks);
    else setState({ step: "ready", picks });
    // Una sola vez al montar: guardar dos veces crearía el cuadro y luego devolvería «ya existía».
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (state.step === "none") return <>{fallback}</>;
  if (state.step === "reading") return ownBracketId ? <>{fallback}</> : null;
  if (state.step === "kept" || state.step === "dropped") {
    return (
      <div role="status" className="flex flex-col items-start gap-1">
        <p className="max-w-md font-body text-sm text-paper">{t(state.step === "kept" ? "saveKept" : "saveDropped")}</p>
        <Link href={`/me/cards/${state.bracketId}`} className={LINK}>
          {ownLabel ?? t("yourBracket")}
        </Link>
      </div>
    );
  }
  return (
    <div className="flex flex-col items-start gap-1">
      <button
        type="button"
        disabled={state.step === "saving"}
        onClick={() => (state.step === "ready" || state.step === "failed" ? void save(state.picks) : undefined)}
        className={PRIMARY}
      >
        {state.step === "saving" ? t("saving") : t("saveLocal")}
      </button>
      {state.step === "failed" ? (
        <p role="alert" className="font-data text-xs text-danger">
          {t("saveFailed")}
        </p>
      ) : null}
    </div>
  );
}
