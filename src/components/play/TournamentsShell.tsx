import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { FilterLinks } from "@/components/ui/FilterLinks";
import { PageNav } from "@/components/ui/PageNav";
import { SectionTabs } from "@/components/ui/SectionTabs";
import { Link } from "@/i18n/navigation";
import { DUEL_ENTITY_TYPES, type DuelEntityType } from "@/lib/duels";
import { listingHref } from "@/lib/listing";
import { CreateMenu, type CreateOption } from "./CreateMenu";
import { PLAY_GRID, type PlayT } from "./PlayTiles";

// Marco de Torneos (openspec: split-play-hub-phase1, spec play-hub): título, «Crear» y las pestañas que comparten la portada y las cuatro
// vistas por tipo, y el cuerpo común de esas vistas (filtro, rejilla, páginas y estado vacío).

export type TournamentsView = "live" | "brackets" | "duels" | "leagues";

/** Cada vista vive donde viven sus fichas; los cuadros, aparte, porque `/tournaments` es la portada (design D1). */
export const TOURNAMENT_VIEW_HREF = { live: "/live", brackets: "/tournaments/brackets", duels: "/duels", leagues: "/leagues" } as const;

const VIEWS: readonly TournamentsView[] = ["live", "brackets", "duels", "leagues"];

/** Las cuatro opciones de «Crear», también para la portada cuando falta un formato. */
export function createOptions(t: PlayT, signedIn: boolean): CreateOption[] {
  const withSession = (href: string) => (signedIn ? href : "/auth/login");
  return [
    { key: "bracket", href: withSession("/me/cards?nueva=cuadro"), title: t("create.bracket.title"), text: t("create.bracket.text") },
    { key: "live", href: withSession("/live/new"), title: t("create.live.title"), text: t("create.live.text") },
    { key: "league", href: withSession("/leagues/new"), title: t("create.league.title"), text: t("create.league.text") },
    // Un duelo parte de uno de sus lados (ADR 0082): la búsqueda no pide sesión.
    { key: "duel", href: "/search", title: t("create.duel.title"), text: t("create.duel.text") },
  ];
}

export async function TournamentsShell({ view, signedIn, children }: { view: TournamentsView | null; signedIn: boolean; children: ReactNode }) {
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
              options={createOptions(t, signedIn)}
            />
          </div>
        </header>
        <SectionTabs
          label={t("tabsLabel")}
          tabs={[
            { href: "/tournaments", label: t("tabs.all"), current: view === null },
            ...VIEWS.map((key) => ({ href: TOURNAMENT_VIEW_HREF[key], label: t(`tabs.${key}`), current: view === key })),
          ]}
        />
      </div>
      {children}
    </main>
  );
}

interface TournamentsListingProps {
  view: TournamentsView;
  entityType: DuelEntityType | undefined;
  page: number;
  pages: number;
  /** Fichas de esta página, cada una en su `<li>`. */
  items: ReactNode[];
}

export async function TournamentsListing({ view, entityType, page, pages, items }: TournamentsListingProps) {
  const t = await getTranslations("duels.play");
  const base = TOURNAMENT_VIEW_HREF[view];
  return (
    <div className="flex flex-col gap-6">
      <FilterLinks
        label={t("filterLabel")}
        options={[
          { href: base, label: t("filterAll"), current: !entityType },
          ...DUEL_ENTITY_TYPES.map((type) => ({ href: listingHref(base, { type }), label: t(`duelKind.${type}`), current: entityType === type })),
        ]}
      />
      {items.length > 0 ? (
        <ul className={PLAY_GRID} data-listing={view}>
          {items}
        </ul>
      ) : (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-ink-border px-4 py-10 text-center">
          <p className="font-body text-paper-muted">{entityType ? t("emptyFiltered") : t(`views.${view}.empty`)}</p>
          {entityType ? (
            <Link href={base} className="font-display text-sm text-amber underline-offset-4 hover:underline">
              {t("clearFilter")}
            </Link>
          ) : null}
        </div>
      )}
      <PageNav
        page={page}
        pages={pages}
        hrefFor={(n) => listingHref(base, { type: entityType }, n)}
        labels={{ previous: t("previous"), next: t("next"), position: t("pageOf", { page, pages }) }}
      />
    </div>
  );
}

export interface ListingSearchParams {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}
