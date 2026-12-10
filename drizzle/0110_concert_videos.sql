-- =====================================================================
-- 0110_concert_videos.sql
-- Videos de concierto como discos y enlaces de "Dónde verlo" (openspec: add-concert-videos-phase1,
-- ADR 0080).
--
-- Aditiva salvo cuatro CHECK, el único de reportes abiertos y el CHECK de acciones de curación, que
-- se rehacen (mismo nombre, regla más amplia): ninguna fila existente los viola. Sin backfill:
-- `has_video` NULL = desconocido (nunca se rellena con un valor que no se verificó) y el resto nace vacío.
--
-- Todos los `IN (...)` y comparaciones sobre columnas que admiten nulo van con `IS NOT NULL` o
-- `IS DISTINCT FROM`: un CHECK que evalúa NULL se acepta (ver 0094).
-- =====================================================================

-- Marca de video del disco: true = alguna edición oficial (o la representativa) incluye un medio de
-- video; false = ediciones sincronizadas y ninguna lo incluye; NULL = desconocido.
ALTER TABLE release_group
    ADD COLUMN has_video BOOLEAN;

-- Vigencia de la búsqueda de ediciones de video del artista (NULL = nunca hecha; 30 días).
ALTER TABLE artist
    ADD COLUMN videos_synced_at TIMESTAMPTZ;

-- Enlaces de "Dónde verlo" de un video de concierto.
CREATE TABLE watch_link (
    id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    release_group_id   UUID NOT NULL REFERENCES release_group (id) ON DELETE CASCADE,
    provider           TEXT NOT NULL,
    offer_kind         TEXT NOT NULL,
    url                TEXT NOT NULL,
    -- De dónde salió: la relación de URL de MusicBrainz, quien cura, o una sugerencia aprobada.
    source             TEXT NOT NULL,
    release_edition_id UUID REFERENCES release_edition (id) ON DELETE SET NULL,
    -- Retirarlo es marcarlo: un enlace de MusicBrainz oculto no vuelve aunque la fuente lo repita.
    hidden_at          TIMESTAMPTZ,
    created_by         UUID REFERENCES app_user (id) ON DELETE SET NULL,
    created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_watch_link_url UNIQUE (release_group_id, url),
    CONSTRAINT chk_watch_link_provider CHECK (provider IN (
        'youtube', 'stingray_qello', 'nugs', 'veeps', 'prime_video', 'amazon', 'bandcamp', 'official'
    )),
    CONSTRAINT chk_watch_link_offer_kind CHECK (offer_kind IN ('free', 'subscription', 'transactional', 'physical')),
    CONSTRAINT chk_watch_link_source CHECK (source IN ('musicbrainz', 'curator', 'community')),
    CONSTRAINT chk_watch_link_url CHECK (url ~ '^https://' AND char_length(url) <= 500)
);

CREATE INDEX idx_watch_link_release_group ON watch_link (release_group_id) WHERE hidden_at IS NULL;

CREATE TRIGGER trg_watch_link_updated_at
    BEFORE UPDATE ON watch_link
    FOR EACH ROW EXECUTE FUNCTION fn_touch_updated_at();

-- Clics salientes por enlace y día. Sin usuario, IP, agente ni cookie: solo el total.
CREATE TABLE watch_link_click_daily (
    watch_link_id UUID NOT NULL REFERENCES watch_link (id) ON DELETE CASCADE,
    day           DATE NOT NULL,
    clicks        INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (watch_link_id, day),
    CONSTRAINT chk_watch_link_click_daily_clicks CHECK (clicks >= 0)
);

-- La sugerencia de un enlace es un reporte de datos más, siempre sobre un disco. `source_url` guarda
-- el enlace sugerido, ya normalizado.
ALTER TABLE catalog_report
    DROP CONSTRAINT chk_catalog_report_kind,
    DROP CONSTRAINT chk_catalog_report_target,
    DROP CONSTRAINT chk_catalog_report_data,
    DROP CONSTRAINT chk_catalog_report_resolution;

ALTER TABLE catalog_report
    ADD CONSTRAINT chk_catalog_report_kind CHECK (kind IN (
        'wrong_data', 'missing_info', 'missing_release', 'missing_artist', 'duplicate_or_misattributed',
        'photo_suggestion', 'watch_link_suggestion'
    )),
    -- Igual que en 0106, más la sugerencia de enlace (solo un disco).
    ADD CONSTRAINT chk_catalog_report_target CHECK (
        (
            kind IN ('wrong_data', 'missing_info', 'duplicate_or_misattributed')
            AND num_nonnulls(artist_id, release_group_id, recording_id) = 1
        )
        OR (
            kind IN ('missing_release', 'photo_suggestion')
            AND artist_id IS NOT NULL
            AND release_group_id IS NULL
            AND recording_id IS NULL
        )
        OR (
            kind = 'missing_artist'
            AND num_nonnulls(artist_id, release_group_id, recording_id) = 0
        )
        OR (
            kind = 'watch_link_suggestion'
            AND release_group_id IS NOT NULL
            AND artist_id IS NULL
            AND recording_id IS NULL
        )
    ),
    -- Igual que en 0106, más la sugerencia de enlace (el enlace y un detalle opcional).
    ADD CONSTRAINT chk_catalog_report_data CHECK (
        (
            kind IN ('wrong_data', 'missing_info')
            AND field IS NOT NULL
            AND details IS NOT NULL
            AND num_nonnulls(proposed_name, proposed_release_type, proposed_year) = 0
        )
        OR (
            kind = 'duplicate_or_misattributed'
            AND details IS NOT NULL
            AND field IS NULL
            AND num_nonnulls(proposed_name, proposed_release_type, proposed_year) = 0
        )
        OR (
            kind = 'missing_release'
            AND proposed_name IS NOT NULL
            AND proposed_release_type IS NOT NULL
            AND source_url IS NOT NULL
            AND field IS NULL
        )
        OR (
            kind = 'missing_artist'
            AND proposed_name IS NOT NULL
            AND source_url IS NOT NULL
            AND field IS NULL
            AND num_nonnulls(proposed_release_type, proposed_year) = 0
        )
        OR (
            kind = 'photo_suggestion'
            AND field IS NULL
            AND source_url IS NULL
            AND num_nonnulls(proposed_name, proposed_release_type, proposed_year) = 0
        )
        OR (
            kind = 'watch_link_suggestion'
            AND field IS NULL
            AND source_url IS NOT NULL
            AND num_nonnulls(proposed_name, proposed_release_type, proposed_year) = 0
        )
    ),
    -- Igual que en 0108, más `link_published` (resuelto) y `not_an_official_source` (rechazado).
    ADD CONSTRAINT chk_catalog_report_resolution CHECK (
        (
            status IN ('pending', 'on_hold')
            AND resolution_code IS NULL
            AND resolved_at IS NULL
            AND resolved_by IS NULL
            AND duplicate_of_id IS NULL
        )
        OR (
            status = 'resolved'
            AND resolution_code IS NOT NULL
            AND resolution_code IN (
                'corrected', 'already_available', 'added_manually', 'photo_applied', 'corrected_here',
                'link_published'
            )
            AND resolved_at IS NOT NULL
            AND duplicate_of_id IS NULL
        )
        OR (
            status = 'rejected'
            AND resolution_code IS NOT NULL
            AND resolution_code IN ('no_evidence', 'not_an_error', 'not_supported', 'not_an_official_source')
            AND curator_note IS NOT NULL
            AND resolved_at IS NOT NULL
            AND duplicate_of_id IS NULL
        )
        OR (
            status = 'duplicate'
            AND resolution_code IS NULL
            AND resolved_at IS NOT NULL
            AND (duplicate_of_id IS NULL OR duplicate_of_id <> id)
        )
    ),
    -- Los códigos nuevos son solo de una sugerencia de enlace, y esta no se cierra como `corrected`.
    ADD CONSTRAINT chk_catalog_report_link_codes CHECK (
        (resolution_code IS DISTINCT FROM 'link_published' OR kind = 'watch_link_suggestion')
        AND (resolution_code IS DISTINCT FROM 'not_an_official_source' OR kind = 'watch_link_suggestion')
        AND (resolution_code IS DISTINCT FROM 'corrected' OR kind <> 'watch_link_suggestion')
    );

-- El único de abiertos suma el enlace sugerido: dos enlaces distintos del mismo disco son dos sugerencias
-- (el resto de los tipos conserva la clave de 0106).
DROP INDEX uq_catalog_report_open;

CREATE UNIQUE INDEX uq_catalog_report_open ON catalog_report (
    reporter_id,
    kind,
    (coalesce(artist_id, release_group_id, recording_id, '00000000-0000-0000-0000-000000000000'::uuid)),
    (coalesce(field, '')),
    (coalesce(search_key(proposed_name), '')),
    (coalesce(proposed_photo_file, '')),
    (CASE WHEN kind = 'watch_link_suggestion' THEN coalesce(source_url, '') ELSE '' END)
) WHERE status IN ('pending', 'on_hold');

ALTER TABLE catalog_curation_action
    DROP CONSTRAINT chk_catalog_curation_action;

ALTER TABLE catalog_curation_action
    ADD CONSTRAINT chk_catalog_curation_action CHECK (action IN (
        'refresh_artist',
        'refresh_release_group',
        'status_change',
        'create_manual_release',
        'edit_manual_release',
        'hide_manual_release',
        'show_manual_release',
        'delete_manual_release',
        'link_manual_release',
        'dismiss_link_candidate',
        'apply_artist_photo',
        'revert_artist_photo',
        'apply_correction',
        'keep_correction',
        'remove_correction',
        'add_watch_link',
        'hide_watch_link',
        'remove_watch_link'
    ));
