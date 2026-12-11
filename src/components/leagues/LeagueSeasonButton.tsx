"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { ApiError } from "@/lib/api/client";
import { startLeagueSeason } from "@/lib/api/leagues";

// Empezar la temporada siguiente (openspec: add-tournaments-phase5): solo quien creó la liga y con la temporada terminada. Los primeros
// de cada división suben y los últimos bajan; al volver, la página muestra la nueva temporada.
export function LeagueSeasonButton({ leagueId, next }: { leagueId: string; next: number }) {
  const t = useTranslations("duels.leagues");
  const tErrors = useTranslations("errors");
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [errorCode, setErrorCode] = useState<string | null>(null);

  async function start() {
    setBusy(true);
    setErrorCode(null);
    try {
      await startLeagueSeason(leagueId);
      router.push(`/leagues/${leagueId}`);
      router.refresh();
    } catch (error) {
      setErrorCode(error instanceof ApiError ? error.code : "INTERNAL_ERROR");
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col items-start gap-1">
      <button
        type="button"
        onClick={() => void start()}
        disabled={busy}
        className="min-h-11 rounded bg-amber px-4 py-2 font-display text-sm font-medium text-ink transition-colors hover:bg-amber-hover disabled:opacity-60"
      >
        {busy ? t("startingSeason") : t("startSeason", { number: next })}
      </button>
      <p className="font-data text-xs text-paper-muted">{t("startSeasonHint")}</p>
      {errorCode ? (
        <p role="alert" className="font-data text-xs text-danger">
          {tErrors(`${errorCode}.description`)}
        </p>
      ) : null}
    </div>
  );
}
