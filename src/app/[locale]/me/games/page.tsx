import type { Metadata } from "next";
import { getFormatter, getTranslations } from "next-intl/server";
import { stageKey } from "@/components/laminas/BracketRoundsView";
import { CreateMenu, type CreateOption } from "@/components/play/CreateMenu";
import { createGroups } from "@/components/play/TournamentsShell";
import { MyGameCard } from "@/components/play/MyGameCard";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { PageNav } from "@/components/ui/PageNav";
import { SectionTabs } from "@/components/ui/SectionTabs";
import { Link } from "@/i18n/navigation";
import { LISTING_PAGE_SIZE, listingHref, parseListingChoice, parseListingPage, resolveListingPage } from "@/lib/listing";
import { requirePageUser } from "@/services/auth/page-auth";
import { countMyGames, GAME_TABS, getPendingGame, listMyGames, type GameTab, type PendingGame } from "@/services/play/my-games";

// Mis juegos (openspec: split-play-hub-phase2, spec my-games): todo lo que la persona armó o creó, lo más reciente primero.

const BASE = "/me/games";

/** Qué opción de «Crear» sirve a cada pestaña vacía. */
const CREATE_FOR: Record<GameTab, string> = { brackets: "bracket", rankings: "tier", leagues: "league", live: "live", duels: "duel" };

const CARD_LINK =
  "flex h-full flex-col gap-1 rounded-xl border border-ink-border bg-ink-surface p-4 transition-colors hover:border-amber focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("duels.games");
  return { title: t("title"), description: t("description") };
}

export default async function MyGamesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requirePageUser();
  const query = await searchParams;
  const tab = parseListingChoice(query.tab, GAME_TABS);
  const counts = await countMyGames(user.id);
  const total = GAME_TABS.reduce((sum, key) => sum + counts[key], 0);
  const { page, pages, offset } = resolveListingPage(parseListingPage(query.page), tab ? counts[tab] : total);
  const [t, tPlay, tLamina, tCommon, format, games, pending] = await Promise.all([
    getTranslations("duels.games"),
    getTranslations("duels.play"),
    getTranslations("laminas"),
    getTranslations("common"),
    getFormatter(),
    total > 0 ? listMyGames(user.id, { tab, limit: LISTING_PAGE_SIZE, offset }) : [],
    !tab && page === 1 && total > 0 ? getPendingGame(user.id) : null,
  ]);

  const options: CreateOption[] = [
    { key: "bracket", href: "/brackets/new", group: "solo", title: tPlay("create.bracket.title"), text: tPlay("create.bracket.text"), short: tPlay("create.bracket.short") },
    { key: "winnerStays", href: "/winner-stays/new", group: "solo", title: tPlay("create.winnerStays.title"), text: tPlay("create.winnerStays.text"), short: tPlay("create.winnerStays.short") },
    { key: "versus", href: "/versus/new", group: "solo", title: tPlay("create.versus.title"), text: tPlay("create.versus.text"), short: tPlay("create.versus.short") },
    { key: "tier", href: "/tier-lists/new", group: "solo", title: t("create.tier.title"), text: t("create.tier.text"), short: t("create.tier.short") },
    { key: "top", href: "/tops/new", group: "solo", title: t("create.top.title"), text: t("create.top.text"), short: t("create.top.short") },
    { key: "live", href: "/live/new", group: "community", title: tPlay("create.live.title"), text: tPlay("create.live.text"), short: tPlay("create.live.short") },
    { key: "league", href: "/leagues/new", group: "community", title: tPlay("create.league.title"), text: tPlay("create.league.text"), short: tPlay("create.league.short") },
    // Un duelo parte de uno de sus lados (ADR 0082).
    { key: "duel", href: "/duels/new", group: "community", title: tPlay("create.duel.title"), text: tPlay("create.duel.text"), short: tPlay("create.duel.short") },
  ];
  const missing = (game: PendingGame) =>
    game.kind === "tier" ? t("pending.tier", { count: game.tray, title: game.title }) : t(typeof game.next?.stage === "object" ? "pending.winnerStays" : "pending.bracket", { count: game.remaining, title: game.title });
  const where = (game: PendingGame) => {
    if (game.kind === "tier" || !game.next) return null;
    const { stage, a, b } = game.next;
    if (typeof stage === "object") return t("pending.duel", { current: stage.duel, total: stage.total, a, b });
    return t("pending.next", { stage: tLamina(`bracket.stages.${stage === "groups" ? stage : stageKey(stage)}`), a, b });
  };
  const pendingWhere = pending ? where(pending) : null;

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-6xl flex-col gap-8 px-4 py-8 sm:py-10">
      <div className="flex flex-col gap-5">
        <Breadcrumbs items={[{ label: tCommon("home"), href: "/" }, { label: t("title") }]} />
        <header className="flex flex-col items-start gap-4 sm:flex-row sm:justify-between sm:gap-8">
          <div className="flex flex-col gap-2">
            <h1 className="font-display text-3xl font-bold tracking-tight text-paper sm:text-4xl">{t("title")}</h1>
            <p className="max-w-[60ch] font-body text-base text-paper-muted">{t("description")}</p>
          </div>
          {total > 0 ? <CreateMenu label={tPlay("createLabel")} groups={createGroups(tPlay)} options={options} /> : null}
        </header>
        {total > 0 ? (
          <SectionTabs
            label={t("tabsLabel")}
            tabs={[
              { href: BASE, label: t("tabs.all"), current: !tab },
              ...GAME_TABS.map((key) => ({ href: listingHref(BASE, { tab: key }), label: t(`tabs.${key}`), current: tab === key })),
            ]}
          />
        ) : null}
      </div>

      {pending ? (
        <section
          aria-labelledby="games-pending"
          className="flex flex-col items-start gap-4 rounded-xl border border-amber/50 bg-ink-surface p-5 sm:flex-row sm:items-center sm:justify-between sm:gap-8"
        >
          <div className="flex min-w-0 flex-col gap-1">
            <h2 id="games-pending" className="break-words font-display text-xl font-bold leading-tight text-paper">
              {missing(pending)}
            </h2>
            {pendingWhere ? <p className="break-words font-body text-base text-paper-muted">{pendingWhere}</p> : null}
          </div>
          <Link
            href={`/me/cards/${pending.id}`}
            className="inline-flex min-h-10 shrink-0 items-center rounded bg-amber px-5 font-display text-sm font-medium text-ink transition-colors hover:bg-amber-hover [@media(pointer:coarse)]:min-h-11"
          >
            {t("pending.action")}
          </Link>
        </section>
      ) : null}

      {total === 0 ? (
        <section className="flex flex-col gap-4">
          <p className="max-w-[60ch] font-body text-base text-paper-muted">{t("empty")}</p>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {options.map((option) => (
              <li key={option.key}>
                <Link href={option.href} className={CARD_LINK}>
                  <span className="font-display text-base font-semibold text-paper">{option.title}</span>
                  <span className="font-body text-sm text-paper-muted">{option.text}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : tab && games.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-ink-border px-4 py-10 text-center">
          <p className="font-body text-paper-muted">{t(`emptyTab.${tab}`)}</p>
          <Link
            href={options.find((option) => option.key === CREATE_FOR[tab])!.href}
            className="inline-flex min-h-10 items-center font-display text-sm text-amber underline-offset-4 hover:underline"
          >
            {t(`createFor.${tab}`)}
          </Link>
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" data-listing="games">
            {games.map((game) => (
              <li key={game.id} className="min-w-0">
                <MyGameCard game={game} username={user.username} texts={{ t, tLamina, format }} />
              </li>
            ))}
          </ul>
          <PageNav
            page={page}
            pages={pages}
            hrefFor={(n) => listingHref(BASE, { tab }, n)}
            labels={{ previous: tPlay("previous"), next: tPlay("next"), position: tPlay("pageOf", { page, pages }) }}
          />
        </div>
      )}

      <p className="font-body text-sm text-paper-muted">
        {t.rich("progressNote", {
          link: (chunks) => (
            <Link href="/me/progress" className="text-amber underline underline-offset-4">
              {chunks}
            </Link>
          ),
        })}
      </p>
    </main>
  );
}
