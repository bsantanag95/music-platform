import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { DuelListItem } from "@/services/duels/duels";
import { stageKey } from "@/components/laminas/BracketRoundsView";
import type { LeagueListItem } from "@/services/leagues/leagues";
import type { LiveListItem } from "@/services/live/live";
import type { FollowedBracket, PlayLamina, PlayTournament } from "@/services/play/play";

// Fichas de Jugar (openspec: add-tournaments-phase3, specs play-hub y home-play): un duelo, un torneo, una Lámina o un cuadro de
// alguien que sigues. Solo texto y el color de cada lado del duelo: ninguna carátula, así un estante de 12 no pide 24 imágenes.

/** Textos de `duels.play`, ya cargados por quien monta las fichas (las fichas no son asíncronas). */
export type PlayT = Awaited<ReturnType<typeof getTranslations<"duels.play">>>;

const TILE = "flex h-full flex-col gap-2 rounded-xl border border-ink-border bg-ink-surface p-4 transition-colors hover:border-amber focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber";

/** Título visible de un torneo: el del cuadro original o uno por tipo y tamaño. */
export async function tournamentDisplayTitle(entry: Pick<PlayTournament, "title" | "entityType" | "size">): Promise<string> {
  if (entry.title) return entry.title;
  // Otro nombre que `t`: el test de claves asocia cada `t(…)` al `getTranslations` anterior más cercano.
  const tl = await getTranslations("laminas.tournament");
  return tl(`generatedTitle.${entry.entityType}`, { count: entry.size });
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

/** `title` ya resuelto con `tournamentDisplayTitle`. */
export function PlayTournamentTile({ tournament, title, t }: { tournament: PlayTournament; title: string; t: PlayT }) {
  return (
    <Link href={`/tournaments/${tournament.id}`} className={TILE} data-play-tournament>
      <span className="font-data text-[0.7rem] uppercase tracking-wider text-paper-muted">
        {t(`tournamentKind.${tournament.entityType}`, { count: tournament.size })}
      </span>
      <span className="font-display text-lg font-semibold leading-snug text-paper">{title}</span>
      <span className="mt-auto flex flex-col gap-0.5 font-data text-xs text-paper-muted">
        {tournament.champion ? <span className="truncate text-paper">{t("champion", { name: tournament.champion.name })}</span> : null}
        <span>{t("plays", { count: tournament.plays })}</span>
      </span>
    </Link>
  );
}

export function PlayLeagueTile({ league, t }: { league: LeagueListItem; t: PlayT }) {
  return (
    <Link href={`/leagues/${league.id}`} className={TILE} data-play-league>
      <span className="font-data text-[0.7rem] uppercase tracking-wider text-paper-muted">
        {t(`leagueKind.${league.entityType}`)} · {t("leagueSeason", { number: league.season })}
      </span>
      <span className="font-display text-lg font-semibold leading-snug text-paper">{league.title}</span>
      <span className="mt-auto flex flex-col gap-0.5 font-data text-xs text-paper-muted">
        <span>{t("leagueSize", { divisions: league.divisions, participants: league.participants })}</span>
        <span>{t("votesWeek", { count: league.recentVotes })}</span>
      </span>
    </Link>
  );
}

/** Torneo en vivo: la ronda que se vota y cuándo cierra, o cuándo empieza. `stage` es el nombre de la ronda por sus participantes. */
export function PlayLiveTile({ live, t, stage, when }: { live: LiveListItem; t: PlayT; stage: (key: ReturnType<typeof stageKey>) => string; when: (iso: string) => string }) {
  return (
    <Link href={`/live/${live.id}`} className={TILE} data-play-live>
      <span className="font-data text-[0.7rem] uppercase tracking-wider text-paper-muted">{t(`tournamentKind.${live.entityType}`, { count: live.size })}</span>
      <span className="font-display text-lg font-semibold leading-snug text-paper">{live.title}</span>
      <span className="mt-auto flex flex-col gap-0.5 font-data text-xs text-paper-muted">
        {live.participants === null ? (
          <span>{t("liveStarts", { date: when(live.startsAt) })}</span>
        ) : (
          <>
            <span className="text-amber">{stage(stageKey(live.participants))}</span>
            <span>{t("liveCloses", { date: when(live.closesAt) })}</span>
          </>
        )}
        <span>{t("votes", { count: live.votes })}</span>
      </span>
    </Link>
  );
}

export function PlayLaminaTile({ lamina, t }: { lamina: PlayLamina; t: PlayT }) {
  return (
    <Link href={`/users/${encodeURIComponent(lamina.username)}/cards/${lamina.id}`} className={TILE} data-play-lamina>
      <span className="font-data text-[0.7rem] uppercase tracking-wider text-paper-muted">{t(`laminaKind.${lamina.kind}`)}</span>
      <span className="font-display text-lg font-semibold leading-snug text-paper">{lamina.title}</span>
      <span className="mt-auto truncate font-data text-xs text-paper-muted">{lamina.displayName ? `${lamina.displayName} · @${lamina.username}` : `@${lamina.username}`}</span>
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

/** Rejilla de un estante: dos columnas en el teléfono, hasta cuatro en escritorio. */
export const PLAY_GRID = "grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4";
