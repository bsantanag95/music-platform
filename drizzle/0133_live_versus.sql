-- =====================================================================
-- 0133 — «Canción por canción» en vivo (openspec add-versus-live; ADR 0101)
--
-- Un torneo en vivo (0117) puede ser un duelo canción por canción: una sola ronda con todos sus cruces abiertos a la vez. Los participantes se guardan
-- intercalados en `live_entry` (A1, B1, A2, B2…) y sus dos lados, en `live_side`, con la forma de `tournament_side` (0131 y 0132).
-- En un duelo nadie avanza: un cruce empatado se cierra sin ganador (`decided_by = 'tie'`). `live_match` no sabe el formato de su torneo, así que
-- «solo en un duelo» lo garantiza el cierre (`src/services/live/close.ts`).
-- Aditiva: lo que existe queda como `knockout`.
-- =====================================================================

ALTER TABLE live_tournament
    ADD COLUMN format TEXT NOT NULL DEFAULT 'knockout',
    DROP CONSTRAINT chk_live_tournament_size,
    ADD CONSTRAINT chk_live_tournament_format CHECK (format IN ('knockout', 'versus')),
    -- Eliminación: potencias de 2. Duelo: de 3 a 20 cruces, con dos participantes cada uno.
    ADD CONSTRAINT chk_live_tournament_size CHECK (
        (format = 'knockout' AND size IN (4, 8, 16, 32, 64))
        OR (format = 'versus' AND size BETWEEN 6 AND 40 AND size % 2 = 0)
    ),
    ADD CONSTRAINT chk_live_tournament_versus_entries CHECK (format <> 'versus' OR entity_type IN ('recording', 'release-group'));

-- Los dos discos o artistas de un duelo en vivo. El catálogo no se borra por debajo.
CREATE TABLE live_side (
    tournament_id    UUID NOT NULL REFERENCES live_tournament (id) ON DELETE CASCADE,
    side             TEXT NOT NULL,
    release_group_id UUID REFERENCES release_group (id) ON DELETE RESTRICT,
    artist_id        UUID REFERENCES artist (id) ON DELETE RESTRICT,
    PRIMARY KEY (tournament_id, side),
    -- Un disco o un artista no se enfrenta a sí mismo.
    CONSTRAINT uq_live_side_album UNIQUE (tournament_id, release_group_id),
    CONSTRAINT uq_live_side_artist UNIQUE (tournament_id, artist_id),
    CONSTRAINT chk_live_side_side CHECK (side IN ('a', 'b')),
    CONSTRAINT chk_live_side_single CHECK (num_nonnulls(release_group_id, artist_id) = 1)
);

CREATE INDEX idx_live_side_album ON live_side (release_group_id) WHERE release_group_id IS NOT NULL;
CREATE INDEX idx_live_side_artist ON live_side (artist_id) WHERE artist_id IS NOT NULL;

ALTER TABLE live_match
    DROP CONSTRAINT chk_live_match_result,
    -- Abierto, sin resultado. Cerrado, gana quien tiene más votos; con igualdad, uno de los criterios de desempate o, en un duelo, nadie.
    ADD CONSTRAINT chk_live_match_result CHECK (
        (closed_at IS NULL AND votes_a IS NULL AND votes_b IS NULL AND winner_side IS NULL AND decided_by IS NULL)
        OR (
            closed_at IS NOT NULL AND votes_a IS NOT NULL AND votes_b IS NOT NULL AND votes_a >= 0 AND votes_b >= 0
            AND decided_by IS NOT NULL
            AND (
                (winner_side IS NULL AND votes_a = votes_b AND decided_by = 'tie')
                OR (winner_side IS NOT NULL AND (
                    (votes_a > votes_b AND winner_side = 'a' AND decided_by = 'votes')
                    OR (votes_b > votes_a AND winner_side = 'b' AND decided_by = 'votes')
                    OR (votes_a = votes_b AND winner_side IN ('a', 'b') AND decided_by IN ('head_to_head', 'rating', 'seed'))
                ))
            )
        )
    );
