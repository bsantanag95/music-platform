// Lista única de torneos (openspec: redesign-tournaments-home-phase2, spec play-hub): cuadros con página, enfrentamientos directos, torneos
// en vivo y ligas en una sola consulta que filtra, ordena, pagina y cuenta por formato. Las filas de la página se completan después por
// lotes. El estado sale del calendario, no de si ya corrió el cierre (ADR 0085 y 0086).

import { sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { tournament } from "@/db/schema";
import { COMMUNITY_MIN_PLAYS } from "@/lib/brackets/community";
import { versusCommunity } from "@/lib/brackets/versus";
import { FEATURED_WINDOW_DAYS } from "@/lib/brackets/featured";
import type { DuelEntityType } from "@/lib/duels";
import type { Instrument } from "@/lib/musicians";
import { resolveListingPage } from "@/lib/listing";
import { createTtlCache } from "@/lib/ttl-cache";
import { tournamentsFiltered, type TournamentFilters, type TournamentFormatKey, type TournamentState } from "@/lib/tournaments/listing";
import { tokenize } from "@/services/catalog/search/normalize";
import { POPULAR_DUEL_WINDOW_DAYS, resolveSides, type DuelSideView } from "@/services/duels/duels";
import { refFamiliesCtes } from "@/services/genres/entity-families";
import { GENRE_FAMILIES, type FamilyKey } from "@/services/genres/families";
import { closeDueMatches } from "@/services/leagues/close";
import { listSeasonWinners } from "@/services/leagues/leagues";
import { closeDueRounds } from "@/services/live/close";
import { liveResults } from "@/services/live/results";
import { hasPage, officialTournamentIds, originTitle } from "./tournaments";
import type { StoredVersusResult, VersusSideType } from "./versus";

/** Un torneo en la lista. */
export interface TournamentListItem {
  id: string;
  format: TournamentFormatKey;
  entityType: DuelEntityType;
  /** De qué son `a` y `b`: lo mismo que los participantes, salvo en «Canción por canción», que enfrenta discos o artistas. */
  sideType: DuelEntityType;
  /** Solo en un cuadro de músicos. */
  instrument: Instrument | null;
  state: TournamentState;
  /** Torneo oficial de la página (add-official-tournaments): solo un cuadro puede serlo. */
  official: boolean;
  /** `null` en un enfrentamiento y en un cuadro sin título visible: la fila arma uno. */
  title: string | null;
  size: number;
  /** Los dos primeros participantes; en «El que gana sigue», dos cualesquiera; en «Canción por canción», los dos lados. */
  a: DuelSideView;
  b: DuelSideView;
  /** Ronda del torneo en vivo o jornada de la liga que se vota ahora. */
  round: number | null;
  /** Cruces de un «Canción por canción», a solas o en vivo; `null` en lo demás. */
  crossings: number | null;
  startsAt: string | null;
  /** Cierre de la ronda o jornada en curso; en uno terminado, cuándo terminó. */
  closesAt: string | null;
  /** Votos, o jugadas en un cuadro. */
  total: number;
  winner: DuelSideView | null;
  voted: boolean;
}

export type TournamentCounts = Record<TournamentFormatKey, number>;

export interface TournamentListing {
  items: TournamentListItem[];
  /** Cuántos entran en la lista, sin los destacados que se omiten. */
  total: number;
  page: number;
  pages: number;
  /** Por formato, con los filtros puestos y los destacados incluidos. */
  counts: TournamentCounts;
  /** Cuántos hay en cada estado con los demás filtros, para la lista vacía. */
  states: Record<TournamentState, number>;
  /** Familias con resultados en los demás filtros, en el orden del producto. */
  genres: FamilyKey[];
  /** Todo lo visible, sin filtros ni estado. */
  everything: number;
  /** Lo que se juega o va a empezar, por formato y sin filtros. */
  current: TournamentCounts;
}

export interface TournamentListingQuery {
  filters: TournamentFilters;
  view: TournamentFormatKey | null;
  page: number;
  viewerId: string | null;
  /** Destacados de la portada: no se repiten abajo mientras no haya filtros. */
  exclude?: readonly string[];
}

const PAGE_SIZE = 24;

/** Lo que vive en `tournament`: cuadros, «El que gana sigue» (add-winner-stays-format) y «Canción por canción» (add-versus-albums), con vistas distintas. */
const TOURNAMENT_ROWS: readonly TournamentFormatKey[] = ["brackets", "winnerStays", "versus"];
const IS_BRACKET = sql`i.format IN ('brackets', 'winnerStays', 'versus')`;

const zeroCounts = (): TournamentCounts => ({ live: 0, brackets: 0, winnerStays: 0, versus: 0, duels: 0, leagues: 0 });

/** Estado, ronda y cierres de algo con calendario fijo: `steps` ventanas de `seconds` desde el inicio. */
const calendar = (starts: SQL, ends: SQL, seconds: SQL, finished: SQL) => sql`
  CASE WHEN ${finished} OR ${ends} <= now() THEN 'finished' WHEN ${starts} <= now() THEN 'open' ELSE 'upcoming' END AS state,
  CASE WHEN NOT (${finished}) AND ${starts} <= now() AND ${ends} > now()
    THEN floor(extract(epoch FROM now() - ${starts}) / ${seconds})::int + 1 END AS round,
  ${starts} AS starts_at,
  CASE WHEN ${finished} OR ${ends} <= now() THEN ${ends}
    WHEN ${starts} <= now() THEN LEAST(${ends}, ${starts} + (floor(extract(epoch FROM now() - ${starts}) / ${seconds}) + 1) * ${seconds} * interval '1 second')
    ELSE ${starts} + ${seconds} * interval '1 second' END AS closes_at`;

/** Todo lo que se puede ver, con la misma forma para todos los formatos. `source_id` es la temporada en una liga. */
const ITEMS = () => sql`items AS MATERIALIZED (
  SELECT 'duels' AS format, d.id, d.id AS source_id, d.entity_type, NULL::text AS instrument, NULL::text AS title, 2 AS size, d.created_at, false AS due,
    'open' AS state, NULL::int AS round, NULL::timestamptz AS starts_at, NULL::timestamptz AS closes_at
  FROM duel d WHERE d.kind = 'direct'
  UNION ALL
  SELECT CASE ${tournament.format} WHEN 'winner_stays' THEN 'winnerStays' WHEN 'versus' THEN 'versus' ELSE 'brackets' END, ${tournament.id}, ${tournament.id}, ${tournament.entityType}, ${tournament.instrument}, ${originTitle}, (SELECT count(*)::int FROM tournament_entry e WHERE e.tournament_id = ${tournament.id}), ${tournament.createdAt}, false,
    'open', NULL, NULL, NULL
  FROM ${tournament} WHERE ${hasPage()}
  UNION ALL
  SELECT 'live', l.id, l.id, l.entity_type, NULL, l.title, l.size::int, l.created_at, (l.status = 'active' AND l.ends_at <= now()), ${calendar(
    sql`l.starts_at`,
    sql`l.ends_at`,
    sql`(CASE l.round_length WHEN 'hour' THEN 3600 WHEN 'day' THEN 86400 ELSE 259200 END)`,
    sql`l.status = 'finished'`,
  )}
  FROM live_tournament l WHERE l.moderation_status = 'visible'
  UNION ALL
  SELECT 'leagues', g.id, s.id, g.entity_type, NULL, g.title, (SELECT count(*)::int FROM league_entry e WHERE e.season_id = s.id), g.created_at,
    (s.status = 'active' AND s.ends_at <= now()), ${calendar(
      sql`s.starts_at`,
      sql`s.ends_at`,
      sql`(CASE g.cadence WHEN 'daily' THEN 86400 ELSE 604800 END)`,
      sql`s.status = 'finished'`,
    )}
  FROM league g
  JOIN LATERAL (SELECT * FROM league_season x WHERE x.league_id = g.id ORDER BY x.number DESC LIMIT 1) s ON true
  WHERE g.moderation_status = 'visible'
)`;

/** Los lados de todo «Canción por canción», a solas y en vivo (add-versus-live). */
const ALL_SIDES = sql`(SELECT tournament_id, side, release_group_id, artist_id FROM tournament_side UNION ALL SELECT tournament_id, side, release_group_id, artist_id FROM live_side)`;

/** Participantes de los torneos de `source`, uno por fila. Con `sides`, también los dos lados de «Canción por canción»: se busca por ellos. */
const entriesOf = (source: SQL, { sides = false } = {}) => sql`(
  SELECT i.id, i.entity_type, x.ref FROM ${source} i JOIN duel d ON d.id = i.id CROSS JOIN LATERAL (VALUES (d.a_ref), (d.b_ref)) x(ref) WHERE i.format = 'duels'
  UNION ALL
  SELECT i.id, i.entity_type, e.ref FROM ${source} i JOIN tournament_entry e ON e.tournament_id = i.id WHERE ${IS_BRACKET}
  UNION ALL
  SELECT i.id, i.entity_type, e.ref FROM ${source} i JOIN live_entry e ON e.tournament_id = i.id WHERE i.format = 'live'
  UNION ALL
  SELECT i.id, i.entity_type, e.ref FROM ${source} i JOIN league_entry e ON e.season_id = i.source_id WHERE i.format = 'leagues'
  ${sides ? sql`UNION ALL SELECT i.id, CASE WHEN s.artist_id IS NULL THEN 'release-group' ELSE 'artist' END, COALESCE(s.release_group_id, s.artist_id) FROM ${source} i JOIN ${ALL_SIDES} s ON s.tournament_id = i.id` : sql``}
)`;

/**
 * Los que coinciden con la búsqueda. Cada palabra tiene que estar en el título visible o en el nombre de un participante o de su artista.
 * `tokenize` deja solo letras y números, así que ninguna palabra lleva comodines de `LIKE`.
 */
function searched(filters: TournamentFilters): SQL {
  const words = tokenize(filters.q);
  // «Músicos» son los de artistas con instrumento; «Artistas», los que no lo tienen.
  const byType = !filters.type
    ? sql``
    : filters.type === "musician"
      ? sql`WHERE i.instrument IS NOT NULL`
      : sql`WHERE i.entity_type = ${filters.type} AND i.instrument IS NULL`;
  if (!filters.q) return sql`found AS MATERIALIZED (SELECT i.* FROM items i ${byType})`;
  // Solo puntuación: no hay nada que buscar.
  if (words.length === 0) return sql`found AS MATERIALIZED (SELECT i.* FROM items i WHERE false)`;
  return sql`typed AS MATERIALIZED (SELECT i.* FROM items i ${byType}),
  search_entries AS MATERIALIZED ${entriesOf(sql`typed`, { sides: true })},
  refs AS (SELECT DISTINCT entity_type, ref FROM search_entries),
  names AS MATERIALIZED (
    SELECT a.id AS ref, a.search_text AS text FROM refs r JOIN artist a ON a.id = r.ref WHERE r.entity_type = 'artist'
    UNION ALL
    SELECT rg.id, concat_ws(' ', rg.search_text, (SELECT string_agg(a.search_text, ' ') FROM credit c JOIN artist a ON a.id = c.artist_id WHERE c.release_group_id = rg.id AND c.role = 'primary'))
    FROM refs r JOIN release_group rg ON rg.id = r.ref WHERE r.entity_type = 'release-group'
    UNION ALL
    SELECT rc.id, concat_ws(' ', rc.search_text, (SELECT string_agg(a.search_text, ' ') FROM credit c JOIN artist a ON a.id = c.artist_id WHERE c.recording_id = rc.id AND c.role = 'primary'))
    FROM refs r JOIN recording rc ON rc.id = r.ref WHERE r.entity_type = 'recording'
  ),
  texts AS (SELECT e.id, string_agg(n.text, ' ') AS text FROM search_entries e JOIN names n ON n.ref = e.ref GROUP BY e.id),
  found AS MATERIALIZED (
    SELECT i.* FROM typed i LEFT JOIN texts t ON t.id = i.id
    WHERE ${sql.join(
      words.map((word) => sql`concat_ws(' ', public.search_key(i.title), t.text) LIKE ${`%${word}%`}`),
      sql` AND `,
    )}
  )`;
}

/**
 * Familias de cada torneo visible: las que tiene al menos la mitad de sus participantes (business-rules.md). De un artista cuentan sus
 * primeros géneros; de un disco, los efectivos; de una canción, los de su artista principal.
 */
async function queryFamilies(): Promise<ReadonlyMap<string, readonly FamilyKey[]>> {
  const rows = await db.execute<{ id: string; families: FamilyKey[] }>(sql`WITH ${ITEMS()},
  genre_entries AS MATERIALIZED ${entriesOf(sql`items`)},
  genre_refs AS MATERIALIZED (SELECT DISTINCT entity_type, ref FROM genre_entries),
  ${refFamiliesCtes(sql`genre_refs`)},
  item_families AS (
    SELECT e.id, f.family_key FROM genre_entries e JOIN ref_families f ON f.ref = e.ref JOIN items i ON i.id = e.id
    GROUP BY e.id, f.family_key, i.size HAVING count(*) * 2 >= i.size
  )
  SELECT id, array_agg(family_key) AS families FROM item_families GROUP BY id`);
  return new Map(Array.from(rows).map((row) => [row.id, row.families]));
}

/**
 * Deducir las familias cuesta más que el resto de la lista (unos 100 ms con 2.000 torneos) y casi nunca cambian: se guardan unos minutos en
 * cada instancia. Un torneo recién creado aparece enseguida en la lista, y al filtrar por género cuando la caché se renueva.
 */
const familiesCache = createTtlCache<ReadonlyMap<string, readonly FamilyKey[]>>({
  ttlMs: 10 * 60_000,
  load: queryFamilies,
  onError: () => new Map(),
  errorLabel: "No se pudieron deducir los géneros de los torneos",
});

/** Solo para pruebas: la próxima lectura vuelve a deducir los géneros. */
export function resetTournamentFamiliesCache(): void {
  familiesCache.reset();
}

/** Una lista de ids en un solo parámetro. */
const uuids = (ids: readonly string[]) => sql`string_to_array(${ids.join(",")}, ',')::uuid[]`;

/** Jugadas de la última semana por torneo: las mismas que cuenta `tournament.plays` (cuadros visibles con alguna elección a mano). */
const RECENT_PLAYS = sql`recent_plays AS MATERIALIZED (
  SELECT ul.tournament_id, count(*)::int AS recent FROM user_list ul JOIN app_user u ON u.id = ul.owner_id AND u.deactivated_at IS NULL
  WHERE ul.tournament_id IS NOT NULL AND ul.moderation_status = 'visible' AND ul.created_at > now() - make_interval(days => ${FEATURED_WINDOW_DAYS})
    AND EXISTS (SELECT 1 FROM bracket_pick p WHERE p.list_id = ul.id AND NOT p.automatic)
  GROUP BY ul.tournament_id
)`;

/** Votos o jugadas de la última semana y de siempre. Un torneo en vivo y una liga suman sus cruces. */
const ACTIVITY = sql`LEFT JOIN LATERAL (
  SELECT count(*) FILTER (WHERE v.created_at > now() - make_interval(days => ${POPULAR_DUEL_WINDOW_DAYS}))::int AS recent, count(*)::int AS total
  FROM duel_vote v WHERE v.duel_id IN (
    SELECT i.id WHERE i.format = 'duels'
    UNION ALL SELECT m.duel_id FROM live_match m WHERE i.format = 'live' AND m.tournament_id = i.id
    UNION ALL SELECT m.duel_id FROM league_match m JOIN league_division dv ON dv.id = m.division_id WHERE i.format = 'leagues' AND dv.season_id = i.source_id
  )
) votes ON NOT ${IS_BRACKET}
LEFT JOIN tournament tp ON ${IS_BRACKET} AND tp.id = i.id
LEFT JOIN recent_plays rp ON ${IS_BRACKET} AND rp.tournament_id = i.id
CROSS JOIN LATERAL (SELECT COALESCE(votes.recent, rp.recent, 0) AS recent, COALESCE(tp.plays, votes.total, 0) AS total) activity`;

const ORDER = {
  date: sql`CASE i.state WHEN 'open' THEN 0 WHEN 'upcoming' THEN 1 ELSE 2 END,
    CASE i.state WHEN 'open' THEN i.closes_at WHEN 'upcoming' THEN i.starts_at END NULLS LAST,
    CASE WHEN i.state = 'finished' THEN i.closes_at END DESC NULLS LAST,
    activity.recent DESC, activity.total DESC, i.created_at DESC, i.id`,
  active: sql`activity.recent DESC, activity.total DESC, i.created_at DESC, i.id`,
  new: sql`i.created_at DESC, i.id`,
} as const;

type Facets = Pick<TournamentListing, "total" | "counts" | "states" | "genres" | "everything" | "current">;

interface PageQuery {
  filters: TournamentFilters;
  view: TournamentFormatKey | null;
  viewerId: string | null;
  exclude: readonly string[];
  families: ReadonlyMap<string, readonly FamilyKey[]>;
}

/** Los números de la lista. Una fila por torneo visible, sin más datos que los que se cuentan. */
async function readFacets({ filters, view, exclude, families }: PageQuery): Promise<Facets> {
  const rows = await db.execute<{ id: string; format: TournamentFormatKey; state: TournamentState; found: boolean }>(sql`
    WITH ${ITEMS()}, ${searched(filters)}
    SELECT i.id, i.format, i.state, (f.id IS NOT NULL) AS found FROM items i LEFT JOIN found f ON f.id = i.id`);
  const facets: Facets = { counts: zeroCounts(), states: { open: 0, upcoming: 0, finished: 0 }, genres: [], total: 0, everything: 0, current: zeroCounts() };
  const genres = new Set<FamilyKey>();
  const omitted = new Set(exclude);
  for (const { id, format, state, found } of rows) {
    facets.everything += 1;
    if (state !== "finished") facets.current[format] += 1;
    if (!found) continue;
    const own = families.get(id) ?? [];
    const inState = filters.state === "all" || filters.state === state;
    const inView = !view || view === format;
    const inGenre = !filters.genre || own.includes(filters.genre);
    if (inState && inGenre) facets.counts[format] += 1;
    if (inView && inGenre) facets.states[state] += 1;
    if (inView && inState) for (const family of own) genres.add(family);
    if (inView && inState && inGenre && !omitted.has(id)) facets.total += 1;
  }
  facets.genres = GENRE_FAMILIES.map((family) => family.key).filter((key) => genres.has(key));
  return facets;
}

type Row = {
  id: string;
  source_id: string;
  format: TournamentFormatKey;
  entity_type: DuelEntityType;
  instrument: Instrument | null;
  title: string | null;
  size: number;
  state: TournamentState;
  round: number | null;
  starts: number | null;
  closes: number | null;
  due: boolean;
  total: number;
  a_ref: string | null;
  b_ref: string | null;
  champion_ref: string | null;
  versus_result: StoredVersusResult | null;
  /** Solo en «Canción por canción»: sus participantes son canciones o discos, pero sus lados son discos o artistas. */
  side_type: VersusSideType | null;
  voted: boolean;
};

async function readPage({ filters, view, viewerId, exclude, families }: PageQuery, offset: number): Promise<Row[]> {
  const where = [sql`true`];
  if (view) where.push(sql`i.format = ${view}`);
  if (filters.state !== "all") where.push(sql`i.state = ${filters.state}`);
  if (filters.genre) where.push(sql`i.id = ANY(${uuids([...families].filter(([, own]) => own.includes(filters.genre!)).map(([id]) => id))})`);
  if (exclude.length > 0) where.push(sql`i.id <> ALL(${uuids(exclude)})`);
  const entry = (position: number) => sql`CASE i.format
    WHEN 'duels' THEN (SELECT ${position === 0 ? sql`d.a_ref` : sql`d.b_ref`} FROM duel d WHERE d.id = i.id)
    WHEN 'brackets' THEN (SELECT e.ref FROM tournament_entry e WHERE e.tournament_id = i.id AND e.seed = ${position + 1})
    -- Dos cualesquiera, siempre los mismos: los dos primeros serían el primer duelo, y el orden es sorpresa.
    WHEN 'winnerStays' THEN (SELECT e.ref FROM tournament_entry e WHERE e.tournament_id = i.id ORDER BY md5(e.ref::text) LIMIT 1 OFFSET ${position})
    WHEN 'versus' THEN (SELECT COALESCE(s.release_group_id, s.artist_id) FROM tournament_side s WHERE s.tournament_id = i.id AND s.side = ${position === 0 ? "a" : "b"})
    -- En un duelo en vivo, sus dos lados.
    WHEN 'live' THEN COALESCE(
      (SELECT COALESCE(s.release_group_id, s.artist_id) FROM live_side s WHERE s.tournament_id = i.id AND s.side = ${position === 0 ? "a" : "b"}),
      (SELECT e.ref FROM live_entry e WHERE e.tournament_id = i.id AND e.position = ${position}))
    ELSE (SELECT e.ref FROM league_entry e JOIN league_division dv ON dv.id = e.division_id AND dv.level = 1 WHERE e.season_id = i.source_id AND e.position = ${position}) END`;
  return Array.from(
    await db.execute<Row>(sql`
      WITH ${ITEMS()}, ${searched(filters)}, ${RECENT_PLAYS},
      page AS (
        SELECT i.*, activity.total, row_number() OVER (ORDER BY ${ORDER[filters.sort]}) AS n
        FROM found i ${ACTIVITY}
        WHERE ${sql.join(where, sql` AND `)}
        ORDER BY n LIMIT ${PAGE_SIZE} OFFSET ${offset}
      )
      SELECT i.id, i.source_id, i.format, i.entity_type, i.instrument, i.title, i.size, i.state, i.round, i.due, i.total,
        extract(epoch FROM i.starts_at)::float8 * 1000 AS starts, extract(epoch FROM i.closes_at)::float8 * 1000 AS closes,
        ${entry(0)} AS a_ref, ${entry(1)} AS b_ref,
        CASE WHEN ${IS_BRACKET} THEN (
          SELECT e.ref FROM tournament t JOIN tournament_entry e ON e.tournament_id = t.id AND e.seed = t.champion_seed
          WHERE t.id = i.id AND t.plays >= ${COMMUNITY_MIN_PLAYS}
        ) END AS champion_ref,
        CASE WHEN i.format = 'versus' THEN (SELECT t.result FROM tournament t WHERE t.id = i.id AND t.plays >= ${COMMUNITY_MIN_PLAYS}) END AS versus_result,
        (SELECT CASE WHEN s.artist_id IS NULL THEN 'release-group' ELSE 'artist' END FROM ${ALL_SIDES} s WHERE s.tournament_id = i.id AND s.side = 'a') AS side_type,
        ${viewerId ? sql`(i.format = 'duels' AND EXISTS (SELECT 1 FROM duel_vote v WHERE v.duel_id = i.id AND v.user_id = ${viewerId}))` : sql`false`} AS voted
      FROM page i ORDER BY i.n`),
  );
}

/** Ganadores de los terminados de la página, por id. */
async function readWinners(rows: Row[]): Promise<Map<string, string>> {
  const finished = rows.filter((row) => row.state === "finished");
  // El cierre es perezoso (ADR 0085): uno que nadie abrió desde que venció todavía no tiene ganador. Pasa una sola vez por torneo.
  for (const row of finished.filter((entry) => entry.due)) {
    await (row.format === "live" ? closeDueRounds(row.id) : closeDueMatches(row.source_id));
  }
  const leagues = finished.filter((row) => row.format === "leagues");
  const [live, seasons] = await Promise.all([
    liveResults(finished.filter((row) => row.format === "live").map((row) => row.id)),
    listSeasonWinners(leagues.map((row) => row.source_id)),
  ]);
  const winners = new Map([...live].flatMap(([id, { winnerRef }]) => (winnerRef ? [[id, winnerRef] as const] : [])));
  for (const row of leagues) {
    const ref = seasons.get(row.source_id);
    if (ref) winners.set(row.id, ref);
  }
  for (const row of rows) {
    const side = row.versus_result ? versusCommunity(row.versus_result.crossings).winner : null;
    const ref = side ? row[`${side}_ref`] : row.champion_ref;
    if (ref) winners.set(row.id, ref);
  }
  return winners;
}

const iso = (ms: number | null) => (ms === null ? null : new Date(ms).toISOString());

async function completeRows(rows: Row[]): Promise<TournamentListItem[]> {
  const winners = await readWinners(rows);
  const official = await officialTournamentIds(rows.filter((row) => TOURNAMENT_ROWS.includes(row.format)).map((row) => row.id));
  const byType = new Map<DuelEntityType, Set<string>>();
  const sideType = (row: Row): DuelEntityType => row.side_type ?? row.entity_type;
  for (const row of rows) {
    const refs = byType.get(sideType(row)) ?? new Set();
    for (const ref of [row.a_ref, row.b_ref, winners.get(row.id)]) if (ref) refs.add(ref);
    byType.set(sideType(row), refs);
  }
  const resolved = await Promise.all([...byType].map(([type, refs]) => resolveSides(type, [...refs])));
  const sides = new Map(resolved.flatMap((entry) => [...entry]));
  return rows.flatMap((row) => {
    const a = sides.get(row.a_ref ?? "");
    const b = sides.get(row.b_ref ?? "");
    if (!a || !b) return [];
    return [
      {
        id: row.id,
        format: row.format,
        entityType: row.entity_type,
        sideType: sideType(row),
        instrument: row.instrument,
        state: row.state,
        official: official.has(row.id),
        title: row.title,
        size: row.size,
        a,
        b,
        // Un duelo en vivo no tiene rondas que nombrar.
        round: row.format === "live" && row.side_type ? null : row.round,
        crossings: row.side_type ? row.size / 2 : null,
        startsAt: iso(row.starts),
        closesAt: iso(row.closes),
        total: row.total,
        winner: sides.get(winners.get(row.id) ?? "") ?? null,
        voted: row.voted,
      },
    ];
  });
}

/** Una página de la lista con sus números. Una página más allá de la última es la última. */
export async function listTournaments({ filters, view, page, viewerId, exclude = [] }: TournamentListingQuery): Promise<TournamentListing> {
  const omitted = view || tournamentsFiltered(filters) ? [] : exclude;
  const query = { filters, view, viewerId, exclude: omitted, families: await familiesCache.get() };
  // A la vez: solo una página más allá de la última, que es rara, pide otra lectura.
  const [{ total, ...facets }, asked] = await Promise.all([readFacets(query), readPage(query, (page - 1) * PAGE_SIZE)]);
  const resolved = resolveListingPage(page, total, PAGE_SIZE);
  const rows = resolved.page === page || total === 0 ? asked : await readPage(query, resolved.offset);
  return { ...facets, items: await completeRows(rows), total, page: resolved.page, pages: resolved.pages };
}
