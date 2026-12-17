import { parseTournamentFilters, type TournamentFormatKey } from "@/lib/tournaments/listing";
import type { RawSearchParams } from "@/lib/search-params";
import { resolveSession } from "@/services/auth/sessions";
import { listTournaments } from "@/services/tournaments/listing";
import { TournamentsList } from "./TournamentsList";
import { TournamentsShell } from "./TournamentsShell";

/** La vista completa de un formato: En vivo, Cuadros, Enfrentamientos o Ligas. */
export async function TournamentsView({ view, searchParams }: { view: TournamentFormatKey; searchParams: Promise<RawSearchParams> }) {
  const [query, session] = await Promise.all([searchParams, resolveSession()]);
  const { page, ...filters } = parseTournamentFilters(query);
  const listing = await listTournaments({ filters, view, page, viewerId: session?.user.id ?? null });
  return (
    <TournamentsShell view={view} signedIn={session !== null} filters={filters} counts={listing.everything > 0 ? listing.counts : null}>
      <TournamentsList view={view} filters={filters} listing={listing} />
    </TournamentsShell>
  );
}
