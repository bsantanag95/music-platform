-- =====================================================================
-- 0117 — Torneos en vivo y video corto (openspec add-tournaments-phase6; ADR 0086)
--
-- Un torneo en vivo es una eliminación directa que vota todo el mundo a la vez: cada cruce es un duelo propio
-- (`duel.kind = 'live'`) con la ventana de su ronda. Los cruces de una ronda se crean al cerrar la anterior; al cerrar, cada
-- cruce congela votos, ganador y criterio en `live_match`.
--
-- Aditiva: ninguna fila existente cambia. Todos los `IN (...)` sobre columnas que admiten nulo van con `IS NOT NULL` (ver 0094).
-- =====================================================================

-- Duelos: el tipo `live`, con ventana como los de liga.
ALTER TABLE duel
    DROP CONSTRAINT chk_duel_kind,
    DROP CONSTRAINT chk_duel_window,
    ADD CONSTRAINT chk_duel_kind CHECK (kind IN ('direct', 'league', 'live')),
    ADD CONSTRAINT chk_duel_window CHECK (
        (kind = 'direct' AND opens_at IS NULL AND closes_at IS NULL)
        OR (kind <> 'direct' AND opens_at IS NOT NULL AND closes_at IS NOT NULL AND opens_at < closes_at)
    );

-- El trigger de 0116 vigila ahora todo duelo con ventana.
CREATE OR REPLACE FUNCTION fn_duel_vote_window() RETURNS trigger
    LANGUAGE plpgsql AS $$
DECLARE
    w RECORD;
BEGIN
    SELECT kind, opens_at, closes_at INTO w FROM duel WHERE id = NEW.duel_id;
    IF w.kind <> 'direct' AND (now() < w.opens_at OR now() >= w.closes_at) THEN
        RAISE EXCEPTION 'duel % is closed', NEW.duel_id USING ERRCODE = 'check_violation', CONSTRAINT = 'chk_duel_vote_window';
    END IF;
    RETURN NEW;
END;
$$;

-- El torneo en vivo. Público como una liga; si la cuenta que lo creó se borra, sigue hasta terminar sin dueño.
CREATE TABLE live_tournament (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id          UUID REFERENCES app_user (id) ON DELETE SET NULL,
    title             TEXT        NOT NULL,
    entity_type       TEXT        NOT NULL,
    size              SMALLINT    NOT NULL,
    round_length      TEXT        NOT NULL,
    status            TEXT        NOT NULL DEFAULT 'active',
    starts_at         TIMESTAMPTZ NOT NULL,
    ends_at           TIMESTAMPTZ NOT NULL,
    moderation_status TEXT        NOT NULL DEFAULT 'visible',
    moderated_by      UUID REFERENCES app_user (id) ON DELETE SET NULL,
    moderated_at      TIMESTAMPTZ,
    moderation_reason TEXT,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_live_tournament_title CHECK (char_length(title) BETWEEN 1 AND 100),
    CONSTRAINT chk_live_tournament_entity_type CHECK (entity_type IN ('artist', 'release-group', 'recording')),
    CONSTRAINT chk_live_tournament_size CHECK (size IN (4, 8, 16, 32, 64)),
    CONSTRAINT chk_live_tournament_round_length CHECK (round_length IN ('hour', 'day', 'three_days')),
    CONSTRAINT chk_live_tournament_status CHECK (status IN ('active', 'finished')),
    CONSTRAINT chk_live_tournament_window CHECK (starts_at < ends_at),
    CONSTRAINT chk_live_tournament_moderation_status CHECK (moderation_status IN ('visible', 'hidden'))
);

CREATE INDEX idx_live_tournament_owner ON live_tournament (owner_id) WHERE owner_id IS NOT NULL;
-- Estante de Jugar y límite por cuenta.
CREATE INDEX idx_live_tournament_active ON live_tournament (starts_at) WHERE status = 'active';

CREATE TRIGGER trg_live_tournament_updated_at
    BEFORE UPDATE ON live_tournament
    FOR EACH ROW EXECUTE FUNCTION fn_touch_updated_at();

-- Participantes en orden de siembra (`position` 0 = siembra 1). El catálogo no se borra por debajo de un torneo.
CREATE TABLE live_entry (
    tournament_id    UUID     NOT NULL REFERENCES live_tournament (id) ON DELETE CASCADE,
    position         SMALLINT NOT NULL,
    artist_id        UUID REFERENCES artist (id) ON DELETE RESTRICT,
    release_group_id UUID REFERENCES release_group (id) ON DELETE RESTRICT,
    recording_id     UUID REFERENCES recording (id) ON DELETE RESTRICT,
    ref              UUID GENERATED ALWAYS AS (COALESCE(artist_id, release_group_id, recording_id)) STORED,
    PRIMARY KEY (tournament_id, position),
    CONSTRAINT uq_live_entry_ref UNIQUE (tournament_id, ref),
    CONSTRAINT chk_live_entry_single CHECK (num_nonnulls(artist_id, release_group_id, recording_id) = 1),
    CONSTRAINT chk_live_entry_position CHECK (position BETWEEN 0 AND 63)
);

CREATE INDEX idx_live_entry_ref ON live_entry (ref);

-- Cruces: uno por duelo en vivo. `winner_side` es un lado del duelo (forma canónica del par), no la posición en el cuadro.
CREATE TABLE live_match (
    tournament_id UUID     NOT NULL REFERENCES live_tournament (id) ON DELETE CASCADE,
    round         SMALLINT NOT NULL,
    slot          SMALLINT NOT NULL,
    duel_id       UUID     NOT NULL REFERENCES duel (id) ON DELETE RESTRICT,
    votes_a       INTEGER,
    votes_b       INTEGER,
    winner_side   TEXT,
    decided_by    TEXT,
    closed_at     TIMESTAMPTZ,
    PRIMARY KEY (tournament_id, round, slot),
    CONSTRAINT uq_live_match_duel UNIQUE (duel_id),
    CONSTRAINT chk_live_match_round CHECK (round BETWEEN 1 AND 6),
    CONSTRAINT chk_live_match_slot CHECK (slot BETWEEN 0 AND 31),
    -- Abierto, sin resultado. Cerrado, gana quien tiene más votos; con igualdad, uno de los criterios de desempate.
    CONSTRAINT chk_live_match_result CHECK (
        (closed_at IS NULL AND votes_a IS NULL AND votes_b IS NULL AND winner_side IS NULL AND decided_by IS NULL)
        OR (
            closed_at IS NOT NULL AND votes_a IS NOT NULL AND votes_b IS NOT NULL AND votes_a >= 0 AND votes_b >= 0
            AND winner_side IS NOT NULL AND decided_by IS NOT NULL
            AND (
                (votes_a > votes_b AND winner_side = 'a' AND decided_by = 'votes')
                OR (votes_b > votes_a AND winner_side = 'b' AND decided_by = 'votes')
                OR (votes_a = votes_b AND winner_side IN ('a', 'b') AND decided_by IN ('head_to_head', 'rating', 'seed'))
            )
        )
    )
);

-- Moderación: el torneo en vivo como objetivo de una acción.
ALTER TABLE moderation_action
    DROP CONSTRAINT moderation_action_target_check,
    ADD COLUMN live_tournament_id UUID REFERENCES live_tournament (id) ON DELETE SET NULL,
    ADD CONSTRAINT moderation_action_target_check
        CHECK (num_nonnulls(comment_id, review_id, list_id, restriction_id, user_id, concert_id, league_id, live_tournament_id) <= 1);

-- Compartir: el torneo en vivo como tipo de objeto y el video como formato.
ALTER TABLE share_event DROP CONSTRAINT chk_share_event_target_kind;

ALTER TABLE share_event ADD CONSTRAINT chk_share_event_target_kind CHECK (target_kind IN (
    'album', 'song', 'artist', 'genre', 'awards', 'award', 'ceremony',
    'halls', 'hall', 'hall_class', 'collections', 'collection', 'profile',
    'review', 'comment', 'list', 'camino', 'user_collection', 'fingerprint',
    'rating', 'listen', 'top', 'discography', 'tier', 'year', 'duel', 'bracket', 'tournament', 'league', 'live'
));

ALTER TABLE share_event DROP CONSTRAINT chk_share_event_format;

ALTER TABLE share_event ADD CONSTRAINT chk_share_event_format CHECK (format IN ('link', 'story', 'post', 'square', 'video'));
