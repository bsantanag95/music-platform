-- =====================================================================
-- 0132 — «Canción por canción» entre artistas (openspec add-versus-artists; ADR 0100)
--
-- Los lados de un duelo (0131) pueden ser dos artistas, que compiten por sus canciones o por sus discos enteros («Disco por disco»). El modo
-- no se guarda: sale del tipo de los lados y de `tournament.entity_type`. Que un duelo de discos enteros tenga artistas a los lados es una
-- regla entre dos tablas: la garantiza `createVersus`.
-- Aditiva: no cambia filas existentes.
-- =====================================================================

-- Queda `chk_tournament_side_single`: un disco o un artista, nunca los dos.
ALTER TABLE tournament_side DROP CONSTRAINT chk_tournament_side_album;
-- Un artista no se enfrenta a sí mismo.
ALTER TABLE tournament_side ADD CONSTRAINT uq_tournament_side_artist UNIQUE (tournament_id, artist_id);

ALTER TABLE tournament DROP CONSTRAINT chk_tournament_versus_songs;
ALTER TABLE tournament ADD CONSTRAINT chk_tournament_versus_entries CHECK (format <> 'versus' OR entity_type IN ('recording', 'release-group'));
