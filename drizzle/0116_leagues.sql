-- =====================================================================
-- 0116 — Ligas con jornadas, temporadas, y ascenso y descenso (openspec add-tournaments-phase5; ADR 0085)
--
-- Una liga es comunitaria y pública: cada partido es un duelo propio (`duel.kind = 'league'`) que se vota solo mientras
-- su jornada está abierta. Al cerrar, el partido congela votos y puntos en `league_match`; la tabla sale de ahí.
--
-- Aditiva salvo `uq_duel_pair`, que pasa de restricción a índice único parcial (solo duelos directos): ninguna fila
-- existente la viola. `duel.kind` nace `'direct'` para los duelos que ya existen.
-- Todos los `IN (...)` sobre columnas que admiten nulo van con `IS NOT NULL` (ver 0094).
-- =====================================================================

-- Duelos: tipo y ventana de voto. Un par tiene a lo sumo un duelo directo y cualquier número de duelos de liga.
ALTER TABLE duel
    ADD COLUMN kind      TEXT NOT NULL DEFAULT 'direct',
    ADD COLUMN opens_at  TIMESTAMPTZ,
    ADD COLUMN closes_at TIMESTAMPTZ,
    ADD CONSTRAINT chk_duel_kind CHECK (kind IN ('direct', 'league')),
    ADD CONSTRAINT chk_duel_window CHECK (
        (kind = 'direct' AND opens_at IS NULL AND closes_at IS NULL)
        OR (kind = 'league' AND opens_at IS NOT NULL AND closes_at IS NOT NULL AND opens_at < closes_at)
    );

ALTER TABLE duel DROP CONSTRAINT uq_duel_pair;
CREATE UNIQUE INDEX uq_duel_pair ON duel (entity_type, a_ref, b_ref) WHERE kind = 'direct';

-- Respaldo de la regla del servicio (DUEL_CLOSED): en un duelo de liga solo se vota o se cambia el voto con la ventana
-- abierta. El borrado no se vigila aquí: borrar una cuenta borra sus votos en cascada, y el resultado de un partido
-- cerrado ya quedó congelado en `league_match`.
CREATE FUNCTION fn_duel_vote_window() RETURNS trigger
    LANGUAGE plpgsql AS $$
DECLARE
    w RECORD;
BEGIN
    SELECT kind, opens_at, closes_at INTO w FROM duel WHERE id = NEW.duel_id;
    IF w.kind = 'league' AND (now() < w.opens_at OR now() >= w.closes_at) THEN
        RAISE EXCEPTION 'duel % is closed', NEW.duel_id USING ERRCODE = 'check_violation', CONSTRAINT = 'chk_duel_vote_window';
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_duel_vote_window
    BEFORE INSERT OR UPDATE ON duel_vote
    FOR EACH ROW EXECUTE FUNCTION fn_duel_vote_window();

-- La liga. Sin audiencia: es pública como un duelo. Si la cuenta que la creó se borra, la liga queda sin dueño y sin
-- temporadas nuevas.
CREATE TABLE league (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id          UUID REFERENCES app_user (id) ON DELETE SET NULL,
    title             TEXT        NOT NULL,
    entity_type       TEXT        NOT NULL,
    cadence           TEXT        NOT NULL,
    promotion_spots   SMALLINT    NOT NULL,
    moderation_status TEXT        NOT NULL DEFAULT 'visible',
    moderated_by      UUID REFERENCES app_user (id) ON DELETE SET NULL,
    moderated_at      TIMESTAMPTZ,
    moderation_reason TEXT,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_league_title CHECK (char_length(title) BETWEEN 1 AND 100),
    CONSTRAINT chk_league_entity_type CHECK (entity_type IN ('artist', 'release-group', 'recording')),
    CONSTRAINT chk_league_cadence CHECK (cadence IN ('daily', 'weekly')),
    CONSTRAINT chk_league_promotion_spots CHECK (promotion_spots BETWEEN 1 AND 3),
    CONSTRAINT chk_league_moderation_status CHECK (moderation_status IN ('visible', 'hidden'))
);

CREATE INDEX idx_league_owner ON league (owner_id) WHERE owner_id IS NOT NULL;

CREATE TRIGGER trg_league_updated_at
    BEFORE UPDATE ON league
    FOR EACH ROW EXECUTE FUNCTION fn_touch_updated_at();

-- Temporadas. A lo sumo una en curso por liga; `ends_at` es el cierre de su última jornada.
CREATE TABLE league_season (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    league_id  UUID        NOT NULL REFERENCES league (id) ON DELETE CASCADE,
    number     SMALLINT    NOT NULL,
    status     TEXT        NOT NULL DEFAULT 'active',
    starts_at  TIMESTAMPTZ NOT NULL,
    ends_at    TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_league_season_number UNIQUE (league_id, number),
    CONSTRAINT chk_league_season_number CHECK (number >= 1),
    CONSTRAINT chk_league_season_status CHECK (status IN ('active', 'finished')),
    CONSTRAINT chk_league_season_window CHECK (starts_at < ends_at)
);

CREATE UNIQUE INDEX uq_league_season_active ON league_season (league_id) WHERE status = 'active';
-- Ligas en curso de una cuenta (límite de 3) y estante de Jugar.
CREATE INDEX idx_league_season_status ON league_season (status, league_id);

-- Divisiones de una temporada: nivel 1 = Primera.
CREATE TABLE league_division (
    id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    season_id UUID     NOT NULL REFERENCES league_season (id) ON DELETE CASCADE,
    level     SMALLINT NOT NULL,
    CONSTRAINT uq_league_division_level UNIQUE (season_id, level),
    CONSTRAINT chk_league_division_level CHECK (level BETWEEN 1 AND 4)
);

-- Participantes de una división, en su orden de alta (último desempate de la tabla). Un participante no se repite en
-- la temporada. Como duel, el catálogo no se borra por debajo de una liga.
CREATE TABLE league_entry (
    division_id      UUID     NOT NULL REFERENCES league_division (id) ON DELETE CASCADE,
    season_id        UUID     NOT NULL REFERENCES league_season (id) ON DELETE CASCADE,
    position         SMALLINT NOT NULL,
    artist_id        UUID REFERENCES artist (id) ON DELETE RESTRICT,
    release_group_id UUID REFERENCES release_group (id) ON DELETE RESTRICT,
    recording_id     UUID REFERENCES recording (id) ON DELETE RESTRICT,
    ref              UUID GENERATED ALWAYS AS (COALESCE(artist_id, release_group_id, recording_id)) STORED,
    PRIMARY KEY (division_id, position),
    CONSTRAINT uq_league_entry_ref UNIQUE (season_id, ref),
    CONSTRAINT chk_league_entry_single CHECK (num_nonnulls(artist_id, release_group_id, recording_id) = 1),
    CONSTRAINT chk_league_entry_position CHECK (position BETWEEN 0 AND 19)
);

-- Ligas en las que aparece una entidad.
CREATE INDEX idx_league_entry_ref ON league_entry (ref);

-- Partidos: uno por duelo de liga. Al cerrar, votos y puntos quedan congelados. Los puntos siguen la regla T7: igualdad
-- (también 0–0) 1 y 1; el ganador con 55 % o más 3 y 0; con menos de 55 %, 2 y 1 (20·v ≥ 11·total ⇔ v/total ≥ 0,55).
CREATE TABLE league_match (
    duel_id     UUID PRIMARY KEY REFERENCES duel (id) ON DELETE RESTRICT,
    division_id UUID     NOT NULL REFERENCES league_division (id) ON DELETE CASCADE,
    matchday    SMALLINT NOT NULL,
    votes_a     INTEGER,
    votes_b     INTEGER,
    points_a    SMALLINT,
    points_b    SMALLINT,
    closed_at   TIMESTAMPTZ,
    CONSTRAINT chk_league_match_matchday CHECK (matchday BETWEEN 1 AND 20),
    CONSTRAINT chk_league_match_result CHECK (
        (closed_at IS NULL AND votes_a IS NULL AND votes_b IS NULL AND points_a IS NULL AND points_b IS NULL)
        OR (
            closed_at IS NOT NULL AND votes_a IS NOT NULL AND votes_b IS NOT NULL
            AND points_a IS NOT NULL AND points_b IS NOT NULL AND votes_a >= 0 AND votes_b >= 0
            AND (
                (votes_a = votes_b AND points_a = 1 AND points_b = 1)
                OR (votes_a > votes_b AND 20 * votes_a >= 11 * (votes_a + votes_b) AND points_a = 3 AND points_b = 0)
                OR (votes_a > votes_b AND 20 * votes_a < 11 * (votes_a + votes_b) AND points_a = 2 AND points_b = 1)
                OR (votes_b > votes_a AND 20 * votes_b >= 11 * (votes_a + votes_b) AND points_a = 0 AND points_b = 3)
                OR (votes_b > votes_a AND 20 * votes_b < 11 * (votes_a + votes_b) AND points_a = 1 AND points_b = 2)
            )
        )
    )
);

CREATE INDEX idx_league_match_division ON league_match (division_id, matchday);
-- Partidos sin cerrar (cierre perezoso).
CREATE INDEX idx_league_match_open ON league_match (division_id) WHERE closed_at IS NULL;

-- Moderación: la liga como objetivo de una acción.
ALTER TABLE moderation_action
    DROP CONSTRAINT moderation_action_target_check,
    ADD COLUMN league_id UUID REFERENCES league (id) ON DELETE SET NULL,
    ADD CONSTRAINT moderation_action_target_check
        CHECK (num_nonnulls(comment_id, review_id, list_id, restriction_id, user_id, concert_id, league_id) <= 1);

-- Compartir: la liga como tipo de objeto.
ALTER TABLE share_event DROP CONSTRAINT chk_share_event_target_kind;

ALTER TABLE share_event ADD CONSTRAINT chk_share_event_target_kind CHECK (target_kind IN (
    'album', 'song', 'artist', 'genre', 'awards', 'award', 'ceremony',
    'halls', 'hall', 'hall_class', 'collections', 'collection', 'profile',
    'review', 'comment', 'list', 'camino', 'user_collection', 'fingerprint',
    'rating', 'listen', 'top', 'discography', 'tier', 'year', 'duel', 'bracket', 'tournament', 'league'
));
