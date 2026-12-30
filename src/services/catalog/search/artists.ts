// Búsqueda del tipo Artistas (openspec: redesign-scoped-search).
//
// Presupuesto: UNA solicitud a MusicBrainz, o ninguna si responde el índice local (`remote-source.ts`). No resuelve álbumes ni canciones:
// buscar "Sabrina Carpenter" ya no dispara la pata de grabaciones ni la de
// release-groups. Los candidatos de MusicBrainz aún no vistos se persisten
// como stub (una operación) para que todo resultado enlace por id local.

import { ApiError } from "@/lib/api/errors";
import { resolveArtistPortraitCovers } from "../artist-portrait-covers";
import type { ArtistRow } from "@/db/schema";
import type { MBArtistSearchItem } from "../../musicbrainz/types";
import { upsertArtistStubsFromSearch } from "../ingest-artist";
import { activityScores, primaryDiscCounts } from "./activity";
import {
  activeSpans,
  catalogArtistPage,
  hasCatalogFields,
  memberOf,
  resolveCatalogFields,
  withoutUnresolved,
  type ArtistCatalogFilters,
  type ResolvedCatalogFields,
} from "./catalog-fields";
import { matchLocalArtists } from "./local-match";
import type { ArtistQueryFilters } from "./mb-query";
import { isExactMatch, matchTier } from "./normalize";
import { localOnlyIndex, sortByRank, type RankKey } from "./rank";
import { remoteArtists, type RemotePage } from "./remote-source";
import type { ArtistSearchResponse, ArtistSearchResult, CatalogArtistType, SearchSource } from "./types";

const LOCAL_LIMIT = 10;

export interface ArtistSearchOptions {
  /**
   * Persona/Grupo y criterios de la búsqueda avanzada: nombre exacto, países, ciudad o región,
   * inicio de actividad y estado (openspec: add-advanced-search-phase1, redesign-advanced-search).
   */
  filters?: ArtistQueryFilters;
  /** Página siguiente de MusicBrainz; lo local solo acompaña a la primera. */
  offset?: number;
  /** Abandono de quien busca: descarta la request en cola y evita escribir stubs. */
  signal?: AbortSignal;
  /**
   * Solo coincidencias locales, sin MusicBrainz ni stubs: lo que la página muestra mientras llega
   * MusicBrainz (openspec: speed-up-search).
   */
  localOnly?: boolean;
  /** Fuente pedida o con la que empezó la lista (openspec: add-mb-search-index-phase2). */
  source?: SearchSource;
  /**
   * Campos del catálogo (openspec: add-catalog-search-fields): con alguno válido, la búsqueda entera sale de la base
   * propia, paginada, sin MusicBrainz (`catalogOnly`).
   */
  catalog?: ArtistCatalogFilters;
}

function isArtistType(value: string): value is CatalogArtistType {
  return value === "person" || value === "group" || value === "various" || value === "unknown";
}

interface Entry {
  row: ArtistRow;
  disambiguation: string | null;
  country: string | null;
  /** El resultado de MusicBrainz, si vino en la página: años y lugar de un stub aún sin ficha. */
  remote?: MBArtistSearchItem;
  rank: RankKey;
}

/** Año de una fecha parcial de MusicBrainz ("1973", "1973-01", "1973-01-30"). */
function yearOf(date: string | null | undefined): number | null {
  const year = date ? Number(date.slice(0, 4)) : NaN;
  return Number.isInteger(year) ? year : null;
}

interface Extras {
  /** Carátula de respaldo de los que no tienen foto (openspec: add-artist-portrait-fallback), por id. */
  covers: Map<string, string>;
  discCounts: Map<string, number>;
  members: Map<string, { id: string; name: string; more: number }>;
  spans?: Map<string, { from: number; to: number | null }>;
}

/** Carátula de respaldo de los artistas de la página que no tienen foto (o la tienen retirada), en lote. */
async function portraitCoversOf(rows: ArtistRow[]): Promise<Map<string, string>> {
  const covers = await resolveArtistPortraitCovers(rows.filter((row) => row.photoBlockedAt || !row.photoUrl).map((row) => row.id));
  return new Map([...covers].map(([id, cover]) => [id, cover.thumbUrl]));
}

function toResult(entry: Entry, query: string, { covers, discCounts, members, spans }: Extras): ArtistSearchResult {
  const span = spans?.get(entry.row.id);
  // La ficha local manda; un stub sin ficha toma lo que trae la búsqueda (openspec: refine-advanced-search-phase3).
  const life = entry.remote?.["life-span"];
  // Un dato corregido manda aunque esté vacío: la búsqueda no lo rellena con lo que dice la fuente (ADR 0071).
  const corrected = (field: string) => entry.row.correctedFields.includes(field);
  const lifeBegin = corrected("life_begin") ? entry.row.lifeBegin : (entry.row.lifeBegin ?? life?.begin);
  const lifeEnd = corrected("life_end") ? entry.row.lifeEnd : (entry.row.lifeEnd ?? life?.end);
  const ended = corrected("life_end") ? entry.row.lifeEnded : (entry.row.lifeEnded ?? life?.ended ?? null);
  return {
    kind: "artist",
    id: entry.row.id,
    mbid: entry.row.mbid,
    name: entry.row.name,
    disambiguation: entry.disambiguation,
    artistType: isArtistType(entry.row.type) ? entry.row.type : "unknown",
    country: corrected("country") ? entry.row.country : entry.country,
    cached: entry.row.discographySyncedAt !== null,
    exact: isExactMatch(entry.row.name, query),
    photoUrl: entry.row.photoBlockedAt ? null : (entry.row.photoUrl ?? null),
    coverUrl: covers.get(entry.row.id) ?? null,
    beginYear: yearOf(lifeBegin),
    endYear: ended ? yearOf(lifeEnd) : null,
    discCount: entry.row.discographySyncedAt ? (discCounts.get(entry.row.id) ?? 0) : null,
    beginArea: corrected("begin_area")
      ? entry.row.beginAreaName
      : (entry.row.beginAreaName ?? entry.remote?.["begin-area"]?.name ?? null),
    ...(spans ? { activeFrom: span?.from ?? null, activeTo: span ? span.to : null } : {}),
    memberOf: members.get(entry.row.id) ?? null,
  };
}

/**
 * Coincidencias locales + una página de MusicBrainz, deduplicadas por mbid y
 * ordenadas: exacta → palabra completa → prefijo → resto; dentro de cada
 * nivel, actividad → cacheado → resto de locales → solo MusicBrainz (score).
 *
 * Lanza `ApiError(INTERNAL_ERROR, 502)` si MusicBrainz falla y no hay nada
 * local; si hay, degrada con `remoteFailed: true` (visible en la página).
 */
export async function searchArtists(
  query: string,
  { filters = {}, offset = 0, signal, localOnly = false, catalog, source }: ArtistSearchOptions = {},
): Promise<ArtistSearchResponse> {
  const q = query.trim();
  // Otras personas (integrantes, producción, sesión) solo lo distingue la base propia (openspec: split-person-search-types).
  const otherPersons = filters.artistType === "other";
  if (otherPersons || (catalog && hasCatalogFields(catalog))) {
    const resolved = await resolveCatalogFields(catalog ?? {});
    const fields = withoutUnresolved(catalog ?? {}, resolved);
    if (otherPersons || hasCatalogFields(fields)) return catalogArtists(q, filters, fields, resolved, offset);
  }
  // Cada fuente filtra con el mismo criterio: lo local por SQL, lo remoto en la propia consulta.
  // Un artista local sin el dato queda fuera de lo local, pero vuelve con los datos de MusicBrainz
  // si su página remota lo trae (se fusiona por mbid más abajo). Sin nombre, la consulta es solo de
  // criterios (openspec: redesign-advanced-search).
  const localRows = offset === 0 ? await matchLocalArtists(q, { limit: LOCAL_LIMIT, ...filters }) : [];

  const page: RemotePage<MBArtistSearchItem> = localOnly
    ? { items: [], total: null, failed: false }
    : await remoteArtists(q, filters, { offset, signal, source });
  const { items: remote, total, failed: remoteFailed, ranks } = page;
  // Abandonada: ni stubs ni respuesta.
  signal?.throwIfAborted();
  if (remoteFailed && localRows.length === 0 && remote.length === 0) {
    throw new ApiError("INTERNAL_ERROR", 502, "MusicBrainz no respondió y no hay coincidencias locales");
  }

  const knownMbids = new Set(localRows.map((row) => row.mbid).filter((mbid) => mbid !== null));
  const stubbed = localOnly
    ? []
    : await upsertArtistStubsFromSearch(
        remote
          .filter((item) => !knownMbids.has(item.id))
          .map((item) => ({
            mbid: item.id,
            name: item.name,
            mbType: item.type,
            disambiguation: item.disambiguation ?? null,
          })),
      );
  const stubByMbid = new Map(stubbed.map((row) => [row.mbid, row]));
  const remoteByMbid = new Map(remote.map((item) => [item.id, item]));
  const remoteIndex = new Map(remote.map((item, index) => [item.id, index]));

  const entries: Entry[] = localRows.map((row, index) => {
    const remoteItem = row.mbid ? remoteByMbid.get(row.mbid) : undefined;
    return {
      row,
      disambiguation: row.disambiguation ?? remoteItem?.disambiguation ?? null,
      country: row.country ?? remoteItem?.country ?? null,
      remote: remoteItem,
      rank: {
        level: 0,
        activity: 0,
        group: row.discographySyncedAt ? 0 : 1,
        index: (row.mbid ? remoteIndex.get(row.mbid) : undefined) ?? localOnlyIndex(index),
      },
    };
  });
  remote.forEach((item, index) => {
    if (knownMbids.has(item.id)) return;
    const row = stubByMbid.get(item.id);
    if (!row) return;
    entries.push({
      row,
      disambiguation: item.disambiguation ?? row.disambiguation ?? null,
      country: item.country ?? row.country ?? null,
      remote: item,
      rank: { level: 0, activity: 0, group: 1, index },
    });
  });

  // Un stub ya existente puede tener otro tipo que el filtro pedido. La frase de MusicBrainz trae
  // también nombres más largos ("Kiss" → "Kiss Kiss"): con nombre exacto se reaplica la igualdad.
  const { artistType } = filters;
  const rowType = artistType === undefined ? undefined : artistType === "group" ? "group" : "person";
  const matching = entries.filter(
    (entry) => (!rowType || entry.row.type === rowType) && (!filters.exact || isExactMatch(entry.row.name, q)),
  );
  // Discos principales de los artistas explorados de esta página, en una consulta (openspec: refine-search-results-phase3).
  const discCounts = await primaryDiscCounts(
    matching.filter((entry) => entry.row.discographySyncedAt !== null).map((entry) => entry.row.id),
  );
  // Solista quita solo lo que el catálogo sabe: discografía explorada y ningún disco propio. Una persona sin explorar
  // se conserva, porque puede ser un solista cargado como integrante (openspec: split-person-search-types).
  const filtered =
    artistType === "solo"
      ? matching.filter((entry) => entry.row.discographySyncedAt === null || (discCounts.get(entry.row.id) ?? 0) > 0)
      : matching;
  const activity = await activityScores(
    "artist",
    filtered.map((entry) => entry.row.id),
  );
  for (const entry of filtered) {
    // El índice sabe por qué alias entró cada uno y su notoriedad: recalcular solo con el nombre perdería a R.E.M. buscando «rem».
    const rank = entry.row.mbid ? ranks?.get(entry.row.mbid) : undefined;
    entry.rank.level = Math.min(matchTier(entry.row.name, q), rank?.level ?? Infinity);
    entry.rank.popularity = rank?.signal ?? 0;
    entry.rank.activity = activity.get(entry.row.id) ?? 0;
  }

  const fetched = offset + remote.length;
  // "Integrante de" de las personas de la página, en una consulta (openspec: add-catalog-search-fields).
  const rows = filtered.map((entry) => entry.row);
  const [members, covers] = await Promise.all([memberOf(rows), portraitCoversOf(rows)]);
  return {
    type: "artist",
    results: sortByRank(filtered).map((entry) => toResult(entry, q, { covers, discCounts, members })),
    remoteFailed,
    total,
    nextOffset: total !== null && remote.length > 0 && fetched < total ? fetched : null,
    catalogOnly: false,
    source: page.source,
    totalCapped: page.totalCapped,
    exactNames: page.exactNames,
  };
}

/**
 * Artistas solo del catálogo (openspec: add-catalog-search-fields): una página de 25 en el orden de la base, con la
 * cifra exacta, sin MusicBrainz ni stubs. Con un filtro de actividad, cada fila trae su período.
 */
async function catalogArtists(
  q: string,
  filters: ArtistQueryFilters,
  fields: ArtistCatalogFilters,
  resolved: ResolvedCatalogFields,
  offset: number,
): Promise<ArtistSearchResponse> {
  const page = await catalogArtistPage(q, filters, fields, resolved, offset);
  const active = fields.activeFrom !== undefined || fields.activeTo !== undefined;
  const [discCounts, members, spans, covers] = await Promise.all([
    primaryDiscCounts(page.rows.filter((row) => row.discographySyncedAt !== null).map((row) => row.id)),
    memberOf(page.rows),
    active ? activeSpans(page.rows) : undefined,
    portraitCoversOf(page.rows),
  ]);
  const entries: Entry[] = page.rows.map((row, index) => ({
    row,
    disambiguation: row.disambiguation,
    country: row.country,
    rank: { level: 0, activity: 0, group: 0, index },
  }));
  return {
    type: "artist",
    results: entries.map((entry) => toResult(entry, q, { covers, discCounts, members, spans })),
    remoteFailed: false,
    total: page.total,
    nextOffset: page.nextOffset,
    catalogOnly: true,
  };
}

export { uniqueExactArtist } from "./exact";
