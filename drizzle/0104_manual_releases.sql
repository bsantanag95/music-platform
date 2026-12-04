-- =====================================================================
-- 0104_manual_releases.sql
-- Discos cargados a mano por quien cura el catálogo y su vinculación con
-- MusicBrainz (openspec: add-manual-releases, ADR 0065).
--
-- Aditiva salvo dos CHECK que se rehacen (mismo nombre, regla más amplia): ninguna
-- fila existente los viola. Sin backfill: lo existente queda como `musicbrainz`.
--
-- Quién cargó un disco no va en `release_group` (la API del álbum devuelve la fila):
-- queda en `catalog_curation_action`.
-- =====================================================================

ALTER TABLE release_group
    ADD COLUMN origin     TEXT NOT NULL DEFAULT 'musicbrainz',
    ADD COLUMN source_url TEXT;

ALTER TABLE release_group
    ADD CONSTRAINT chk_release_group_origin CHECK (origin IN ('musicbrainz', 'manual')),
    -- `IS NOT NULL` explícito: un CHECK que evalúa NULL se acepta (ver 0094).
    ADD CONSTRAINT chk_release_group_manual CHECK (
        origin <> 'manual' OR (mbid IS NULL AND source_url IS NOT NULL)
    ),
    ADD CONSTRAINT chk_release_group_source_url CHECK (
        source_url IS NULL OR (char_length(source_url) <= 500 AND source_url ~* '^https?://')
    );

CREATE INDEX idx_release_group_manual ON release_group (title, id) WHERE origin = 'manual';

-- "No es el mismo": una coincidencia descartada no vuelve a mostrarse.
CREATE TABLE catalog_link_dismissal (
    id                         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    manual_release_group_id    UUID NOT NULL REFERENCES release_group (id) ON DELETE CASCADE,
    candidate_release_group_id UUID NOT NULL REFERENCES release_group (id) ON DELETE CASCADE,
    dismissed_by               UUID REFERENCES app_user (id) ON DELETE SET NULL,
    created_at                 TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_catalog_link_dismissal UNIQUE (manual_release_group_id, candidate_release_group_id),
    CONSTRAINT chk_catalog_link_dismissal_pair CHECK (manual_release_group_id <> candidate_release_group_id)
);

CREATE INDEX idx_catalog_link_dismissal_candidate ON catalog_link_dismissal (candidate_release_group_id);
CREATE INDEX idx_catalog_link_dismissal_by ON catalog_link_dismissal (dismissed_by) WHERE dismissed_by IS NOT NULL;

-- Un disco que faltaba puede resolverse agregándolo a mano; el reporte guarda cuál.
ALTER TABLE catalog_report
    ADD COLUMN result_release_group_id UUID REFERENCES release_group (id) ON DELETE SET NULL;

CREATE INDEX idx_catalog_report_result ON catalog_report (result_release_group_id)
    WHERE result_release_group_id IS NOT NULL;

ALTER TABLE catalog_report
    ADD CONSTRAINT chk_catalog_report_result CHECK (
        result_release_group_id IS NULL OR status = 'resolved'
    ),
    ADD CONSTRAINT chk_catalog_report_added_manually CHECK (
        resolution_code IS DISTINCT FROM 'added_manually' OR kind = 'missing_release'
    );

ALTER TABLE catalog_report
    DROP CONSTRAINT chk_catalog_report_resolution;

-- Igual que en 0101, más el código `added_manually`.
ALTER TABLE catalog_report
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
            AND resolution_code IN ('corrected', 'already_available', 'added_manually')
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
        'dismiss_link_candidate'
    ));
