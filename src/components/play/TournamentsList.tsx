import { getFormatter, getTranslations } from "next-intl/server";
import { PhotoCredits } from "@/components/duels/PhotoCredits";
import { FilterLinks } from "@/components/ui/FilterLinks";
import { PageNav } from "@/components/ui/PageNav";
import { Link } from "@/i18n/navigation";
import {
  DEFAULT_TOURNAMENT_FILTERS,
  TOURNAMENT_CONTROLS_MIN,
  TOURNAMENT_STATES,
  tournamentsFiltered,
  tournamentsHref,
  type TournamentFilters as Filters,
  type TournamentFormatKey,
} from "@/lib/tournaments/listing";
import { isSceneKey, type FamilyKey } from "@/services/genres/families";
import type { TournamentListItem, TournamentListing } from "@/services/tournaments/listing";
import { TournamentFilters } from "./TournamentFilters";
import { TournamentRow, type TournamentRowTexts } from "./TournamentRow";

// La lista de torneos, igual en la portada (los cuatro formatos, `view: null`) y en las vistas de un formato (openspec:
// redesign-tournaments-home-phase2, spec play-hub).

const GROUP_HEADING = "font-display text-base font-semibold text-paper";

function Rows({ items, texts }: { items: TournamentListItem[]; texts: TournamentRowTexts }) {
  return (
    <ul className="grid gap-x-10 lg:grid-cols-2">
      {items.map((item) => (
        <li key={item.id} className="min-w-0">
          <TournamentRow item={item} texts={texts} />
        </li>
      ))}
    </ul>
  );
}

export async function TournamentsList({ view, filters, listing }: { view: TournamentFormatKey | null; filters: Filters; listing: TournamentListing }) {
  const { items, total, page, pages, genres, states } = listing;
  const filtered = tournamentsFiltered(filters);
  const { state } = filters;
  // Dónde sí hay, para no dejar sin camino a quien llega antes de que empiece el próximo.
  const elsewhere = total === 0 && state !== "all" ? TOURNAMENT_STATES.filter((other) => other !== state && states[other] > 0) : [];
  // La portada sin nada más que lo destacado no lleva lista.
  if (!view && !filtered && total === 0 && elsewhere.length === 0) return null;

  const [t, tBracket, tTitle, tGenres, format] = await Promise.all([
    getTranslations("duels.play"),
    getTranslations("laminas.bracket"),
    getTranslations("laminas.tournament"),
    getTranslations("catalog.genres"),
    getFormatter(),
  ]);
  const texts: TournamentRowTexts = { t, tBracket, tTitle, format, now: new Date() };
  const controls = listing.everything > TOURNAMENT_CONTROLS_MIN || filtered || filters.sort !== "date";
  const offered = filters.genre && !genres.includes(filters.genre) ? [filters.genre, ...genres] : genres;
  // Las escenas, en su propia fila: es el mismo filtro, así que elegir una reemplaza al género (split-genres-sound-and-scenes-phase3, D4).
  const scenes = offered.filter(isSceneKey);
  const familyLink = (key: FamilyKey) => ({
    href: tournamentsHref(view, { ...filters, genre: key }),
    label: tGenres(`families.${key}`),
    current: filters.genre === key,
  });
  const dated = items.filter((item) => item.closesAt !== null);
  const split = !view && filters.sort === "date" && state === "open" && dated.length > 0 && dated.length < items.length;

  return (
    <section
      {...(view ? { "aria-label": t(`tabs.${view}`) } : { "aria-labelledby": "play-list" })}
      data-listing={view ?? "all"}
      className="flex flex-col gap-4"
    >
      {view ? null : (
        <h2 id="play-list" className="text-balance font-display text-2xl font-bold leading-tight tracking-tight text-paper">
          {t("list.title")}
        </h2>
      )}
      {controls ? (
        <div className="flex flex-col gap-3">
          <TournamentFilters view={view} filters={filters} />
          {offered.length > 1 || filters.genre ? (
            <FilterLinks
              scrollable
              showLabel={scenes.length > 0}
              label={t("list.genreLabel")}
              options={[
                { href: tournamentsHref(view, { ...filters, genre: undefined }), label: t("list.genreAll"), current: !filters.genre },
                ...offered.filter((key) => !isSceneKey(key)).map(familyLink),
              ]}
            />
          ) : null}
          {scenes.length > 0 && (offered.length > 1 || filters.genre) ? (
            <FilterLinks scrollable showLabel label={t("list.sceneLabel")} options={scenes.map(familyLink)} />
          ) : null}
          <div className="flex items-baseline gap-4">
            <p role="status" className="font-data text-xs text-paper-muted">
              {t("list.count", { count: total })}
            </p>
            {filtered ? (
              <Link
                href={tournamentsHref(view, { ...DEFAULT_TOURNAMENT_FILTERS, sort: filters.sort })}
                scroll={false}
                className="inline-flex items-center font-data text-xs text-amber underline-offset-4 hover:underline [@media(pointer:coarse)]:min-h-11"
              >
                {t("list.clear")}
              </Link>
            ) : null}
          </div>
        </div>
      ) : null}

      {items.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-ink-border px-4 py-10 text-center">
          <p className="font-body text-paper-muted">
            {elsewhere.length > 0 && state !== "all" ? t(`list.noneIn.${state}`) : filtered || !view ? t("list.noMatch") : t(`views.${view}.empty`)}
          </p>
          {elsewhere.map((other) => (
            <Link
              key={other}
              href={tournamentsHref(view, { ...filters, state: other })}
              scroll={false}
              className="inline-flex items-center font-display text-sm text-amber underline-offset-4 hover:underline [@media(pointer:coarse)]:min-h-11"
            >
              {t(`list.seeState.${other}`, { count: states[other] })}
            </Link>
          ))}
        </div>
      ) : split ? (
        <>
          <h3 className={GROUP_HEADING}>{t("list.dated")}</h3>
          <Rows items={dated} texts={texts} />
          <h3 className={`mt-4 ${GROUP_HEADING}`}>{t("list.undated")}</h3>
          <Rows items={items.filter((item) => item.closesAt === null)} texts={texts} />
        </>
      ) : (
        <Rows items={items} texts={texts} />
      )}
      <PhotoCredits sides={items.flatMap((item) => [item.a, item.b])} collapsed />
      <PageNav
        page={page}
        pages={pages}
        hrefFor={(n) => tournamentsHref(view, filters, n)}
        labels={{ previous: t("previous"), next: t("next"), position: t("pageOf", { page, pages }) }}
      />
    </section>
  );
}
