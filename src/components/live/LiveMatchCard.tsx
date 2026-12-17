"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { VoteInvite } from "@/components/duels/DuelCard";
import { ListenMenu } from "@/components/listen/ListenMenu";
import { Link, useRouter } from "@/i18n/navigation";
import { ApiError } from "@/lib/api/client";
import { voteDuel } from "@/lib/api/duels";
import type { Duel } from "@/lib/api/schemas/duels";
import type { DuelSide } from "@/lib/duels";
import type { LiveMatchView } from "@/services/live/live";

// Cruce de la ronda de un torneo en vivo (openspec: add-tournaments-phase6): se vota aquí mismo con un toque y el reparto aparece al
// votar. Los comentarios y retirar el voto quedan en la página del duelo. Sin sesión, tocar un lado invita a entrar con la intención de
// votarlo, como en cualquier duelo.

export function LiveMatchCard({ match, authenticated }: { match: LiveMatchView; authenticated: boolean }) {
  const t = useTranslations("duels.live");
  const tDuel = useTranslations("duels");
  const tErrors = useTranslations("errors");
  const router = useRouter();
  // El voto recién emitido, hasta que el refresco de la página trae el cruce al día.
  const [latest, setLatest] = useState<Duel | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [invite, setInvite] = useState<DuelSide | null>(null);
  const [pending, setPending] = useState(false);
  const pendingVote = useRef(false);
  const [announcement, setAnnouncement] = useState("");

  useEffect(() => setLatest(null), [match]);

  const open = match.state === "open" && latest?.window?.state !== "closed";
  const viewerSide = latest ? latest.viewerSide : match.viewerSide;
  const totalVotes = latest ? latest.totalVotes : match.totalVotes;
  const percentOf = (side: DuelSide, initial: number | null) => (latest ? (latest.results?.[side].percent ?? null) : initial);
  const nameOf = (side: DuelSide) => match.sides.find((item) => item.side === side)!.entry.name;

  async function vote(side: DuelSide) {
    if (!open || pendingVote.current || viewerSide === side) return;
    if (!authenticated) {
      setInvite(side);
      return;
    }
    pendingVote.current = true;
    setPending(true);
    setErrorCode(null);
    try {
      const { duel } = await voteDuel(match.duelId, side);
      setLatest(duel);
      if (duel.results) setAnnouncement(tDuel("announceVote", { name: nameOf(side), percent: duel.results[side].percent }));
      // Para que volver desde la página del duelo no muestre la versión de antes del voto.
      router.refresh();
    } catch (error) {
      const code = error instanceof ApiError ? error.code : "INTERNAL_ERROR";
      setErrorCode(code);
      // La ronda cerró mientras miraba: el refresco trae la siguiente.
      if (code === "DUEL_CLOSED") router.refresh();
    } finally {
      pendingVote.current = false;
      setPending(false);
    }
  }

  return (
    <article className="flex h-full flex-col gap-3 rounded-xl border border-ink-border bg-ink-surface p-4" data-live-match data-voted={viewerSide ?? undefined} aria-busy={pending}>
      <div role="group" aria-label={tDuel("groupLabel", { a: match.sides[0].entry.name, b: match.sides[1].entry.name })} className="flex flex-col gap-2">
        {match.sides.map(({ side, seed, entry, percent: initial, suspicious, listen }) => {
          const percent = percentOf(side, initial);
          const chosen = viewerSide === side;
          return (
            <div key={side} className="flex items-center gap-2">
              <button
                type="button"
                aria-pressed={chosen}
                aria-label={percent === null ? tDuel("sideLabel", { name: entry.name }) : tDuel("sideLabelResult", { name: entry.name, percent })}
                disabled={!open}
                onClick={() => void vote(side)}
                className={`relative flex min-h-14 min-w-0 flex-1 items-center gap-3 overflow-hidden rounded-lg border px-3 py-2 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber disabled:cursor-default ${chosen ? "border-amber" : "border-ink-border enabled:hover:border-amber"}`}
              >
                {percent !== null ? (
                  <span aria-hidden="true" className="absolute inset-y-0 left-0 bg-ink-border transition-[width] duration-500 motion-reduce:transition-none" style={{ width: `${percent}%` }} />
                ) : null}
                <span aria-hidden="true" className="relative size-3 shrink-0 rounded-full" style={{ backgroundColor: entry.color }} />
                <span className="relative min-w-0 flex-1">
                  <span className="block truncate font-display text-base font-semibold text-paper">
                    {entry.name}
                    {chosen ? <span aria-hidden="true" className="text-amber"> ✓</span> : null}
                  </span>
                  <span className="block truncate font-data text-xs text-paper-muted">
                    {t("seed", { seed })}
                    {entry.artistName ? ` · ${entry.artistName}` : null}
                  </span>
                  {suspicious ? <span className="block font-data text-xs text-danger" data-live-suspicious>{t("suspicious")}</span> : null}
                </span>
                {percent !== null ? <span className="relative shrink-0 font-display text-xl font-bold tabular-nums text-paper">{percent}%</span> : null}
              </button>
              <ListenMenu name={entry.name} artistName={entry.artistName} link={listen} authenticated={authenticated} variant="icon" align="right" className="relative shrink-0" />
            </div>
          );
        })}
      </div>
      <p aria-live="polite" className="sr-only">{announcement}</p>
      <div className="mt-auto flex items-center justify-between gap-2 font-data text-xs text-paper-muted">
        <span>{tDuel("totalVotes", { count: totalVotes })}</span>
        <Link href={`/duels/${match.duelId}`} className="underline-offset-4 hover:text-paper hover:underline [@media(pointer:coarse)]:py-3">
          {t("discuss")}
        </Link>
      </div>
      {errorCode ? <p role="alert" className="font-data text-xs text-danger">{tErrors(`${errorCode}.description`)}</p> : null}
      {invite && !authenticated ? <VoteInvite duelId={match.duelId} side={invite} name={nameOf(invite)} /> : null}
    </article>
  );
}
