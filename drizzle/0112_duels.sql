-- =====================================================================
-- 0112_duels.sql
-- Enfrentamientos directos (duelos) y sus votos; comentarios con el duelo como objeto
-- (openspec: add-tournaments-phase1, ADR 0082).
--
-- Aditiva salvo dos CHECK que se rehacen con una regla más amplia (mismo nombre): ninguna fila
-- existente los viola. Sin backfill: las tablas nacen vacías y `comment.duel_id` nace NULL.
--
-- Todos los `IN (...)` sobre columnas que admiten nulo van con `IS NOT NULL` (ver 0094).
-- =====================================================================

-- Un duelo entre dos entidades del mismo tipo. Cada lado es un arco exclusivo de FKs al catálogo.
-- El par no tiene orden: `a_ref < b_ref` fija la forma canónica y el índice único impide el duplicado.
CREATE TABLE duel (
    id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    entity_type        TEXT NOT NULL,
    a_artist_id        UUID REFERENCES artist (id) ON DELETE RESTRICT,
    a_release_group_id UUID REFERENCES release_group (id) ON DELETE RESTRICT,
    a_recording_id     UUID REFERENCES recording (id) ON DELETE RESTRICT,
    b_artist_id        UUID REFERENCES artist (id) ON DELETE RESTRICT,
    b_release_group_id UUID REFERENCES release_group (id) ON DELETE RESTRICT,
    b_recording_id     UUID REFERENCES recording (id) ON DELETE RESTRICT,
    a_ref              UUID GENERATED ALWAYS AS (COALESCE(a_artist_id, a_release_group_id, a_recording_id)) STORED,
    b_ref              UUID GENERATED ALWAYS AS (COALESCE(b_artist_id, b_release_group_id, b_recording_id)) STORED,
    created_by         UUID REFERENCES app_user (id) ON DELETE SET NULL,
    created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_duel_entity_type CHECK (entity_type IN ('artist', 'release-group', 'recording')),
    CONSTRAINT chk_duel_a_single CHECK (num_nonnulls(a_artist_id, a_release_group_id, a_recording_id) = 1),
    CONSTRAINT chk_duel_b_single CHECK (num_nonnulls(b_artist_id, b_release_group_id, b_recording_id) = 1),
    -- El lado lleno corresponde al tipo del duelo.
    CONSTRAINT chk_duel_sides_match_type CHECK (
        (entity_type = 'artist' AND a_artist_id IS NOT NULL AND b_artist_id IS NOT NULL)
        OR (entity_type = 'release-group' AND a_release_group_id IS NOT NULL AND b_release_group_id IS NOT NULL)
        OR (entity_type = 'recording' AND a_recording_id IS NOT NULL AND b_recording_id IS NOT NULL)
    ),
    CONSTRAINT chk_duel_canonical_pair CHECK (a_ref < b_ref),
    CONSTRAINT uq_duel_pair UNIQUE (entity_type, a_ref, b_ref)
);

-- Duelos en los que aparece una entidad, por cualquiera de los dos lados (fase 2: secciones del catálogo).
CREATE INDEX idx_duel_a_ref ON duel (a_ref);
CREATE INDEX idx_duel_b_ref ON duel (b_ref);
CREATE INDEX idx_duel_created_by ON duel (created_by) WHERE created_by IS NOT NULL;

CREATE TRIGGER trg_duel_updated_at
    BEFORE UPDATE ON duel
    FOR EACH ROW EXECUTE FUNCTION fn_touch_updated_at();

-- Un voto por cuenta y duelo; cambiar el voto actualiza la fila, retirarlo la borra.
CREATE TABLE duel_vote (
    duel_id    UUID NOT NULL REFERENCES duel (id) ON DELETE CASCADE,
    user_id    UUID NOT NULL REFERENCES app_user (id) ON DELETE CASCADE,
    side       TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (duel_id, user_id),
    CONSTRAINT chk_duel_vote_side CHECK (side IN ('a', 'b'))
);

CREATE INDEX idx_duel_vote_user ON duel_vote (user_id);

CREATE TRIGGER trg_duel_vote_updated_at
    BEFORE UPDATE ON duel_vote
    FOR EACH ROW EXECUTE FUNCTION fn_touch_updated_at();

-- Comentarios: el duelo entra en el arco exclusivo del objetivo. Sin temas (los temas son solo de artista).
ALTER TABLE comment ADD COLUMN duel_id UUID REFERENCES duel (id) ON DELETE RESTRICT;

-- 0000 creó este CHECK sin nombre (Postgres lo llamó `comment_check`); schema.ts ya lo llamaba
-- `chk_comment_single_target`. Se borra con cualquiera de los dos nombres y se recrea con el de schema.ts.
ALTER TABLE comment DROP CONSTRAINT IF EXISTS comment_check;
ALTER TABLE comment DROP CONSTRAINT IF EXISTS chk_comment_single_target;
ALTER TABLE comment ADD CONSTRAINT chk_comment_single_target
    CHECK (num_nonnulls(artist_id, release_group_id, recording_id, duel_id) = 1);

CREATE INDEX idx_comment_duel ON comment (duel_id) WHERE duel_id IS NOT NULL;

-- Compartir: el duelo como tipo de objeto.
ALTER TABLE share_event DROP CONSTRAINT chk_share_event_target_kind;

ALTER TABLE share_event ADD CONSTRAINT chk_share_event_target_kind CHECK (target_kind IN (
    'album', 'song', 'artist', 'genre', 'awards', 'award', 'ceremony',
    'halls', 'hall', 'hall_class', 'collections', 'collection', 'profile',
    'review', 'comment', 'list', 'camino', 'user_collection', 'fingerprint',
    'rating', 'listen', 'top', 'discography', 'tier', 'year', 'duel'
));
