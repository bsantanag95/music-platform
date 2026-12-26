import { parseTournamentFilters, tournamentsFiltered, type TournamentFormatKey } from "@/lib/tournaments/listing";
import { enumParam, type RawSearchParams } from "@/lib/search-params";
import { resolveSession } from "@/services/auth/sessions";
import { CROWNED_BLOCK_SIZE, CROWNED_TYPES, loadMostCrowned } from "@/services/tournaments/crowned";
import { listTournaments } from "@/services/tournaments/listing";
import { CROWNED_PARAM, MostCrownedSection } from "./MostCrowned";
import { TournamentsList } from "./TournamentsList";
import { TournamentsShell } from "./TournamentsShell";

/** La vista completa de un formato: En vivo, Cuadros, El que gana sigue, Enfrentamientos o Ligas. */
export async function TournamentsView({ view, searchParams }: { view: TournamentFormatKey; searchParams: Promise<RawSearchParams> }) {
  const [query, session] = await Promise.all([searchParams, resolveSession()]);
  const { page, ...filters } = parseTournamentFilters(query);
  // «Los más coronados» (add-most-crowned-ranking): arriba de Cuadros, sin búsqueda ni filtros y en la primera página.
  const showCrowned = view === "brackets" && page === 1 && !tournamentsFiltered(filters);
  const [listing, crowned] = await Promise.all([
    listTournaments({ filters, view, page, viewerId: session?.user.id ?? null }),
    showCrowned ? loadMostCrowned(enumParam(query[CROWNED_PARAM], CROWNED_TYPES), CROWNED_BLOCK_SIZE) : Promise.resolve(null),
  ]);
  return (
    <TournamentsShell view={view} signedIn={session !== null} filters={filters} counts={listing.everything > 0 ? listing.counts : null}>
      {crowned ? <MostCrownedSection data={crowned} /> : null}
      <TournamentsList view={view} filters={filters} listing={listing} />
    </TournamentsShell>
  );
}
