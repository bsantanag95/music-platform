-- =====================================================================
-- 0131 — «Canción por canción» (openspec add-versus-albums; ADR 0099)
--
-- Cuarto formato de un cuadro: dos discos se enfrentan en 3 a 20 cruces, cada uno entre una canción de cada uno, y gana el que se lleva
-- más. Los participantes del torneo son las canciones, de a pares: el cruce r (desde 0) es `bracket_pick (round 1, slot r)` entre las siembras
-- 2r + 1 (lado A) y 2r + 2 (lado B). En `lamina_format` va el número de cruces: `v3` … `v20`.
--
-- `tournament_side` dice qué disco es cada lado. `artist_id` queda listo para los duelos de artistas; por ahora se exige disco.
-- `user_list.tie_side` es con qué lado se quedó la persona cuando su partida terminó empatada. No es un voto de la comunidad.
-- Aditiva: no cambia filas existentes.
-- =====================================================================

ALTER TABLE user_list DROP CONSTRAINT chk_user_list_lamina_format;
ALTER TABLE user_list ADD CONSTRAINT chk_user_list_lamina_format CHECK (
    lamina_format IS NULL
    OR (kind = 'top' AND lamina_format IN ('top5', 'top10', 'grid9'))
    OR (kind = 'bracket' AND (
        lamina_format IN ('b4', 'b8', 'b16', 'b32', 'b64', 'g8', 'g16', 'g32', 'g64')
        OR lamina_format ~ '^w([4-9]|[1-5][0-9]|6[0-4])$'
        OR lamina_format ~ '^v([3-9]|1[0-9]|20)$'
    ))
);

ALTER TABLE user_list ADD COLUMN tie_side TEXT;
ALTER TABLE user_list ADD CONSTRAINT chk_user_list_tie_side CHECK (
    tie_side IS NULL OR (tie_side IN ('a', 'b') AND lamina_format IS NOT NULL AND lamina_format LIKE 'v%')
);

ALTER TABLE tournament DROP CONSTRAINT chk_tournament_format;
ALTER TABLE tournament ADD CONSTRAINT chk_tournament_format CHECK (format IN ('knockout', 'groups', 'winner_stays', 'versus'));
ALTER TABLE tournament DROP CONSTRAINT chk_tournament_size;
ALTER TABLE tournament ADD CONSTRAINT chk_tournament_size CHECK (
    CASE format
        WHEN 'winner_stays' THEN size BETWEEN 4 AND 64
        WHEN 'versus' THEN size BETWEEN 6 AND 40 AND size % 2 = 0
        ELSE size IN (4, 8, 16, 32, 64)
    END
);
-- Por ahora, solo canciones; sin instrumento, porque eso exige artistas.
ALTER TABLE tournament ADD CONSTRAINT chk_tournament_versus_songs CHECK (format <> 'versus' OR entity_type = 'recording');

CREATE TABLE tournament_side (
    tournament_id    UUID NOT NULL REFERENCES tournament(id) ON DELETE CASCADE,
    side             TEXT NOT NULL,
    release_group_id UUID REFERENCES release_group(id) ON DELETE RESTRICT,
    artist_id        UUID REFERENCES artist(id) ON DELETE RESTRICT,
    PRIMARY KEY (tournament_id, side),
    CONSTRAINT chk_tournament_side_side CHECK (side IN ('a', 'b')),
    CONSTRAINT chk_tournament_side_single CHECK (num_nonnulls(release_group_id, artist_id) = 1),
    CONSTRAINT chk_tournament_side_album CHECK (release_group_id IS NOT NULL),
    -- Un disco no se enfrenta a sí mismo.
    CONSTRAINT uq_tournament_side_album UNIQUE (tournament_id, release_group_id)
);
-- Los duelos de un disco, para su ficha y para encontrar los de un mismo par.
CREATE INDEX idx_tournament_side_album ON tournament_side (release_group_id) WHERE release_group_id IS NOT NULL;
CREATE INDEX idx_tournament_side_artist ON tournament_side (artist_id) WHERE artist_id IS NOT NULL;
