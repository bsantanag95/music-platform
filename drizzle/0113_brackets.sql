-- =====================================================================
-- 0113 — Cuadro personal de eliminación directa como Lámina de autor
-- (openspec add-tournaments-phase1, tramo B; ADR 0082)
--
-- El cuadro reutiliza user_list / user_list_item con kind = 'bracket', como el Top N (0083) y la tier list (0086):
-- hereda audiencia, moderación, /me/cards y el paso de publicación, y queda fuera de las superficies de listas, que
-- filtran por kind = 'standard'. `user_list_item.position` es la siembra (1 = favorito). `lamina_format` guarda el
-- tamaño (b4 … b64). Las elecciones van en bracket_pick: una por cruce. Que el ganador sea uno de los dos que llegan
-- al cruce depende de las elecciones anteriores (regla entre filas): la valida el servicio con la lista bloqueada; la
-- base garantiza que el ganador sea un participante de ese mismo cuadro.
-- =====================================================================

ALTER TABLE user_list DROP CONSTRAINT chk_user_list_kind;

ALTER TABLE user_list ADD CONSTRAINT chk_user_list_kind
    CHECK (kind IN ('standard', 'artist_journey', 'custom_journey', 'top', 'tier', 'bracket'));

-- Cada tipo con sus formatos: el Top N con los suyos, el cuadro con su tamaño.
ALTER TABLE user_list DROP CONSTRAINT chk_user_list_lamina_format;

ALTER TABLE user_list ADD CONSTRAINT chk_user_list_lamina_format CHECK (
    lamina_format IS NULL
    OR (kind = 'top' AND lamina_format IN ('top5', 'top10', 'grid9'))
    OR (kind = 'bracket' AND lamina_format IN ('b4', 'b8', 'b16', 'b32', 'b64'))
);

-- El Top N y el cuadro siempre tienen formato, y nada más lo tiene.
ALTER TABLE user_list DROP CONSTRAINT chk_user_list_lamina_kind;

ALTER TABLE user_list ADD CONSTRAINT chk_user_list_lamina_kind
    CHECK ((kind IN ('top', 'bracket')) = (lamina_format IS NOT NULL));

-- El cuadro admite artistas, discos y canciones: `chk_user_list_entity_type` ya los cubre (el Top N y la tier list
-- siguen sin artistas por sus propios CHECK).

-- Destino de la FK compuesta de bracket_pick: el ganador pertenece al mismo cuadro.
ALTER TABLE user_list_item ADD CONSTRAINT uq_user_list_item_list_id UNIQUE (list_id, id);

CREATE TABLE bracket_pick (
    list_id        UUID        NOT NULL REFERENCES user_list(id) ON DELETE CASCADE,
    -- 1 = primera ronda; un cuadro de 64 tiene 6.
    round          SMALLINT    NOT NULL,
    -- Cruce dentro de la ronda, desde 0.
    slot           SMALLINT    NOT NULL,
    winner_item_id UUID        NOT NULL,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (list_id, round, slot),
    CONSTRAINT fk_bracket_pick_winner FOREIGN KEY (list_id, winner_item_id)
        REFERENCES user_list_item (list_id, id) ON DELETE CASCADE,
    CONSTRAINT chk_bracket_pick_round CHECK (round BETWEEN 1 AND 6),
    CONSTRAINT chk_bracket_pick_slot CHECK (slot BETWEEN 0 AND 31)
);

CREATE INDEX idx_bracket_pick_winner ON bracket_pick (list_id, winner_item_id);

-- Compartir: el cuadro como tipo de objeto.
ALTER TABLE share_event DROP CONSTRAINT chk_share_event_target_kind;

ALTER TABLE share_event ADD CONSTRAINT chk_share_event_target_kind CHECK (target_kind IN (
    'album', 'song', 'artist', 'genre', 'awards', 'award', 'ceremony',
    'halls', 'hall', 'hall_class', 'collections', 'collection', 'profile',
    'review', 'comment', 'list', 'camino', 'user_collection', 'fingerprint',
    'rating', 'listen', 'top', 'discography', 'tier', 'year', 'duel', 'bracket'
));
