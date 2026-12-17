import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { DuelBatch } from "@/components/play/DuelBatch";
import { FeaturedBracketPanel, FeaturedLivePanel } from "@/components/play/FeaturedSlot";
import { TournamentsList } from "@/components/play/TournamentsList";
import { TournamentsShell, createOptions } from "@/components/play/TournamentsShell";
import { Link } from "@/i18n/navigation";
import { withClientMessages } from "@/i18n/client-messages";
import type { RawSearchParams } from "@/lib/search-params";
import { parseTournamentFilters } from "@/lib/tournaments/listing";
import { resolveSession } from "@/services/auth/sessions";
import { getPlayHub } from "@/services/play/play";
import { listTournaments } from "@/services/tournaments/listing";

// Portada de Torneos (openspec: split-play-hub-phase1 y redesign-tournaments-home-phase1, spec play-hub; antes «Jugar», en `/play`): arriba,
// una tanda de duelos para votar y un cuadro —o un torneo en vivo, mientras se vota—; debajo, la lista con
// los cuatro formatos, su búsqueda y sus filtros (phase2), y los formatos que todavía no tienen nada. Pública; crear pide sesión.

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("duels.play");
  return { title: t("pageTitle"), description: t("pageDescription") };
}

async function TournamentsPage({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const [query, session] = await Promise.all([searchParams, resolveSession()]);
  const { page, ...filters } = parseTournamentFilters(query);
  const viewerId = session?.user.id ?? null;
  const signedIn = viewerId !== null;
  const [t, { live, bracket, batch }] = await Promise.all([getTranslations("duels.play"), getPlayHub(viewerId)]);
  const exclude = [...batch.map((duel) => duel.id), live?.id, bracket?.id].filter((id): id is string => Boolean(id));
  const listing = await listTournaments({ filters, view: null, page, viewerId, exclude });
  const { current } = listing;
  // Con todo votado o descartado, la tanda muestra su final; sin ningún duelo, no está.
  const anyDuel = batch.length > 0 || current.duels > 0;
  const slot = live?.current ? (
    <FeaturedLivePanel live={{ ...live, current: live.current }} />
  ) : bracket ? (
    <FeaturedBracketPanel bracket={bracket} signedIn={signedIn} />
  ) : null;
  const empty = listing.everything === 0;
  const missing = empty ? "empty" : current.live ? (current.leagues ? null : "leagues") : current.leagues ? "live" : "both";

  return (
    <TournamentsShell view={null} signedIn={signedIn} filters={filters} counts={empty ? null : listing.counts}>
      {anyDuel || slot ? (
        <div
          role="group"
          aria-label={t("featuredLabel")}
          data-play-featured
          className={`grid gap-10 ${anyDuel && slot ? "lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:items-start" : ""}`}
        >
          {anyDuel ? <DuelBatch duels={batch} authenticated={signedIn} hasMore={current.duels > batch.length} /> : null}
          {slot}
        </div>
      ) : null}

      <TournamentsList view={null} filters={filters} listing={listing} />

      {missing ? (
        <section aria-labelledby="play-formats" data-play-formats className="flex flex-col gap-4">
          <h2 id="play-formats" className="text-balance font-display text-2xl font-bold leading-tight tracking-tight text-paper">
            {t(`formats.${missing}`)}
          </h2>
          {empty ? <p className="font-body text-paper-muted">{t("empty")}</p> : null}
          <ul className="grid gap-x-8 sm:grid-cols-2 lg:grid-cols-4">
            {createOptions(t, signedIn).map((option) => (
              <li key={option.key} className="border-t border-ink-border py-3">
                <Link href={option.href} className="group flex flex-col gap-1">
                  <span className="font-display text-base font-semibold text-paper transition-colors group-hover:text-amber">
                    {option.title}
                    <span aria-hidden="true" className="text-amber"> +</span>
                  </span>
                  <span className="font-body text-sm text-paper-muted">{option.text}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </TournamentsShell>
  );
}

export default withClientMessages("tournaments/page", TournamentsPage);
