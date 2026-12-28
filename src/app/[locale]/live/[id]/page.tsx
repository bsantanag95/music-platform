import type { Metadata } from "next";
import { cache } from "react";
import { notFound } from "next/navigation";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { HelpTip } from "@/components/games/HelpTip";
import { BoardCredits, BracketBoard } from "@/components/laminas/BracketBoard";
import { ChampionView } from "@/components/laminas/BracketChampion";
import { stageKey } from "@/components/laminas/BracketRoundsView";
import { ListenLinksButton } from "@/components/listen/ListenLinksEditor";
import { LiveClock } from "@/components/live/LiveClock";
import { LiveRound } from "@/components/live/LiveRound";
import { LiveSchedule } from "@/components/live/LiveSchedule";
import { LiveVersus } from "@/components/live/LiveVersus";
import { LiveVersusResult } from "@/components/live/LiveVersusResult";
import { ShareAction } from "@/components/share/ShareAction";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { withClientMessages } from "@/i18n/client-messages";
import { liveSchedule } from "@/lib/live/rules";
import { viewerHits } from "@/lib/live/view";
import { isValidUuid } from "@/lib/validation";
import { getUserPermissions } from "@/services/auth/authorization";
import { resolveSession } from "@/services/auth/sessions";
import { getLivePage } from "@/services/live/live";
import { buildShareMetadata } from "@/services/share/metadata";

// Página de un torneo en vivo (openspec: add-tournaments-phase6 y redesign-live-page, spec live-tournament-page): el reloj y el calendario
// de rondas, los cruces de la ronda abierta para votar aquí mismo, el cuadro completo y, al terminar, el campeón. Pública; quien modera ve además la señal de voto inflado.
// Un «Canción por canción» en vivo (add-versus-live) muestra en su lugar sus dos lados y todos sus cruces.

interface LivePageProps {
  params: Promise<{ id: string }>;
}

const loadSession = cache(() => resolveSession());

export async function generateMetadata({ params }: LivePageProps): Promise<Metadata> {
  const { id } = await params;
  if (!isValidUuid(id)) return {};
  return buildShareMetadata("live", id, await getLocale(), { withTitle: true });
}

async function LiveTournamentPage({ params }: LivePageProps) {
  const { id } = await params;
  if (!isValidUuid(id)) notFound();
  const session = await loadSession();
  const viewerId = session?.user.id ?? null;
  const moderator = viewerId ? (await getUserPermissions(viewerId)).includes("moderation.review_content") : false;
  const page = await getLivePage(id, viewerId, { moderator });
  if (!page) notFound();

  const [t, tBracket, tCommon, tPlay, tVersus, format] = await Promise.all([
    getTranslations("duels.live"),
    getTranslations("laminas.bracket"),
    getTranslations("common"),
    getTranslations("duels.play"),
    getTranslations("laminas.versus"),
    getFormatter(),
  ]);
  const when = (iso: string) => format.dateTime(new Date(iso), { dateStyle: "medium", timeStyle: "short" });
  const whenShort = (date: Date) => format.dateTime(date, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
  const { current, champion, versus } = page;
  const share = <ShareAction kind="live" refId={page.id} />;
  const breadcrumbs = (
    <Breadcrumbs
      items={[{ label: tCommon("home"), href: "/" }, { label: tPlay("pageTitle"), href: "/tournaments" }, { label: tPlay("tabs.live"), href: "/live" }, { label: page.title }]}
      action={
        <div className="flex flex-wrap justify-end gap-2">
          {viewerId !== null && viewerId === page.ownerId ? <ListenLinksButton container="live" id={page.id} /> : null}
          {share}
        </div>
      }
    />
  );
  const header = (
    <header className="grid items-end gap-x-10 gap-y-3 md:grid-cols-[minmax(0,1fr)_auto]">
      <div className="flex min-w-0 flex-col gap-2">
        <h1 className="text-balance break-words font-display text-3xl font-bold tracking-tight text-paper md:text-5xl">{page.title}</h1>
        <p className="font-body text-base text-paper-muted">
          {versus
            ? t("versus.subtitle", { summary: tVersus("summary", { mode: versus.sides.mode, count: page.size / 2 }), length: t(`roundLength.${page.roundLength}`) })
            : t("subtitle", { kind: t(`kind.${page.entityType}`, { count: page.size }), rounds: t(`rounds.${page.roundLength}`) })}
        </p>
        {current?.state === "open" ? null : (
          <p className="font-data text-sm text-paper-muted">
            {current ? t("upcomingStatus", { opens: when(current.opensAt) }) : t("finishedStatus", { date: when(page.endsAt) })}
          </p>
        )}
      </div>
      {current ? <LiveClock target={current.state === "open" ? current.closesAt : current.opensAt} state={current.state} /> : null}
    </header>
  );
  const main = "mx-auto flex min-h-screen w-full flex-col gap-6 px-4 py-8 [--site-header-h:4.25rem] sm:px-6 sm:py-10 md:gap-8 lg:[--site-header-h:4rem]";
  if (versus) {
    return (
      <main className={`${main} max-w-[62rem]`}>
        {breadcrumbs}
        {header}
        {current ? (
          <LiveVersus sides={versus.sides} matches={page.matches} state={current.state} authenticated={viewerId !== null} closes={when(current.closesAt)} share={share} />
        ) : (
          <LiveVersusResult page={page} versus={versus} />
        )}
      </main>
    );
  }
  const participantsIn = (round: number) => page.size / 2 ** (round - 1);
  const stageOf = (round: number) => tBracket(`stages.${stageKey(participantsIn(round))}`);
  const schedule = liveSchedule(new Date(page.startsAt), page.roundLength, page.size);
  const next = current ? schedule[current.round] : undefined;
  const items = page.entries.map((entry, index) => ({ id: entry.id, seed: index + 1, title: entry.name, face: entry }));
  // A quién le ganó el campeón, de la final hacia atrás, y con qué resultado.
  const rivals = [...page.matches].reverse().flatMap((match) => {
    const winner = match.sides.find((side) => side.side === match.winnerSide);
    const rival = match.sides.find((side) => side.side !== match.winnerSide);
    if (!champion || !rival || winner?.entry.id !== champion.id) return [];
    const byVotes = match.decidedBy === null || match.decidedBy === "votes";
    const note = byVotes ? t("rivalResult", { a: winner.percent ?? 0, b: rival.percent ?? 0 }) : t(`decidedBy.${match.decidedBy!}`);
    return [{ round: match.round, participants: participantsIn(match.round), name: rival.entry.name, face: rival.entry, note }];
  });
  const hits = viewerHits(page.matches);

  return (
    <main className={`${main} max-w-[78rem]`}>
      {breadcrumbs}
      {header}

      {current ? (
        <>
          <LiveSchedule
            rounds={schedule.map(({ round, closesAt }) => {
              const state = round < current.round ? "closed" : round === current.round && current.state === "open" ? "current" : "next";
              const detail = state === "closed" ? t("roundClosed") : t(state === "current" ? "roundCurrent" : "roundNext", { closes: whenShort(closesAt) });
              return { round, stage: stageOf(round), state, detail };
            })}
          />
          <LiveRound
            round={current.round}
            stage={stageOf(current.round)}
            state={current.state}
            matches={page.matches.filter((match) => match.round === current.round)}
            entityType={page.entityType}
            authenticated={viewerId !== null}
            after={next ? t("afterRound", { stage: stageOf(next.round), opens: when(next.opensAt.toISOString()) }) : t("afterFinal", { closes: when(current.closesAt) })}
            share={share}
          />
        </>
      ) : null}

      {champion ? (
        <div data-live-champion>
          <ChampionView title={page.title} entityType={page.entityType} champion={{ ...champion, face: champion }} rivals={rivals}>
            <ShareAction kind="live" refId={page.id} wrapperClassName="flex" />
            {hits.voted > 0 ? <p className="font-body text-base text-paper-muted">{t("hits", hits)}</p> : null}
          </ChampionView>
        </div>
      ) : null}

      <section aria-labelledby="live-bracket" className="flex flex-col gap-4">
        <div className="flex items-center gap-2.5">
          <h2 id="live-bracket" className="font-display text-xl font-semibold text-paper">
            {t(champion ? "boardDone" : current?.state === "upcoming" ? "boardUpcoming" : "boardPlaying")}
          </h2>
          <HelpTip field={t("tieHelp")}>{t("tieRule")}</HelpTip>
        </div>
        <BracketBoard
          layout="knockout"
          items={items}
          picks={page.matches.flatMap((match) => {
            const winner = match.sides.find((side) => side.side === match.winnerSide);
            return winner ? [{ round: match.round, slot: match.slot, winner: winner.entry.id }] : [];
          })}
          results={page.matches.map((match) => {
            const votes = match.state === "upcoming" ? null : t("votes", { count: match.totalVotes });
            // El servidor solo trae el reparto si quien mira lo puede ver.
            const visible = match.totalVotes > 0 && match.sides.every((side) => side.percent !== null);
            return {
              round: match.round,
              slot: match.slot,
              percents: visible ? Object.fromEntries(match.sides.map((side) => [side.entry.id, side.percent!])) : null,
              live: match.state === "open",
              picked: match.sides.find((side) => side.side === match.viewerSide)?.entry.id ?? null,
              note: match.decidedBy && match.decidedBy !== "votes" ? `${votes} · ${t(`decidedBy.${match.decidedBy}`)}` : votes,
            };
          })}
        />
        <BoardCredits items={items} />
      </section>
    </main>
  );
}

export default withClientMessages("live/[id]/page", LiveTournamentPage);
