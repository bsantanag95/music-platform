// Músicos por instrumento (openspec: add-musician-tournaments, spec musician-tournaments): las sugerencias para armar un torneo y las bandas
// que acompañan a cada participante. Sale de las formaciones (`membership_period`) y los músicos de apoyo (`artist_support`) ya guardados;
// nunca pide nada a un proveedor externo. Los créditos de discos no cuentan: incluyen a quien tocó una vez en una canción.

import { sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { INSTRUMENT_NAMES, type Instrument } from "@/lib/musicians";

export const MUSICIANS_PAGE_SIZE = 24;
/** Hasta dónde se puede pedir: son sugerencias, no un directorio. */
export const MUSICIANS_MAX_PAGE = 20;
/** Bandas que se muestran junto a cada músico. */
export const MUSICIAN_BANDS = 2;

export interface MusicianSuggestion {
  id: string;
  name: string;
  /** Hasta dos bandas donde toca ese instrumento. */
  bands: string[];
}

/** Quién toca `instrument` en qué banda, y si es integrante o músico de apoyo. */
function linksOf(instrument: Instrument): SQL {
  // Los nombres van en un solo parámetro; ninguno lleva `|`.
  const names = sql`string_to_array(${INSTRUMENT_NAMES[instrument].join("|")}, '|')`;
  return sql`links AS MATERIALIZED (
    SELECT musician_id, band_id, bool_or(member) AS member FROM (
      SELECT m.person_id AS musician_id, m.group_id AS band_id, true AS member
      FROM membership_period p JOIN membership m ON m.id = p.membership_id WHERE p.instruments && ${names}
      UNION ALL
      SELECT s.musician_id, s.artist_id, false FROM artist_support s WHERE s.instruments && ${names}
    ) l GROUP BY musician_id, band_id
  )`;
}

/** Cuántas cuentas siguen o valoraron a un artista, o valoraron un disco suyo. Solo ordena: no se devuelve. */
const accountsOf = (artistId: SQL) => sql`(SELECT count(*)::int FROM (
  SELECT f.user_id FROM artist_follow f WHERE f.artist_id = ${artistId}
  UNION SELECT r.user_id FROM rating r WHERE r.artist_id = ${artistId}
  UNION SELECT r.user_id FROM credit c JOIN rating r ON r.release_group_id = c.release_group_id WHERE c.artist_id = ${artistId} AND c.role = 'primary'
) u)`;

/**
 * Sugerencias de un instrumento. Primero, los de las bandas que más cuentas siguen o valoraron; entre iguales, los integrantes antes que los
 * músicos de apoyo, y los que pasaron por más bandas. Una página más allá del final es una lista vacía.
 */
export async function suggestMusicians(instrument: Instrument, page = 1): Promise<{ musicians: MusicianSuggestion[]; hasMore: boolean }> {
  const rows = await db.execute<{ id: string; name: string; bands: string[] }>(sql`
    WITH ${linksOf(instrument)},
    bands AS MATERIALIZED (
      SELECT b.band_id, g.name, ${accountsOf(sql`b.band_id`)} AS accounts
      FROM (SELECT DISTINCT band_id FROM links) b JOIN artist g ON g.id = b.band_id
    )
    SELECT a.id, a.name, (array_agg(b.name ORDER BY l.member DESC, b.accounts DESC, b.name))[1:${sql.raw(String(MUSICIAN_BANDS))}] AS bands
    FROM links l JOIN artist a ON a.id = l.musician_id AND a.type IN ('person', 'unknown') JOIN bands b ON b.band_id = l.band_id
    GROUP BY a.id, a.name
    ORDER BY max(b.accounts) DESC, bool_or(l.member) DESC, count(*) DESC, a.name, a.id
    LIMIT ${MUSICIANS_PAGE_SIZE + 1} OFFSET ${(page - 1) * MUSICIANS_PAGE_SIZE}`);
  const found = Array.from(rows, ({ id, name, bands }) => ({ id, name, bands }));
  return { musicians: found.slice(0, MUSICIANS_PAGE_SIZE), hasMore: found.length > MUSICIANS_PAGE_SIZE && page < MUSICIANS_MAX_PAGE };
}

/** Las bandas de cada músico donde toca `instrument`, en lote. Quien no tiene ese dato no está en el mapa. */
export async function musicianBands(instrument: Instrument, musicianIds: readonly string[]): Promise<Map<string, string[]>> {
  if (musicianIds.length === 0) return new Map();
  const rows = await db.execute<{ id: string; bands: string[] }>(sql`
    WITH ${linksOf(instrument)},
    own AS (SELECT * FROM links WHERE musician_id = ANY(string_to_array(${musicianIds.join(",")}, ',')::uuid[])),
    bands AS MATERIALIZED (
      SELECT b.band_id, g.name, ${accountsOf(sql`b.band_id`)} AS accounts
      FROM (SELECT DISTINCT band_id FROM own) b JOIN artist g ON g.id = b.band_id
    )
    SELECT l.musician_id AS id, (array_agg(b.name ORDER BY l.member DESC, b.accounts DESC, b.name))[1:${sql.raw(String(MUSICIAN_BANDS))}] AS bands
    FROM own l JOIN bands b ON b.band_id = l.band_id GROUP BY l.musician_id`);
  return new Map(Array.from(rows, (row) => [row.id, row.bands]));
}

/**
 * Quienes tocan `instrument` en una banda (integrantes primero, después músicos de apoyo; por nombre), para una tier list de músicos desde
 * los integrantes (add-tier-list-kinds). Solo lecturas locales: una banda sin integrantes cargados da una lista vacía.
 */
export async function bandMusicians(instrument: Instrument, bandId: string): Promise<string[]> {
  const rows = await db.execute<{ id: string }>(sql`
    WITH ${linksOf(instrument)}
    SELECT l.musician_id AS id
    FROM links l JOIN artist a ON a.id = l.musician_id
    WHERE l.band_id = ${bandId}::uuid AND a.type IN ('person', 'unknown')
    ORDER BY l.member DESC, a.name, a.id`);
  return Array.from(rows, (row) => row.id);
}
