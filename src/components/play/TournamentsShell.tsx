import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { SectionTabs } from "@/components/ui/SectionTabs";
import { Link } from "@/i18n/navigation";
import { DEFAULT_TOURNAMENT_FILTERS, TOURNAMENT_FORMATS, tournamentsHref, type TournamentFilters, type TournamentFormatKey } from "@/lib/tournaments/listing";
import type { TournamentCounts } from "@/services/tournaments/listing";
import { CreateMenu, type CreateGroups, type CreateOption } from "./CreateMenu";
import type { PlayT } from "./PlayTiles";

// Marco de Torneos (openspec: split-play-hub-phase1, spec play-hub): título, «Crear» y las pestañas que comparten la portada y las
// vistas por tipo. Cada pestaña dice cuántos torneos hay con los filtros puestos y los conserva (redesign-tournaments-home-phase2).

/** Las seis opciones de «Crear», también para la portada cuando falta un formato (que muestra `text`; el menú, `short`). */
export function createOptions(t: PlayT, signedIn: boolean): CreateOption[] {
  const withSession = (href: string) => (signedIn ? href : "/auth/login");
  return [
    { key: "bracket", href: withSession("/brackets/new"), group: "solo", title: t("create.bracket.title"), text: t("create.bracket.text"), short: t("create.bracket.short") },
    { key: "winnerStays", href: withSession("/winner-stays/new"), group: "solo", title: t("create.winnerStays.title"), text: t("create.winnerStays.text"), short: t("create.winnerStays.short") },
    { key: "versus", href: withSession("/versus/new"), group: "solo", title: t("create.versus.title"), text: t("create.versus.text"), short: t("create.versus.short") },
    { key: "live", href: withSession("/live/new"), group: "community", title: t("create.live.title"), text: t("create.live.text"), short: t("create.live.short") },
    { key: "league", href: withSession("/leagues/new"), group: "community", title: t("create.league.title"), text: t("create.league.text"), short: t("create.league.short") },
    // Un duelo parte de uno de sus lados (ADR 0082): `/duels/new` pide el primero.
    { key: "duel", href: withSession("/duels/new"), group: "community", title: t("create.duel.title"), text: t("create.duel.text"), short: t("create.duel.short") },
  ];
}

/** Títulos de los dos grupos del menú «Crear». */
export function createGroups(t: PlayT): CreateGroups {
  return { solo: t("createGroups.solo"), community: t("createGroups.community") };
}

interface TournamentsShellProps {
  /** `null` en la portada. */
  view: TournamentFormatKey | null;
  signedIn: boolean;
  filters?: TournamentFilters;
  /** `null` sin ningún torneo. */
  counts: TournamentCounts | null;
  children: ReactNode;
}

export async function TournamentsShell({ view, signedIn, filters = DEFAULT_TOURNAMENT_FILTERS, counts, children }: TournamentsShellProps) {
  const [t, tCommon] = await Promise.all([getTranslations("duels.play"), getTranslations("common")]);
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-6xl flex-col gap-10 px-4 py-8 sm:py-10">
      <div className="flex flex-col gap-5">
        <Breadcrumbs
          items={
            view
              ? [{ label: tCommon("home"), href: "/" }, { label: t("pageTitle"), href: "/tournaments" }, { label: t(`tabs.${view}`) }]
              : [{ label: tCommon("home"), href: "/" }, { label: t("pageTitle") }]
          }
        />
        <header className="flex flex-col items-start gap-4 sm:flex-row sm:justify-between sm:gap-8">
          <div className="flex flex-col gap-2">
            <h1 className="font-display text-3xl font-bold tracking-tight text-paper sm:text-4xl">{view ? t(`tabs.${view}`) : t("pageTitle")}</h1>
            <p className="max-w-[60ch] font-body text-base text-paper-muted">{view ? t(`views.${view}.description`) : t("pageDescription")}</p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-x-5 gap-y-2">
            {signedIn ? (
              <Link
                href="/me/games"
                className="inline-flex items-center font-display text-sm text-paper-muted underline-offset-4 transition-colors hover:text-paper hover:underline [@media(pointer:coarse)]:min-h-11"
              >
                {t("myGames")}
              </Link>
            ) : null}
            <CreateMenu
              label={t("createLabel")}
              groups={createGroups(t)}
              options={createOptions(t, signedIn)}
            />
          </div>
        </header>
        <SectionTabs
          label={t("tabsLabel")}
          tabs={[
            {
              href: tournamentsHref(null, filters),
              label: t("tabs.all"),
              count: counts ? TOURNAMENT_FORMATS.reduce((sum, key) => sum + counts[key], 0) : undefined,
              current: view === null,
            },
            ...TOURNAMENT_FORMATS.map((key) => ({ href: tournamentsHref(key, filters), label: t(`tabs.${key}`), count: counts?.[key], current: view === key })),
          ]}
        />
      </div>
      {children}
    </main>
  );
}
