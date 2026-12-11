-- =====================================================================
-- 0114 — Torneo como agregado de cuadros personales (openspec add-tournaments-phase2; ADR 0083)
--
-- Un torneo es un conjunto fijo de participantes con la siembra del cuadro que lo originó. Cada cuadro
-- (user_list kind = 'bracket') pertenece a uno; "Arma la tuya" crea otro cuadro en el mismo torneo, a lo sumo uno por
-- cuenta. Las elecciones hechas a mano (bracket_pick.automatic = false) son las preferencias por pares del resultado de
-- la comunidad; no se guardan aparte: se derivan de los cuadros al recalcular.
--
-- Recalcular sin perder cambios: cualquier cambio en lo que cuenta (elecciones, cuadro borrado u ocultado por
-- moderación, cuenta desactivada o reactivada) sube `tournament.change_version` por trigger, en la misma transacción. El
-- recálculo guarda la versión que leyó en `computed_version`; el resultado está viejo si change_version > computed_version.
-- =====================================================================

CREATE TABLE tournament (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    entity_type      TEXT        NOT NULL,
    size             SMALLINT    NOT NULL,
    -- El cuadro que lo creó: da el título mientras sea público y visible. Si se borra, el torneo sigue.
    origin_list_id   UUID        REFERENCES user_list (id) ON DELETE SET NULL,
    change_version   BIGINT      NOT NULL DEFAULT 1,
    computed_version BIGINT      NOT NULL DEFAULT 0,
    computed_at      TIMESTAMPTZ,
    -- Resultado guardado del último recálculo (spec tournaments).
    plays            INTEGER     NOT NULL DEFAULT 0,
    champion_seed    SMALLINT,
    finalist_seed    SMALLINT,
    -- Cruces del cuadro de la comunidad: [{ round, slot, a, b, winner, directVotes, basis }] con siembras.
    result           JSONB,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_tournament_entity_type CHECK (entity_type IN ('artist', 'release-group', 'recording')),
    CONSTRAINT chk_tournament_size CHECK (size IN (4, 8, 16, 32, 64)),
    CONSTRAINT chk_tournament_plays CHECK (plays >= 0),
    CONSTRAINT chk_tournament_champion CHECK (champion_seed IS NULL OR champion_seed BETWEEN 1 AND size),
    CONSTRAINT chk_tournament_finalist CHECK (finalist_seed IS NULL OR finalist_seed BETWEEN 1 AND size)
);

CREATE INDEX idx_tournament_origin ON tournament (origin_list_id) WHERE origin_list_id IS NOT NULL;

-- Participantes con su siembra de origen (1 = favorito). Como duel, el catálogo no se borra por debajo de un torneo.
CREATE TABLE tournament_entry (
    tournament_id    UUID     NOT NULL REFERENCES tournament (id) ON DELETE CASCADE,
    seed             SMALLINT NOT NULL,
    artist_id        UUID REFERENCES artist (id) ON DELETE RESTRICT,
    release_group_id UUID REFERENCES release_group (id) ON DELETE RESTRICT,
    recording_id     UUID REFERENCES recording (id) ON DELETE RESTRICT,
    ref              UUID GENERATED ALWAYS AS (COALESCE(artist_id, release_group_id, recording_id)) STORED,
    PRIMARY KEY (tournament_id, seed),
    CONSTRAINT uq_tournament_entry_ref UNIQUE (tournament_id, ref),
    CONSTRAINT chk_tournament_entry_single CHECK (num_nonnulls(artist_id, release_group_id, recording_id) = 1),
    CONSTRAINT chk_tournament_entry_seed CHECK (seed BETWEEN 1 AND 64)
);

-- Torneos en los que aparece una entidad (sección "Torneos" del catálogo).
CREATE INDEX idx_tournament_entry_ref ON tournament_entry (ref);

ALTER TABLE user_list ADD COLUMN tournament_id UUID REFERENCES tournament (id) ON DELETE RESTRICT;

-- Las elecciones de la fase 1 no se sabe si fueron automáticas: no cuentan (spec tournaments). Después, sin default:
-- el servicio siempre lo escribe.
ALTER TABLE bracket_pick ADD COLUMN automatic BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE bracket_pick ALTER COLUMN automatic DROP DEFAULT;

-- Backfill: un torneo por cuadro existente, con sus participantes y su siembra. Sin tocar `updated_at` de los cuadros.
ALTER TABLE user_list DISABLE TRIGGER trg_user_list_updated_at;

WITH created AS (
    INSERT INTO tournament (entity_type, size, origin_list_id)
    SELECT entity_type, substring(lamina_format FROM 2)::smallint, id
    FROM user_list
    WHERE kind = 'bracket'
    RETURNING id, origin_list_id
)
UPDATE user_list SET tournament_id = created.id
FROM created
WHERE user_list.id = created.origin_list_id;

INSERT INTO tournament_entry (tournament_id, seed, artist_id, release_group_id, recording_id)
SELECT l.tournament_id,
       row_number() OVER (PARTITION BY i.list_id ORDER BY i.position, i.id),
       i.artist_id, i.release_group_id, i.recording_id
FROM user_list_item i
JOIN user_list l ON l.id = i.list_id
WHERE l.kind = 'bracket';

ALTER TABLE user_list ENABLE TRIGGER trg_user_list_updated_at;

-- Todo cuadro tiene torneo, y nada más lo tiene. A lo sumo un cuadro por cuenta y torneo.
ALTER TABLE user_list ADD CONSTRAINT chk_user_list_tournament CHECK ((kind = 'bracket') = (tournament_id IS NOT NULL));
ALTER TABLE user_list ADD CONSTRAINT uq_user_list_owner_tournament UNIQUE (owner_id, tournament_id);
CREATE INDEX idx_user_list_tournament ON user_list (tournament_id) WHERE tournament_id IS NOT NULL;

-- ---------------------------------------------------------------------
-- Marca de resultado viejo, en la misma transacción que el cambio.
-- ---------------------------------------------------------------------

CREATE OR REPLACE FUNCTION fn_tournament_touch(target UUID) RETURNS void AS $$
BEGIN
    IF target IS NOT NULL THEN
        UPDATE tournament SET change_version = change_version + 1 WHERE id = target;
    END IF;
END;
$$ LANGUAGE plpgsql;

-- Elecciones: al borrar el cuadro en cascada la fila del cuadro ya no está; lo cubre el trigger de user_list.
CREATE OR REPLACE FUNCTION fn_bracket_pick_touch_tournament() RETURNS trigger AS $$
BEGIN
    PERFORM fn_tournament_touch((SELECT tournament_id FROM user_list WHERE id = COALESCE(NEW.list_id, OLD.list_id)));
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_bracket_pick_touch_tournament
    AFTER INSERT OR UPDATE OR DELETE ON bracket_pick
    FOR EACH ROW EXECUTE FUNCTION fn_bracket_pick_touch_tournament();

CREATE OR REPLACE FUNCTION fn_user_list_touch_tournament() RETURNS trigger AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        PERFORM fn_tournament_touch(OLD.tournament_id);
    ELSIF NEW.moderation_status IS DISTINCT FROM OLD.moderation_status THEN
        PERFORM fn_tournament_touch(NEW.tournament_id);
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_user_list_touch_tournament
    AFTER UPDATE OF moderation_status OR DELETE ON user_list
    FOR EACH ROW WHEN (OLD.tournament_id IS NOT NULL)
    EXECUTE FUNCTION fn_user_list_touch_tournament();

CREATE OR REPLACE FUNCTION fn_app_user_touch_tournaments() RETURNS trigger AS $$
BEGIN
    UPDATE tournament SET change_version = change_version + 1
    WHERE id IN (SELECT tournament_id FROM user_list WHERE owner_id = NEW.id AND tournament_id IS NOT NULL);
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_app_user_touch_tournaments
    AFTER UPDATE OF deactivated_at ON app_user
    FOR EACH ROW WHEN (NEW.deactivated_at IS DISTINCT FROM OLD.deactivated_at)
    EXECUTE FUNCTION fn_app_user_touch_tournaments();

-- Compartir: el torneo como tipo de objeto.
ALTER TABLE share_event DROP CONSTRAINT chk_share_event_target_kind;

ALTER TABLE share_event ADD CONSTRAINT chk_share_event_target_kind CHECK (target_kind IN (
    'album', 'song', 'artist', 'genre', 'awards', 'award', 'ceremony',
    'halls', 'hall', 'hall_class', 'collections', 'collection', 'profile',
    'review', 'comment', 'list', 'camino', 'user_collection', 'fingerprint',
    'rating', 'listen', 'top', 'discography', 'tier', 'year', 'duel', 'bracket', 'tournament'
));
