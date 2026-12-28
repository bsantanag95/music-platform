import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { participantKind } from "@/lib/musicians";
import type { DuelListItem } from "@/services/duels/duels";
import { stageKey } from "@/components/laminas/BracketRoundsView";
import type { LiveListItem } from "@/services/live/live";
import type { FollowedBracket, PlayTournament } from "@/services/play/play";

// Fichas de Torneos (openspec: add-tournaments-phase3, specs play-hub y home-play): un duelo, un torneo, una liga, un torneo en vivo o un
// cuadro de alguien que sigues. Solo texto y el color de cada lado del duelo: ninguna carátula, así un estante de 12 no pide 24 imágenes.

/** Textos de `duels.play`, ya cargados por quien monta las fichas (las fichas no son asíncronas). */
export type PlayT = Awaited<ReturnType<typeof getTranslations<"duels.play">>>;

const TILE = "flex h-full flex-col gap-2 rounded-xl border border-ink-border bg-ink-surface p-4 transition-colors hover:border-amber focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber";

/** Título visible de un torneo: el del cuadro original o uno por tipo y tamaño. */
export async function tournamentDisplayTitle(entry: Pick<PlayTournament, "title" | "entityType" | "instrument" | "size">): Promise<string> {
  if (entry.title) return entry.title;
  // Otro nombre que `t`: el test de claves asocia cada `t(…)` al `getTranslations` anterior más cercano.
  const tl = await getTranslations("laminas.tournament");
  return tl(`generatedTitle.${participantKind(entry.entityType, entry.instrument)}`, { count: entry.size });
}

export function PlayDuelTile({ duel, t }: { duel: DuelListItem; t: PlayT }) {
  return (
    <Link href={`/duels/${duel.id}`} className={TILE} data-play-duel>
      <span className="font-data text-[0.7rem] uppercase tracking-wider text-paper-muted">{t(`duelKind.${duel.entityType}`)}</span>
      <span className="flex flex-col gap-1.5">
        {[duel.a, duel.b].map((side, index) => (
          <span key={side.id} className="flex items-center gap-2">
            <span aria-hidden="true" className="size-3 shrink-0 rounded-full" style={{ backgroundColor: side.color }} />
            <span className="min-w-0 truncate font-display text-base font-semibold text-paper">{side.name}</span>
            {index === 0 ? <span className="sr-only"> vs </span> : null}
          </span>
        ))}
      </span>
      <span className="mt-auto flex items-center justify-between gap-2 font-data text-xs text-paper-muted">
        <span>{t("votes", { count: duel.totalVotes })}</span>
        <span className={duel.viewerSide ? "" : "text-amber"}>{duel.viewerSide ? t("voted") : t("vote")}</span>
      </span>
    </Link>
  );
}

/** Torneo en vivo: la ronda que se vota y cuándo cierra, cuándo empieza o cuándo terminó. `stage` es el nombre de la ronda por sus participantes. */
export function PlayLiveTile({ live, t, stage, when }: { live: LiveListItem; t: PlayT; stage: (key: ReturnType<typeof stageKey>) => string; when: (iso: string) => string }) {
  return (
    <Link href={`/live/${live.id}`} className={TILE} data-play-live>
      <span className="font-data text-[0.7rem] uppercase tracking-wider text-paper-muted">
        {live.format === "versus"
          ? `${t(`list.format.${live.entityType === "release-group" ? "versusAlbums" : "versus"}`)} · ${t("crossings", { count: live.size / 2 })}`
          : t(`tournamentKind.${live.entityType}`, { count: live.size })}
      </span>
      <span className="font-display text-lg font-semibold leading-snug text-paper">{live.title}</span>
      <span className="mt-auto flex flex-col gap-0.5 font-data text-xs text-paper-muted">
        {live.state !== "open" ? (
          <span>{live.state === "finished" ? t("liveEnded", { date: when(live.closesAt) }) : t("liveStarts", { date: when(live.startsAt) })}</span>
        ) : (
          <>
            <span className="text-amber">{live.participants === null ? t("liveNow") : stage(stageKey(live.participants))}</span>
            <span>{t("liveCloses", { date: when(live.closesAt) })}</span>
          </>
        )}
        <span>{t("votes", { count: live.votes })}</span>
      </span>
    </Link>
  );
}

/** El torneo oficial destacado de Inicio (openspec: add-official-tournament-highlight, spec home-play): el único con acción propia, porque es lo que se quiere jugar. */
export function OfficialTournamentTile({ tournament, title, t }: { tournament: PlayTournament; title: string; t: PlayT }) {
  return (
    <Link href={`/tournaments/${tournament.id}`} className={`${TILE} sm:flex-row sm:items-center sm:justify-between sm:gap-6`} data-play-official>
      <span className="flex min-w-0 flex-col gap-1">
        <span className="font-data text-[0.7rem] uppercase tracking-wider text-amber">
          {t("list.official")} · {t(`tournamentKind.${tournament.entityType}`, { count: tournament.size })}
        </span>
        <span className="font-display text-xl font-semibold leading-snug text-paper">{title}</span>
        <span className="font-data text-xs text-paper-muted">
          {tournament.champion ? t("bracket.champion", { name: tournament.champion.name }) : t("plays", { count: tournament.plays })}
        </span>
      </span>
      <span className="inline-flex min-h-11 shrink-0 items-center rounded bg-amber px-4 py-2 font-display text-sm font-medium text-ink">{t("bracket.play")}</span>
    </Link>
  );
}

export function FollowedBracketTile({ bracket, t }: { bracket: FollowedBracket; t: PlayT }) {
  return (
    <Link href={`/users/${encodeURIComponent(bracket.username)}/cards/${bracket.id}`} className={TILE} data-play-bracket>
      <span className="truncate font-data text-[0.7rem] uppercase tracking-wider text-paper-muted">@{bracket.username}</span>
      <span className="font-display text-lg font-semibold leading-snug text-paper">{bracket.title}</span>
      <span className="mt-auto truncate font-data text-xs text-paper-muted">
        {bracket.champion ? t("champion", { name: bracket.champion.name }) : t("inPlay")}
      </span>
    </Link>
  );
}
