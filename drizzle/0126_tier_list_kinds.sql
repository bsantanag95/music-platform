-- 0126_tier_list_kinds.sql
-- Tier lists de artistas, de músicos de un instrumento y personalizadas (openspec: add-tier-list-kinds).
--
-- - Artistas: entity_type = 'artist' (ya admitido por chk_user_list_entity_type).
-- - Músicos: entity_type = 'artist' con user_list.tier_instrument, como tournament.instrument (0120, ADR 0090).
-- - Personalizada: entity_type = 'custom', solo para kind = 'tier'. Sus elementos viven en tier_custom_item, cada uno de una
--   sola lista, y user_list_item lo referencia como cuarto objetivo.
-- - content_report y moderation_action admiten un elemento propio (nombre, texto o imagen subida), como listen_link (0121).

ALTER TABLE user_list ADD COLUMN tier_instrument TEXT;
ALTER TABLE user_list ADD CONSTRAINT chk_user_list_tier_instrument
    CHECK (tier_instrument IS NULL OR (
        tier_instrument IN ('guitar', 'bass', 'drums', 'keyboards', 'vocals') AND kind = 'tier' AND entity_type = 'artist'
    ));

ALTER TABLE user_list DROP CONSTRAINT chk_user_list_entity_type;
ALTER TABLE user_list ADD CONSTRAINT chk_user_list_entity_type CHECK (
    entity_type IN ('artist', 'release-group', 'recording', 'custom')
);
ALTER TABLE user_list ADD CONSTRAINT chk_user_list_custom_tier CHECK (entity_type <> 'custom' OR kind = 'tier');
ALTER TABLE user_list DROP CONSTRAINT chk_user_list_tier_entity;
ALTER TABLE user_list ADD CONSTRAINT chk_user_list_tier_entity
    CHECK (kind <> 'tier' OR entity_type IN ('release-group', 'recording', 'artist', 'custom'));

CREATE TABLE tier_custom_item (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id        UUID NOT NULL REFERENCES app_user (id) ON DELETE CASCADE,
    name            TEXT NOT NULL,
    -- Texto solo para la imagen para compartir; NULL = automático (el nombre).
    image_title     TEXT,
    -- Imagen subida (image, ImageKind 'tier-item'), como app_user.avatar_image_id (0045); NULL = ficha de texto.
    image_id        UUID REFERENCES image (id) ON DELETE SET NULL,
    hidden_at       TIMESTAMPTZ,
    image_hidden_at TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_tier_custom_item_name CHECK (char_length(btrim(name)) BETWEEN 1 AND 80 AND name = btrim(name)),
    CONSTRAINT chk_tier_custom_item_image_title CHECK (
        image_title IS NULL OR (char_length(btrim(image_title)) BETWEEN 1 AND 40 AND image_title = btrim(image_title))
    )
);
CREATE INDEX idx_tier_custom_item_owner ON tier_custom_item (owner_id);
CREATE INDEX idx_tier_custom_item_image ON tier_custom_item (image_id) WHERE image_id IS NOT NULL;
CREATE TRIGGER trg_tier_custom_item_updated_at
    BEFORE UPDATE ON tier_custom_item
    FOR EACH ROW EXECUTE FUNCTION fn_touch_updated_at();

ALTER TABLE user_list_item
    ADD COLUMN custom_item_id UUID REFERENCES tier_custom_item (id) ON DELETE CASCADE,
    DROP CONSTRAINT user_list_item_check,
    ADD CONSTRAINT chk_user_list_item_target CHECK (num_nonnulls(artist_id, release_group_id, recording_id, custom_item_id) = 1);
-- Un elemento propio está en una sola lista (y una sola vez).
CREATE UNIQUE INDEX uq_user_list_item_custom_item ON user_list_item (custom_item_id) WHERE custom_item_id IS NOT NULL;

CREATE OR REPLACE FUNCTION trg_user_list_item_target_type()
RETURNS TRIGGER AS $$
DECLARE
    expected_type TEXT;
BEGIN
    SELECT entity_type INTO expected_type FROM user_list WHERE id = NEW.list_id;

    IF expected_type = 'artist' AND NEW.artist_id IS NULL THEN
        RAISE EXCEPTION 'user_list_item must reference an artist when list is artist-type';
    ELSIF expected_type = 'release-group' AND NEW.release_group_id IS NULL THEN
        RAISE EXCEPTION 'user_list_item must reference a release_group when list is release-group-type';
    ELSIF expected_type = 'recording' AND NEW.recording_id IS NULL THEN
        RAISE EXCEPTION 'user_list_item must reference a recording when list is recording-type';
    ELSIF expected_type = 'custom' AND NEW.custom_item_id IS NULL THEN
        RAISE EXCEPTION 'user_list_item must reference a custom item when list is custom-type';
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Quitar un elemento propio de su lista lo borra (no existe fuera de ella). Cubre también el borrado de la lista entera.
CREATE OR REPLACE FUNCTION trg_user_list_item_drop_custom()
RETURNS TRIGGER AS $$
BEGIN
    IF OLD.custom_item_id IS NOT NULL THEN
        DELETE FROM tier_custom_item WHERE id = OLD.custom_item_id;
    END IF;
    RETURN OLD;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER trg_user_list_item_drop_custom
    AFTER DELETE ON user_list_item
    FOR EACH ROW EXECUTE FUNCTION trg_user_list_item_drop_custom();

-- Tope de 50 elementos en una tier list (contando la bandeja), el mismo que valida el servicio.
CREATE OR REPLACE FUNCTION trg_user_list_item_tier_cap()
RETURNS TRIGGER AS $$
BEGIN
    IF (SELECT kind FROM user_list WHERE id = NEW.list_id) = 'tier'
       AND (SELECT count(*) FROM user_list_item WHERE list_id = NEW.list_id) >= 50 THEN
        RAISE EXCEPTION 'a tier list holds at most 50 items' USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER trg_user_list_item_tier_cap
    BEFORE INSERT ON user_list_item
    FOR EACH ROW EXECUTE FUNCTION trg_user_list_item_tier_cap();

ALTER TABLE content_report
    DROP CONSTRAINT content_report_target_check,
    ADD COLUMN tier_custom_item_id UUID REFERENCES tier_custom_item (id) ON DELETE CASCADE,
    ADD CONSTRAINT content_report_target_check
        CHECK (num_nonnulls(comment_id, review_id, user_id, concert_id, listen_link_id, tier_custom_item_id) = 1);
CREATE UNIQUE INDEX uq_content_report_open_tier_custom_item
    ON content_report (reporter_id, tier_custom_item_id)
    WHERE tier_custom_item_id IS NOT NULL AND status = 'pending';
CREATE INDEX idx_content_report_tier_custom_item ON content_report (tier_custom_item_id) WHERE tier_custom_item_id IS NOT NULL;

-- hide_image / restore_image: la moderación retira solo la imagen de un elemento propio (queda como ficha de texto).
ALTER TABLE moderation_action
    DROP CONSTRAINT moderation_action_action_check,
    ADD CONSTRAINT moderation_action_action_check CHECK (action IN (
        'hide', 'restore', 'report_resolve', 'report_dismiss', 'suspend_social', 'revoke_social', 'merge', 'hide_image', 'restore_image'
    )),
    DROP CONSTRAINT moderation_action_target_check,
    ADD COLUMN tier_custom_item_id UUID REFERENCES tier_custom_item (id) ON DELETE SET NULL,
    ADD CONSTRAINT moderation_action_target_check
        CHECK (num_nonnulls(comment_id, review_id, list_id, restriction_id, user_id, concert_id, league_id, live_tournament_id, listen_link_id, tier_custom_item_id) <= 1);
CREATE INDEX idx_moderation_action_tier_custom_item ON moderation_action (tier_custom_item_id) WHERE tier_custom_item_id IS NOT NULL;
