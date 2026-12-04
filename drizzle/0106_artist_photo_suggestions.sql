-- =====================================================================
-- 0106_artist_photo_suggestions.sql
-- Sugerencias de foto de artista por enlace a Wikimedia Commons y foto elegida por
-- quien cura (openspec: add-artist-photo-suggestions, ADR 0069).
--
-- Aditiva salvo tres CHECK y el único de reportes abiertos, que se rehacen (mismo
-- nombre, regla más amplia): ninguna fila existente los viola. Sin backfill: la foto
-- de todo artista existente viene de Wikidata.
--
-- Todos los `IN (...)` y comparaciones sobre columnas que admiten nulo van con
-- `IS NOT NULL` o `IS DISTINCT FROM`: un CHECK que evalúa NULL se acepta (ver 0094).
-- =====================================================================

-- De dónde sale la foto: `wikidata` (P18, la actualiza la sincronización) o `curated`
-- (la elegida por quien cura, que la sincronización solo reverifica).
ALTER TABLE artist
    ADD COLUMN photo_origin TEXT NOT NULL DEFAULT 'wikidata';

ALTER TABLE artist
    ADD CONSTRAINT chk_artist_photo_origin CHECK (photo_origin IN ('wikidata', 'curated')),
    -- Una foto elegida siempre existe; con `chk_artist_photo_credit`, además lleva crédito.
    ADD CONSTRAINT chk_artist_photo_curated CHECK (photo_origin <> 'curated' OR photo_file IS NOT NULL);

-- La sugerencia es un reporte de datos más. `proposed_photo` es la copia de lo leído en
-- Commons al enviarla (miniatura, autor, licencia y enlaces) para pintar la cola.
ALTER TABLE catalog_report
    ADD COLUMN proposed_photo_file TEXT,
    ADD COLUMN proposed_photo      JSONB;

ALTER TABLE catalog_report
    ADD CONSTRAINT chk_catalog_report_photo CHECK (
        (kind = 'photo_suggestion') = (proposed_photo_file IS NOT NULL)
        AND (kind = 'photo_suggestion') = (proposed_photo IS NOT NULL)
    ),
    ADD CONSTRAINT chk_catalog_report_photo_file CHECK (
        proposed_photo_file IS NULL OR char_length(proposed_photo_file) BETWEEN 1 AND 255
    ),
    ADD CONSTRAINT chk_catalog_report_photo_data CHECK (
        proposed_photo IS NULL OR jsonb_typeof(proposed_photo) = 'object'
    ),
    -- `photo_applied` es solo de una sugerencia, y una sugerencia no se cierra como `corrected`.
    ADD CONSTRAINT chk_catalog_report_photo_applied CHECK (
        resolution_code IS DISTINCT FROM 'photo_applied' OR kind = 'photo_suggestion'
    ),
    ADD CONSTRAINT chk_catalog_report_photo_not_corrected CHECK (
        resolution_code IS DISTINCT FROM 'corrected' OR kind <> 'photo_suggestion'
    );

ALTER TABLE catalog_report
    DROP CONSTRAINT chk_catalog_report_kind,
    DROP CONSTRAINT chk_catalog_report_target,
    DROP CONSTRAINT chk_catalog_report_data,
    DROP CONSTRAINT chk_catalog_report_resolution;

ALTER TABLE catalog_report
    ADD CONSTRAINT chk_catalog_report_kind CHECK (kind IN (
        'wrong_data', 'missing_info', 'missing_release', 'missing_artist', 'duplicate_or_misattributed',
        'photo_suggestion'
    )),
    -- Igual que en 0101, más la sugerencia de foto (siempre sobre un artista).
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
    ),
    -- Igual que en 0101, más la sugerencia de foto (solo detalle opcional).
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
    ),
    -- Igual que en 0104, más el código `photo_applied`.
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
            AND resolution_code IN ('corrected', 'already_available', 'added_manually', 'photo_applied')
            AND resolved_at IS NOT NULL
            AND duplicate_of_id IS NULL
        )
        OR (
            status = 'rejected'
            AND resolution_code IS NOT NULL
            AND resolution_code IN ('no_evidence', 'not_an_error', 'not_supported')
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
    );

-- El único de abiertos suma el archivo: dos fotos distintas del mismo artista son dos sugerencias.
DROP INDEX uq_catalog_report_open;

CREATE UNIQUE INDEX uq_catalog_report_open ON catalog_report (
    reporter_id,
    kind,
    (coalesce(artist_id, release_group_id, recording_id, '00000000-0000-0000-0000-000000000000'::uuid)),
    (coalesce(field, '')),
    (coalesce(search_key(proposed_name), '')),
    (coalesce(proposed_photo_file, ''))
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
        'revert_artist_photo'
    ));
