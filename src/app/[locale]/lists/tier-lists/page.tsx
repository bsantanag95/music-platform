import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ArtistTierListCard } from "@/components/laminas/ArtistTierListCard";
import { FeaturedTierList } from "@/components/laminas/FeaturedTierList";
import { ListsSectionTabs, RANKINGS_HREF } from "@/components/laminas/ListsSectionTabs";
import { TopRankingCard } from "@/components/laminas/TopRankingCard";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { FilterLinks } from "@/components/ui/FilterLinks";
import { PageNav } from "@/components/ui/PageNav";
import { Link } from "@/i18n/navigation";
import { listingHref, parseListingChoice, parseListingPage, resolveListingPage } from "@/lib/listing";
import { resolveSession } from "@/services/auth/sessions";
import {
  RANKING_ENTITY_TYPES,
  RANKING_FORMATS,
  countCommunityRankings,
  getFeaturedTierList,
  listCommunityRankings,
} from "@/services/laminas/community";

// «Tier lists y Tops» de Listas (openspec: split-play-hub-phase1, spec community-tier-lists): una tier list destacada, el acceso para armar
// la propia y todo lo que publica la comunidad, con filtros en la dirección (`?format`, `?type`, `?from=following`) y páginas de 24.

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("laminas.community");
  return { title: t("pageTitle"), description: t("pageDescription") };
}

interface TierListsPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function CommunityTierListsPage({ searchParams }: TierListsPageProps) {
  const query = await searchParams;
  const session = await resolveSession();
  const readerId = session?.user.id ?? null;
  const format = parseListingChoice(query.format, RANKING_FORMATS);
  const entityType = parseListingChoice(query.type, RANKING_ENTITY_TYPES);
  const following = readerId !== null && query.from === "following";
  const filtered = Boolean(format || entityType || following);

  // Sin filtros, la destacada queda fuera del listado en todas las páginas: así ninguna ficha se repite ni se salta al avanzar.
  const featured = filtered ? null : await getFeaturedTierList(readerId);
  const filters = { format, entityType, following, excludeId: featured?.id };
  const total = await countCommunityRankings(readerId, filters);
  const { page, pages, offset } = resolveListingPage(parseListingPage(query.page), total);
  const [rankings, t, tCommon] = await Promise.all([
    total > 0 ? listCommunityRankings(readerId, filters, { offset }) : [],
    getTranslations("laminas.community"),
    getTranslations("common"),
  ]);

  const params = { format, type: entityType, from: following ? "following" : undefined };
  const build = (form: "tier" | "top") => (readerId ? `/me/cards?nueva=${form}` : "/auth/login");
  const action = "inline-flex min-h-10 items-center justify-center rounded px-4 py-2 font-display text-sm transition-colors [@media(pointer:coarse)]:min-h-11";
  const showFeatured = featured !== null && page === 1;

  return (
    // Mismo contenedor y escala que `/lists`: al cambiar de pestaña, el título y las pestañas no se mueven.
    <main className="mx-auto flex min-h-screen w-full max-w-[88rem] flex-col items-start gap-10 px-4 pb-16 pt-10 sm:px-8 xl:px-12">
      <div className="flex w-full flex-col gap-3">
        <Breadcrumbs items={[{ label: tCommon("home"), href: "/" }, { label: tCommon("lists"), href: "/lists" }, { label: t("pageTitle") }]} />
        <h1 className="font-display text-[clamp(2.5rem,5vw,4rem)] font-bold leading-[0.95] tracking-[-0.035em] text-paper">{t("pageTitle")}</h1>
        <p className="max-w-[54ch] font-body text-lg text-paper-muted">{t("pageDescription")}</p>
      </div>
      <ListsSectionTabs current="rankings" />

      {!filtered && page === 1 ? (
        <div className={`grid w-full gap-6 ${showFeatured ? "lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]" : ""}`}>
          {showFeatured ? <FeaturedTierList tierList={featured} /> : null}
          <section aria-labelledby="rankings-cta" className="flex flex-col justify-center gap-4 rounded-xl bg-ink-surface p-5 sm:p-7" data-rankings-cta>
            <h2 id="rankings-cta" className="text-balance font-display text-2xl font-bold tracking-tight text-paper">
              {t("ctaTitle")}
            </h2>
            <p className="max-w-[52ch] font-body text-base text-paper-muted">{t("ctaText")}</p>
            <div className="flex flex-wrap gap-2">
              <Link href={build("tier")} className={`${action} bg-amber font-medium text-ink hover:bg-amber-hover`}>
                {t("buildTier")}
              </Link>
              <Link href={build("top")} className={`${action} border border-ink-border text-paper hover:border-amber`}>
                {t("buildTop")}
              </Link>
            </div>
          </section>
        </div>
      ) : null}

      <section aria-labelledby="rankings-list" className="flex w-full flex-col gap-5">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
          <h2 id="rankings-list" className="font-display text-2xl font-bold tracking-tight text-paper">
            {t("listHeading")}
          </h2>
          {filtered ? <p className="font-data text-xs text-paper-muted">{t("count", { count: total })}</p> : null}
        </div>
        <div className="flex flex-wrap gap-x-8 gap-y-3">
          <FilterLinks
            label={t("formatLabel")}
            options={[undefined, ...RANKING_FORMATS].map((value) => ({
              href: listingHref(RANKINGS_HREF, { ...params, format: value }),
              label: t(`formats.${value ?? "all"}`),
              current: format === value,
            }))}
          />
          <FilterLinks
            label={t("typeLabel")}
            options={[undefined, ...RANKING_ENTITY_TYPES].map((value) => ({
              href: listingHref(RANKINGS_HREF, { ...params, type: value }),
              label: t(`types.${value ?? "all"}`),
              current: entityType === value,
            }))}
          />
          {readerId ? (
            // Un interruptor: tocarlo otra vez lo quita.
            <FilterLinks
              label={t("fromLabel")}
              options={[{ href: listingHref(RANKINGS_HREF, { ...params, from: following ? undefined : "following" }), label: t("followingOnly"), current: following }]}
            />
          ) : null}
        </div>
        {rankings.length > 0 ? (
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" data-listing="rankings">
            {rankings.map((ranking) => (
              <li key={ranking.id} className="min-w-0">
                {ranking.kind === "tier" ? <ArtistTierListCard tierList={ranking} /> : <TopRankingCard top={ranking} />}
              </li>
            ))}
          </ul>
        ) : filtered ? (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-ink-border px-4 py-10 text-center">
            <p className="font-body text-paper-muted">{t("emptyFiltered")}</p>
            <Link href={RANKINGS_HREF} className="font-display text-sm text-amber underline-offset-4 hover:underline">
              {t("clearFilters")}
            </Link>
          </div>
        ) : featured ? null : (
          <p className="rounded-xl border border-dashed border-ink-border px-4 py-10 text-center font-body text-paper-muted">{t("empty")}</p>
        )}
        <PageNav
          page={page}
          pages={pages}
          hrefFor={(n) => listingHref(RANKINGS_HREF, params, n)}
          labels={{ previous: t("previous"), next: t("next"), position: t("pageOf", { page, pages }) }}
        />
      </section>
    </main>
  );
}
