import type { Metadata } from "next";
import { cache } from "react";
import { notFound } from "next/navigation";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { DuelCard } from "@/components/duels/DuelCard";
import { DuelComments } from "@/components/duels/DuelComments";
import { stageKey } from "@/components/laminas/BracketRoundsView";
import { ShareAction } from "@/components/share/ShareAction";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { Link } from "@/i18n/navigation";
import { withClientMessages } from "@/i18n/client-messages";
import { isValidUuid } from "@/lib/validation";
import { getUserPermissions } from "@/services/auth/authorization";
import { loadCommentViewer } from "@/services/auth/session-avatar";
import { resolveSession } from "@/services/auth/sessions";
import { getDuel } from "@/services/duels/duels";
import { getDuelLeagueContext } from "@/services/leagues/leagues";
import { getDuelLiveContext } from "@/services/live/live";
import { buildShareMetadata } from "@/services/share/metadata";
import { listComments, resolveDuelCommentTarget } from "@/services/social";

// Página de un duelo (openspec: add-tournaments-phase1, spec duel-page; dirección D de mockups/torneos-2026-12): el duelo vertical
// a la izquierda y la conversación a la derecha en escritorio; una sola columna en el teléfono. Pública: sin sesión se ve el total
// y se invita a entrar al tocar un lado.

interface DuelPageProps {
  params: Promise<{ id: string }>;
}

const loadSession = cache(() => resolveSession());

export async function generateMetadata({ params }: DuelPageProps): Promise<Metadata> {
  const { id } = await params;
  if (!isValidUuid(id)) return {};
  return buildShareMetadata("duel", id, await getLocale(), { withTitle: true });
}

async function DuelPage({ params }: DuelPageProps) {
  const { id } = await params;
  if (!isValidUuid(id)) notFound();
  const session = await loadSession();
  const userId = session?.user.id ?? null;
  const duel = await getDuel(id, userId);
  if (!duel) notFound();

  const [t, tCommon, tLeague, tLive, tBracket, format, league, live, comments, viewer, canModerate] = await Promise.all([
    getTranslations("duels"),
    getTranslations("common"),
    getTranslations("duels.leagues"),
    getTranslations("duels.live"),
    getTranslations("laminas.bracket"),
    getFormatter(),
    // Partido de liga (add-tournaments-phase5): la miga de su liga y su resultado.
    duel.kind === "league" ? getDuelLeagueContext(duel.id) : Promise.resolve(null),
    // Cruce de un torneo en vivo (add-tournaments-phase6): su miga, su ronda y quién avanza.
    duel.kind === "live" ? getDuelLiveContext(duel.id) : Promise.resolve(null),
    resolveDuelCommentTarget(duel.id).then((target) => listComments(target, 1, 20, userId)),
    loadCommentViewer(session?.user),
    userId ? getUserPermissions(userId).then((permissions) => permissions.includes("moderation.suspend_social")) : Promise.resolve(false),
  ]);
  const title = t("title", { a: duel.a.name, b: duel.b.name });
  const when = (iso: string) => format.dateTime(new Date(iso), { dateStyle: "medium", timeStyle: "short" });
  const crumbs = league
    ? [
        { label: tCommon("home"), href: "/" },
        { label: t("play.pageTitle"), href: "/tournaments" },
        league.title ? { label: league.title, href: `/leagues/${league.leagueId}` } : { label: tLeague("hiddenLeague") },
        { label: title },
      ]
    : live
      ? [
          { label: tCommon("home"), href: "/" },
        { label: t("play.pageTitle"), href: "/tournaments" },
          live.title ? { label: live.title, href: `/live/${live.tournamentId}` } : { label: tLive("hidden") },
          { label: title },
        ]
      : [
          { label: tCommon("home"), href: "/" },
          { label: t("play.pageTitle"), href: "/tournaments" },
          { label: t("play.tabs.duels"), href: "/duels" },
          { label: title },
        ];
  const windowLine =
    duel.window === null
      ? null
      : duel.window.state === "open"
        ? tLeague("windowOpen", { closes: when(duel.window.closesAt) })
        : duel.window.state === "upcoming"
          ? tLeague("windowUpcoming", { opens: when(duel.window.opensAt) })
          : live?.versus && live.decidedBy
            ? live.winnerSide
              ? tLive("versus.crossingWon", { name: duel[live.winnerSide].name })
              : tLive("versus.crossingTied")
          : live?.winnerSide && live.decidedBy
            ? tLive("advances", { name: duel[live.winnerSide].name, reason: tLive(`decidedBy.${live.decidedBy}`) })
          : league?.points
            ? tLeague("windowClosedPoints", { a: duel.a.name, pa: league.points.a, b: duel.b.name, pb: league.points.b })
            : tLeague("windowClosed");

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-6xl flex-col gap-6 px-4 py-8 sm:py-10">
      <Breadcrumbs items={crumbs} action={<ShareAction kind="duel" refId={duel.id} />} />
      <header className="flex flex-col gap-1">
        <p className="font-data text-xs uppercase tracking-wider text-paper-muted">
          {league
            ? tLeague("matchKicker", { season: league.season, division: tLeague(`division.${league.level as 1 | 2 | 3 | 4}`), matchday: league.matchday })
            : live
              ? live.versus
                ? tLive("versus.kicker", { name: t(`play.list.format.${live.versus.entityType === "release-group" ? "versusAlbums" : "versus"}`), number: live.versus.crossing, total: live.versus.crossings })
                : tLive("matchKicker", { stage: tBracket(`stages.${stageKey(live.participants ?? 2)}`) })
              : t(`kicker.${duel.entityType}`)}
        </p>
        <h1 className="font-display text-3xl font-bold tracking-tight text-paper sm:text-4xl">
          <Link href={duel.a.href} className="hover:text-amber">{duel.a.name}</Link>
          {" "}
          <span className="text-paper-muted">vs</span>{" "}
          <Link href={duel.b.href} className="hover:text-amber">{duel.b.name}</Link>
        </h1>
        {windowLine ? <p className="font-data text-sm text-paper-muted" data-duel-window={duel.window?.state}>{windowLine}</p> : null}
      </header>
      <div className="grid items-start gap-8 lg:grid-cols-[400px_minmax(0,1fr)]">
        <section aria-label={t("voteSection")} className="w-full max-w-[400px] justify-self-center lg:justify-self-start">
          <DuelCard initial={duel} authenticated={Boolean(userId)} />
        </section>
        <div className="min-w-0">
          <DuelComments
            sides={{ a: duel.a.name, b: duel.b.name }}
            targetId={duel.id}
            initial={comments}
            authenticated={Boolean(userId)}
            userId={userId ?? undefined}
            canModerate={canModerate}
            targetName={title}
            viewer={viewer}
            headingClassName="font-display text-2xl font-bold tracking-tight text-paper"
          />
        </div>
      </div>
    </main>
  );
}

export default withClientMessages("duels/[id]/page", DuelPage);
