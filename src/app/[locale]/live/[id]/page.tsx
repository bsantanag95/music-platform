import type { Metadata } from "next";
import { cache } from "react";
import { notFound } from "next/navigation";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { BracketRoundsView, stageKey } from "@/components/laminas/BracketRoundsView";
import { ListenLinksEditor } from "@/components/listen/ListenLinksEditor";
import { LiveClock } from "@/components/live/LiveClock";
import { LiveMatchCard } from "@/components/live/LiveMatchCard";
import { ShareAction } from "@/components/share/ShareAction";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { Link } from "@/i18n/navigation";
import { withClientMessages } from "@/i18n/client-messages";
import { isValidUuid } from "@/lib/validation";
import { getUserPermissions } from "@/services/auth/authorization";
import { resolveSession } from "@/services/auth/sessions";
import { getLivePage } from "@/services/live/live";
import { buildShareMetadata } from "@/services/share/metadata";

// Página de un torneo en vivo (openspec: add-tournaments-phase6, spec live-tournament-page): la ronda abierta con sus cruces para votar
// aquí mismo y su cuenta regresiva, el cuadro completo y, al terminar, el campeón. Pública; quien modera ve además la señal de voto inflado.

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

  const [t, tBracket, tCommon, tPlay, format] = await Promise.all([
    getTranslations("duels.live"),
    getTranslations("laminas.bracket"),
    getTranslations("common"),
    getTranslations("duels.play"),
    getFormatter(),
  ]);
  const when = (iso: string) => format.dateTime(new Date(iso), { dateStyle: "medium", timeStyle: "short" });
  const { current, champion } = page;
  const stageOf = (round: number) => tBracket(`stages.${stageKey(page.size / 2 ** (round - 1))}`);
  const matchOf = new Map(page.matches.map((match) => [`${match.round}:${match.slot}`, match]));
  const currentMatches = current ? page.matches.filter((match) => match.round === current.round) : [];

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-5xl flex-col gap-8 px-4 py-8 sm:py-10">
      <Breadcrumbs
        items={[{ label: tCommon("home"), href: "/" }, { label: tPlay("pageTitle"), href: "/tournaments" }, { label: tPlay("tabs.live"), href: "/live" }, { label: page.title }]}
        action={<ShareAction kind="live" refId={page.id} />}
      />
      <header className="flex flex-col gap-2">
        <p className="font-data text-xs uppercase tracking-wider text-paper-muted">
          {t(`kind.${page.entityType}`, { count: page.size })} · {t(`rounds.${page.roundLength}`)}
        </p>
        <h1 className="font-display text-3xl font-bold tracking-tight text-paper sm:text-4xl">{page.title}</h1>
        <p className="font-data text-sm text-paper-muted" data-live-status={current?.state ?? "finished"}>
          {current
            ? current.state === "open"
              ? t("openStatus", { stage: stageOf(current.round), closes: when(current.closesAt) })
              : t("upcomingStatus", { opens: when(current.opensAt) })
            : t("finishedStatus", { date: when(page.endsAt) })}
        </p>
        {current ? <LiveClock target={current.state === "open" ? current.closesAt : current.opensAt} state={current.state} /> : null}
      </header>

      {viewerId !== null && viewerId === page.ownerId ? <ListenLinksEditor container="live" id={page.id} /> : null}

      {champion ? (
        <section aria-label={tBracket("champion")} className="flex flex-col gap-1 rounded-xl border border-amber/40 bg-ink-surface p-5" data-live-champion>
          <p className="font-data text-xs uppercase tracking-wider text-paper-muted">{tBracket("champion")}</p>
          <p className="font-display text-3xl font-bold text-amber sm:text-4xl">
            <Link href={champion.href} className="hover:underline">{champion.name}</Link>
          </p>
          {champion.artistName ? <p className="font-data text-sm text-paper-muted">{champion.artistName}</p> : null}
        </section>
      ) : null}

      {current ? (
        <section aria-labelledby="live-round" className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <h2 id="live-round" className="font-display text-2xl font-bold tracking-tight text-paper">{stageOf(current.round)}</h2>
            <p className="font-body text-sm text-paper-muted">{t(current.state === "open" ? "voteHint" : "upcomingHint")}</p>
          </div>
          <ul className="grid gap-3 sm:grid-cols-2" data-live-round={current.round}>
            {currentMatches.map((match) => (
              <li key={match.duelId}>
                <LiveMatchCard match={match} authenticated={viewerId !== null} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-labelledby="live-bracket" className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h2 id="live-bracket" className="font-display text-2xl font-bold tracking-tight text-paper">{t("bracketTitle")}</h2>
          <p className="font-body text-sm text-paper-muted">{t("tieRule")}</p>
        </div>
        <BracketRoundsView
          showChampion={false}
          items={page.entries.map((entry, index) => ({ id: entry.id, seed: index + 1, title: entry.name, artistName: entry.artistName }))}
          picks={page.matches.flatMap((match) => {
            const winner = match.sides.find((side) => side.side === match.winnerSide);
            return winner ? [{ round: match.round, slot: match.slot, winner: winner.entry.id }] : [];
          })}
          matchNote={({ round, slot }) => {
            const match = matchOf.get(`${round}:${slot}`);
            if (!match || match.state === "upcoming") return null;
            if (match.state === "open") return t("votes", { count: match.totalVotes });
            const [top, bottom] = match.sides;
            const result = match.totalVotes > 0 ? t("result", { a: top.percent ?? 0, b: bottom.percent ?? 0, count: match.totalVotes }) : t("votes", { count: 0 });
            return match.decidedBy && match.decidedBy !== "votes" ? `${result} · ${t(`decidedBy.${match.decidedBy}`)}` : result;
          }}
        />
      </section>
    </main>
  );
}

export default withClientMessages("live/[id]/page", LiveTournamentPage);
