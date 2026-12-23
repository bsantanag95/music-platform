-- =====================================================================
-- 0123_tournament_stats.sql
-- Estadísticas por participante de un torneo de cuadro
-- (openspec: add-tournament-stats, spec tournaments).
--
-- - tournament.stats: lo que calcula el recálculo del resultado de la comunidad junto con `result`, por siembra:
--   `{ finished, finalRound, entries: [{ seed, champion, finals, won, played, typicalRound }] }`. Nulo hasta el
--   primer recálculo.
-- - Suma 1 a `change_version` de todos los torneos: quedan viejos y la página de cada uno los recalcula al abrirse
--   (`ensureTournamentFresh`), así que no hace falta un backfill.
-- Aditiva.
-- =====================================================================

ALTER TABLE tournament ADD COLUMN stats JSONB;

UPDATE tournament SET change_version = change_version + 1;
