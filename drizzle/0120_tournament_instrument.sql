-- =====================================================================
-- 0120_tournament_instrument.sql
-- Torneos de músicos (openspec: add-musician-tournaments, spec musician-tournaments; ADR 0090).
--
-- Un torneo de músicos es uno de artistas con un instrumento: enfrenta a personas por cómo lo tocan. Aditiva: los torneos que ya
-- existen quedan sin instrumento, que es lo correcto. El instrumento se elige al crear y no cambia; los cuadros lo leen de aquí.
-- =====================================================================

ALTER TABLE tournament ADD COLUMN instrument TEXT;

ALTER TABLE tournament ADD CONSTRAINT chk_tournament_instrument
    CHECK (instrument IS NULL OR instrument IN ('guitar', 'bass', 'drums', 'keyboards', 'vocals'));

ALTER TABLE tournament ADD CONSTRAINT chk_tournament_instrument_artist
    CHECK (instrument IS NULL OR entity_type = 'artist');
