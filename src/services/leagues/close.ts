// Cierre perezoso de las jornadas (openspec add-tournaments-phase5, ADR 0085 D5): no hay programador de tareas. Al leer una
// liga o un duelo de liga, los partidos cuya ventana ya cerró congelan votos y puntos, y la temporada sin partidos abiertos
// pasa a terminada. Idempotente: dos lecturas a la vez no cierran dos veces (`closed_at IS NULL` y `SKIP LOCKED`).
// Módulo aparte de `leagues.ts` para que el servicio de duelos lo use sin importar todo el servicio de ligas.

import { sql } from "drizzle-orm";
import { db } from "@/db";

/**
 * Cierra los partidos vencidos de una temporada y, si no le queda ninguno abierto, la da por terminada. Los puntos siguen
 * la regla T7 (`matchPoints` en `src/lib/leagues/rules.ts`), escrita aquí en SQL; el `CHECK chk_league_match_result` de la
 * base comprueba que ambas coinciden.
 */
export async function closeDueMatches(seasonId: string): Promise<void> {
  await db.execute(sql`
    WITH due AS (
      SELECT m.duel_id,
        (SELECT count(*)::int FROM duel_vote v WHERE v.duel_id = m.duel_id AND v.side = 'a') AS va,
        (SELECT count(*)::int FROM duel_vote v WHERE v.duel_id = m.duel_id AND v.side = 'b') AS vb
      FROM league_match m
      JOIN duel d ON d.id = m.duel_id
      JOIN league_division dv ON dv.id = m.division_id
      WHERE dv.season_id = ${seasonId} AND m.closed_at IS NULL AND d.closes_at <= now()
      FOR UPDATE OF m SKIP LOCKED
    )
    UPDATE league_match m
    SET votes_a = due.va,
        votes_b = due.vb,
        points_a = CASE
          WHEN due.va = due.vb THEN 1
          WHEN due.va > due.vb THEN CASE WHEN 20 * due.va >= 11 * (due.va + due.vb) THEN 3 ELSE 2 END
          ELSE CASE WHEN 20 * due.vb >= 11 * (due.va + due.vb) THEN 0 ELSE 1 END
        END,
        points_b = CASE
          WHEN due.va = due.vb THEN 1
          WHEN due.vb > due.va THEN CASE WHEN 20 * due.vb >= 11 * (due.va + due.vb) THEN 3 ELSE 2 END
          ELSE CASE WHEN 20 * due.va >= 11 * (due.va + due.vb) THEN 0 ELSE 1 END
        END,
        closed_at = now()
    FROM due
    WHERE m.duel_id = due.duel_id AND m.closed_at IS NULL
  `);
  await db.execute(sql`
    UPDATE league_season s SET status = 'finished'
    WHERE s.id = ${seasonId} AND s.status = 'active'
      AND NOT EXISTS (
        SELECT 1 FROM league_match m JOIN league_division dv ON dv.id = m.division_id
        WHERE dv.season_id = s.id AND m.closed_at IS NULL
      )
  `);
}

/** Temporada a la que pertenece un duelo de liga, si su ventana ya cerró y el partido sigue abierto en la base. */
export async function closeDueMatchesForDuel(duelId: string): Promise<void> {
  const rows = await db.execute<{ season_id: string }>(sql`
    SELECT dv.season_id FROM league_match m
    JOIN duel d ON d.id = m.duel_id
    JOIN league_division dv ON dv.id = m.division_id
    WHERE m.duel_id = ${duelId} AND m.closed_at IS NULL AND d.closes_at <= now()
  `);
  const seasonId = Array.from(rows)[0]?.season_id;
  if (seasonId) await closeDueMatches(seasonId);
}
