// De dónde salen los resultados que no están en el catálogo propio (openspec: add-mb-search-index-phase2, ADR 0106). Con el índice
// local configurado, Artistas y Álbumes le preguntan a él y no gastan turno en la cola de MusicBrainz; MusicBrainz queda para lo que el
// índice no resuelve: otros criterios, un nombre que no tiene, o un fallo. Sin índice, todo sale de MusicBrainz como siempre.

import { MB_INDEX_TIMEOUT_MS, mbIndexClient } from "@/db/mb-index";
import { pgErrorCode, safeErrorMessage } from "@/db/errors";
import { ApiError } from "@/lib/api/errors";
import { log } from "@/lib/log";
import { defineCounter } from "@/lib/metrics";
import { musicbrainz } from "../../musicbrainz/client";
import type { MBArtistSearchItem, MBReleaseGroupSearchItem, MBReleaseGroupSearchResponse } from "../../musicbrainz/types";
import { noteIndexAge, searchIndexArtists, searchIndexReleaseGroups, type IndexRank } from "../../musicbrainz-index";
import type { SearchSource } from "./types";
import { artistQuery, releaseGroupFieldQuery, releaseGroupQuery, type ArtistQueryFilters, type ReleaseGroupQueryOptions } from "./mb-query";
import { normalizeSearchText, splitExplicit } from "./normalize";

/** Una letra no distingue nada en millones de nombres. */
const MIN_QUERY_LENGTH = 2;
/** Tras estos fallos seguidos el índice se deja en paz un rato: si no, cada búsqueda esperaría su tiempo máximo para nada. */
const FAILURES_TO_PAUSE = 3;
const PAUSE_MS = 30_000;

type FallbackReason = "not_configured" | "criteria" | "requested" | "paused" | "not_found" | "timeout" | "error";

const answered = defineCounter(
  "catalog_search_source_total",
  "Búsquedas de artistas y álbumes por fuente que las respondió y motivo de no usar el índice.",
);

let failures = 0;
let pausedUntil = 0;

/** Solo para los tests: olvida los fallos anteriores. */
export function resetIndexPause(): void {
  failures = 0;
  pausedUntil = 0;
}

export interface RemotePage<Item> {
  items: Item[];
  total: number | null;
  failed: boolean;
  /** Ausente si MusicBrainz falló o si solo hay nombres parecidos: no hay una fuente con la que seguir la lista. */
  source?: SearchSource;
  /** Puede haber más coincidencias que `total`. */
  totalCapped?: boolean;
  /** Nivel y notoriedad por mbid; solo si respondió el índice. */
  ranks?: Map<string, IndexRank>;
  /** Artistas con exactamente ese nombre en todo el índice. */
  exactNames?: number;
}

interface IndexAnswer<Item> extends RemotePage<Item> {
  matched: boolean;
}

export interface RemoteRequest {
  offset: number;
  signal?: AbortSignal;
  /** Fuente pedida: «Buscar también en MusicBrainz», o la de la lista que se está ampliando. */
  source?: SearchSource;
}

class IndexTimeout extends Error {}

/** El tiempo máximo cubre la búsqueda entera, con la espera de una conexión libre: `statement_timeout` solo mide cada sentencia. */
async function withinTimeout<T>(run: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  run.catch(() => {}); // Si gana el reloj, su error posterior ya no le importa a nadie.
  try {
    return await Promise.race([
      run,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new IndexTimeout("El índice no respondió a tiempo")), MB_INDEX_TIMEOUT_MS);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

/** Lo que responde el índice, o el motivo de no usarlo. Nunca lanza. */
async function askIndex<Item>(
  type: "artist" | "album",
  usable: boolean,
  source: SearchSource | undefined,
  search: (sql: NonNullable<ReturnType<typeof mbIndexClient>>) => Promise<IndexAnswer<Item>>,
): Promise<IndexAnswer<Item> | FallbackReason> {
  if (source === "musicbrainz") return "requested";
  try {
    const sql = mbIndexClient();
    if (!sql) return "not_configured";
    if (!usable) return "criteria";
    if (Date.now() < pausedUntil) return "paused";
    const page = await withinTimeout(search(sql));
    failures = 0;
    noteIndexAge(sql);
    return page;
  } catch (error) {
    if (++failures >= FAILURES_TO_PAUSE) {
      failures = 0;
      pausedUntil = Date.now() + PAUSE_MS;
    }
    // Sin el texto buscado: es de quien busca.
    log.warn("[search] el índice de MusicBrainz falló", { type, error: safeErrorMessage(error) });
    return error instanceof IndexTimeout || pgErrorCode(error) === "57014" ? "timeout" : "error";
  }
}

async function choose<Item>(
  type: "artist" | "album",
  usable: boolean,
  { offset, source }: RemoteRequest,
  index: Parameters<typeof askIndex<Item>>[3],
  remote: () => Promise<{ items: Item[]; total: number | null }>,
): Promise<RemotePage<Item>> {
  const answer = await askIndex(type, usable, source, index);
  const page = typeof answer === "string" ? null : answer;
  if (page?.matched) {
    answered.inc({ type, source: "index", reason: "matched" });
    return page;
  }
  // Una lista que empezó en el índice no sigue en MusicBrainz: sus páginas no encajan. Se avisa y se puede reintentar.
  if (source === "index" && offset > 0) {
    if (page) return page;
    throw new ApiError("INTERNAL_ERROR", 502, "El índice de búsqueda no respondió");
  }
  answered.inc({ type, source: "musicbrainz", reason: page ? "not_found" : (answer as FallbackReason) });
  let fetched: { items: Item[]; total: number | null } | null = null;
  try {
    fetched = await remote();
  } catch {
    // Quien llama lo muestra: sin nada local es un error; con algo, un aviso.
  }
  if (fetched && (fetched.items.length > 0 || !page?.items.length)) {
    return { ...fetched, failed: false, source: "musicbrainz" };
  }
  // Ni igual ni contenido en el índice, y MusicBrainz sin nada: lo parecido («radiohed») es mejor que una lista vacía.
  if (page?.items.length) return { items: page.items, total: page.total, failed: fetched === null, ranks: page.ranks };
  return { items: [], total: null, failed: true };
}

/** Artistas de fuera del catálogo: el índice con el nombre y Solista o Grupo; MusicBrainz para el resto de criterios. */
export function remoteArtists(q: string, filters: ArtistQueryFilters, request: RemoteRequest): Promise<RemotePage<MBArtistSearchItem>> {
  const { artistType, ...others } = filters;
  const usable = normalizeSearchText(q).length >= MIN_QUERY_LENGTH && !Object.values(others).some((value) => value !== undefined);
  const type = artistType === undefined ? undefined : artistType === "group" ? "Group" : "Person";
  return choose<MBArtistSearchItem>(
    "artist",
    usable,
    request,
    async (sql) => {
      const page = await searchIndexArtists(sql, q, { offset: request.offset, filters: { type } });
      return { ...page, items: page.artists, total: page.count ?? null, failed: false, source: "index", totalCapped: page.capped };
    },
    async () => {
      const page = await musicbrainz.searchArtist(artistQuery(q, filters), { offset: request.offset, signal: request.signal });
      return { items: page.artists, total: page.count ?? null };
    },
  );
}

/** Discos de fuera del catálogo: el índice con el texto, las categorías y la década; MusicBrainz para el resto y para «Artista - Título». */
export function remoteReleaseGroups(q: string, filters: ReleaseGroupQueryOptions, request: RemoteRequest): Promise<RemotePage<MBReleaseGroupSearchItem>> {
  const { categories, decade, ...others } = filters;
  const usable =
    normalizeSearchText(q).length >= MIN_QUERY_LENGTH && !splitExplicit(q) && !Object.values(others).some((value) => value !== undefined);
  return choose<MBReleaseGroupSearchItem>(
    "album",
    usable,
    request,
    async (sql) => {
      const page = await searchIndexReleaseGroups(sql, q, { offset: request.offset, filters: { categories, decade } });
      return { ...page, items: page["release-groups"], total: page.count ?? null, failed: false, source: "index", totalCapped: page.capped };
    },
    async () => {
      const page = await musicbrainzReleaseGroups(q, filters, request);
      return { items: page["release-groups"], total: page.count ?? null };
    },
  );
}

async function musicbrainzReleaseGroups(
  query: string,
  filters: ReleaseGroupQueryOptions,
  { offset, signal }: RemoteRequest,
): Promise<MBReleaseGroupSearchResponse> {
  // Con título exacto, la consulta es el título entero: sin lectura "Artista - Título".
  const explicit = filters.exact ? null : splitExplicit(query);
  if (!explicit) {
    return musicbrainz.searchReleaseGroup(releaseGroupQuery(query, filters), { offset, signal });
  }
  // "Artista - Título" o "Título - Artista": se prueba el primer orden y,
  // solo si no trae nada, el inverso.
  const first = await musicbrainz.searchReleaseGroup(
    releaseGroupFieldQuery(explicit.left, explicit.right, filters),
    { offset, signal },
  );
  if (first["release-groups"].length > 0 || offset > 0) return first;
  return musicbrainz.searchReleaseGroup(
    releaseGroupFieldQuery(explicit.right, explicit.left, filters),
    { offset, signal },
  );
}
