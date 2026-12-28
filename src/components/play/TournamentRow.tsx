import type { getFormatter, getTranslations } from "next-intl/server";
import { stageKey } from "@/components/laminas/BracketRoundsView";
import { Link } from "@/i18n/navigation";
import { participantKind } from "@/lib/musicians";
import type { TournamentFormatKey } from "@/lib/tournaments/listing";
import type { TournamentListItem } from "@/services/tournaments/listing";
import { SideThumb } from "./SideThumb";

// Una fila de la lista de torneos (openspec: redesign-tournaments-home-phase2): dos participantes, título, formato, fecha y participación.
// Toda la fila es el enlace. Las traducciones llegan cargadas: son 24 filas.

const HREF: Record<TournamentFormatKey, string> = { live: "/live", brackets: "/tournaments", winnerStays: "/tournaments", versus: "/tournaments", duels: "/duels", leagues: "/leagues" };

export interface TournamentRowTexts {
  t: Awaited<ReturnType<typeof getTranslations<"duels.play">>>;
  tBracket: Awaited<ReturnType<typeof getTranslations<"laminas.bracket">>>;
  /** Título de un cuadro cuyo original no se ve. */
  tTitle: Awaited<ReturnType<typeof getTranslations<"laminas.tournament">>>;
  format: Awaited<ReturnType<typeof getFormatter>>;
  now: Date;
}

export function TournamentRow({ item, texts: { t, tBracket, tTitle, format, now } }: { item: TournamentListItem; texts: TournamentRowTexts }) {
  const versus = item.crossings !== null;
  const live = item.format === "live";
  const title =
    item.title ??
    (item.format === "duels" || versus ? t("versus", { a: item.a.name, b: item.b.name }) : tTitle(`generatedTitle.${participantKind(item.entityType, item.instrument)}`, { count: item.size }));
  const when = (iso: string) => format.relativeTime(new Date(iso), now);
  const open = item.state === "open";
  const played = item.format === "brackets" || item.format === "winnerStays" || item.format === "versus";
  const versusName = item.entityType === "release-group" ? "versusAlbums" : "versus";
  const details = [
    // Un «Canción por canción» en vivo dice las dos cosas: que es en vivo y qué es.
    versus && live ? t(`list.format.${versusName}`) : null,
    item.crossings !== null ? t("crossings", { count: item.crossings }) : item.format === "duels" ? t(`duelKind.${item.entityType}`) : t(`tournamentKind.${participantKind(item.entityType, item.instrument)}`, { count: item.size }),
    item.round === null ? null : live ? tBracket(`stages.${stageKey(item.size / 2 ** (item.round - 1))}`) : t("list.matchday", { number: item.round }),
    // En un «Canción por canción» a solas no se adelanta: la página tampoco lo dice antes de jugar. En vivo, el ganador llega solo tras el cierre.
    item.winner && (!versus || live) ? t(versus ? "liveWinner" : "champion", { name: item.winner.name }) : null,
    item.state === "upcoming" && item.startsAt ? t("list.starts", { when: when(item.startsAt) }) : null,
    open && item.closesAt ? t("list.closes", { when: when(item.closesAt) }) : null,
    item.state === "finished" && item.closesAt ? t("list.ended", { when: when(item.closesAt) }) : null,
    item.total === 0 ? null : t(played ? "plays" : "votes", { count: item.total }),
  ].filter(Boolean);
  const action = !open ? "see" : item.voted ? "voted" : played ? "play" : "vote";
  return (
    <Link
      href={`${HREF[item.format]}/${item.id}`}
      data-tournament-row={item.format}
      className="group flex items-center gap-3 border-t border-ink-border py-3 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-amber sm:gap-4"
    >
      <span className="flex shrink-0 gap-0.5 overflow-hidden rounded">
        {[item.a, item.b].map((side) => (
          <SideThumb key={side.id} side={side} entityType={item.sideType} className="size-11 sm:size-[3.25rem]" />
        ))}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="font-display text-[0.95rem] font-semibold leading-snug text-paper transition-colors [overflow-wrap:anywhere] group-hover:text-amber">{title}</span>
        <span className="font-data text-xs leading-relaxed text-paper-muted">
          {item.official ? <span className="text-amber">{t("list.official")} · </span> : null}
          <span className={live && open ? "text-amber" : ""}>{t(`list.format.${item.format === "versus" ? versusName : item.format}`)}</span>
          {details.map((detail) => (
            <span key={detail}> · {detail}</span>
          ))}
        </span>
      </span>
      <span
        className={`shrink-0 rounded border px-3 py-1.5 font-display text-xs font-medium transition-colors ${
          action === "voted" ? "border-transparent text-paper-muted" : "border-ink-border text-paper group-hover:border-amber"
        }`}
      >
        {t(action === "voted" || action === "vote" ? action : `list.${action}`)}
      </span>
    </Link>
  );
}
