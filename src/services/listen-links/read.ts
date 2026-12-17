// Enlaces «Escuchar» vigentes (openspec: add-tournament-listen-links, ADR 0091), en lote: una consulta por torneo o por tanda de duelos.
// Aparte de la edición (`manage.ts`) porque lo importan los servicios de duelos, cuadros y torneos en vivo, de los que aquella depende.

import { and, eq, inArray, isNull, or } from "drizzle-orm";
import { db } from "@/db";
import { duel, league, leagueDivision, leagueMatch, leagueSeason, listenLink, liveMatch, liveTournament } from "@/db/schema";
import { listenUrl, type ListenProvider } from "@/lib/listen-links";

/** El enlace del creador para un participante, como lo muestra el menú «Escuchar». */
export interface ListenLinkView {
  id: string;
  provider: ListenProvider;
  url: string;
}

const COLUMNS = { id: listenLink.id, ref: listenLink.ref, provider: listenLink.provider, mediaType: listenLink.mediaType, mediaId: listenLink.mediaId };
const visible = and(isNull(listenLink.removedAt), isNull(listenLink.hiddenAt));

type LinkRow = { id: string; provider: ListenProvider; mediaType: typeof listenLink.$inferSelect.mediaType; mediaId: string };
const toView = (row: LinkRow): ListenLinkView => ({ id: row.id, provider: row.provider, url: listenUrl(row) });

/** Los enlaces de un cuadro (su torneo), una liga o un torneo en vivo, por participante. */
export async function listenLinksOf(containerId: string): Promise<Map<string, ListenLinkView>> {
  const rows = await db
    .select(COLUMNS)
    .from(listenLink)
    .where(and(eq(listenLink.containerRef, containerId), visible));
  return new Map(rows.map((row) => [row.ref!, toView(row)]));
}

/** Los enlaces de varios partidos de liga y cruces en vivo, por `duelo:participante`. Los de una liga o un torneo oculto no se muestran. */
export async function listenLinksOfDuels(duelIds: string[]): Promise<Map<string, ListenLinkView>> {
  if (duelIds.length === 0) return new Map();
  const [live, leagues] = await Promise.all([
    db
      .select({ duelId: liveMatch.duelId, ...COLUMNS })
      .from(liveMatch)
      .innerJoin(liveTournament, and(eq(liveTournament.id, liveMatch.tournamentId), eq(liveTournament.moderationStatus, "visible")))
      .innerJoin(duel, eq(duel.id, liveMatch.duelId))
      .innerJoin(listenLink, and(eq(listenLink.containerRef, liveTournament.id), or(eq(listenLink.ref, duel.aRef), eq(listenLink.ref, duel.bRef)), visible))
      .where(inArray(liveMatch.duelId, duelIds)),
    db
      .select({ duelId: leagueMatch.duelId, ...COLUMNS })
      .from(leagueMatch)
      .innerJoin(leagueDivision, eq(leagueDivision.id, leagueMatch.divisionId))
      .innerJoin(leagueSeason, eq(leagueSeason.id, leagueDivision.seasonId))
      .innerJoin(league, and(eq(league.id, leagueSeason.leagueId), eq(league.moderationStatus, "visible")))
      .innerJoin(duel, eq(duel.id, leagueMatch.duelId))
      .innerJoin(listenLink, and(eq(listenLink.containerRef, league.id), or(eq(listenLink.ref, duel.aRef), eq(listenLink.ref, duel.bRef)), visible))
      .where(inArray(leagueMatch.duelId, duelIds)),
  ]);
  return new Map([...live, ...leagues].map((row) => [`${row.duelId}:${row.ref!}`, toView(row)]));
}
