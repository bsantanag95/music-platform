-- =====================================================================
-- 0101_catalog_reports.sql
-- Reportes de datos del catálogo y su curación (openspec: add-catalog-data-reports,
-- ADR 0064).
--
-- Aditiva salvo los CHECK de `notification` que se rehacen (mismo nombre, regla más
-- amplia): ninguna fila existente los viola. Sin backfill.
--
-- Las claves foráneas hacia el catálogo son RESTRICT: un reporte es texto que
-- escribió una persona y no debe desaparecer en silencio al borrar una entidad (el
-- mismo criterio que la 0100 para el resto del contenido de la gente).
--
-- Todos los `IN (...)` sobre columnas que admiten nulo van precedidos de
-- `IS NOT NULL`: con un nulo el IN da NULL y el CHECK lo aceptaría (ver 0094).
-- =====================================================================

CREATE TABLE catalog_report (
    id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reporter_id           UUID NOT NULL REFERENCES app_user (id) ON DELETE CASCADE,
    kind                  TEXT NOT NULL,
    artist_id             UUID REFERENCES artist (id) ON DELETE RESTRICT,
    release_group_id      UUID REFERENCES release_group (id) ON DELETE RESTRICT,
    recording_id          UUID REFERENCES recording (id) ON DELETE RESTRICT,
    field                 TEXT,
    details               TEXT,
    source_url            TEXT,
    proposed_name         TEXT,
    proposed_release_type TEXT,
    proposed_year         SMALLINT,
    status                TEXT NOT NULL DEFAULT 'pending',
    resolution_code       TEXT,
    curator_note          TEXT,
    duplicate_of_id       UUID REFERENCES catalog_report (id) ON DELETE SET NULL,
    resolved_by           UUID REFERENCES app_user (id) ON DELETE SET NULL,
    resolved_at           TIMESTAMPTZ,
    created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at            TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT chk_catalog_report_kind CHECK (kind IN (
        'wrong_data', 'missing_info', 'missing_release', 'missing_artist', 'duplicate_or_misattributed'
    )),
    CONSTRAINT chk_catalog_report_status CHECK (status IN (
        'pending', 'on_hold', 'resolved', 'rejected', 'duplicate'
    )),
    -- Qué ficha lleva cada tipo.
    CONSTRAINT chk_catalog_report_target CHECK (
        (
            kind IN ('wrong_data', 'missing_info', 'duplicate_or_misattributed')
            AND num_nonnulls(artist_id, release_group_id, recording_id) = 1
        )
        OR (
            kind = 'missing_release'
            AND artist_id IS NOT NULL
            AND release_group_id IS NULL
            AND recording_id IS NULL
        )
        OR (
            kind = 'missing_artist'
            AND num_nonnulls(artist_id, release_group_id, recording_id) = 0
        )
    ),
    -- Qué datos exige y cuáles prohíbe cada tipo.
    CONSTRAINT chk_catalog_report_data CHECK (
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
    ),
    -- Lista cerrada de campos por tipo de ficha. Sin géneros: tienen sus votos.
    CONSTRAINT chk_catalog_report_field CHECK (
        field IS NULL
        OR (
            artist_id IS NOT NULL
            AND field IN ('name', 'dates_place', 'members', 'links', 'biography', 'photo', 'discography', 'other')
        )
        OR (
            release_group_id IS NOT NULL
            AND field IN ('title', 'type', 'date', 'artist_credit', 'tracklist', 'credits', 'editions', 'cover', 'other')
        )
        OR (
            recording_id IS NOT NULL
            AND field IN ('title', 'duration', 'credits', 'other')
        )
    ),
    CONSTRAINT chk_catalog_report_release_type CHECK (
        proposed_release_type IS NULL
        OR proposed_release_type IN ('album', 'ep', 'single', 'compilation', 'live', 'other')
    ),
    CONSTRAINT chk_catalog_report_year CHECK (proposed_year IS NULL OR proposed_year BETWEEN 1860 AND 2100),
    CONSTRAINT chk_catalog_report_details CHECK (details IS NULL OR char_length(details) BETWEEN 1 AND 1000),
    CONSTRAINT chk_catalog_report_proposed_name CHECK (
        proposed_name IS NULL OR char_length(proposed_name) BETWEEN 1 AND 200
    ),
    CONSTRAINT chk_catalog_report_source_url CHECK (
        source_url IS NULL OR (char_length(source_url) <= 500 AND source_url ~* '^https?://')
    ),
    CONSTRAINT chk_catalog_report_curator_note CHECK (
        curator_note IS NULL OR char_length(curator_note) BETWEEN 1 AND 500
    ),
    -- Coherencia entre estado y cierre. `resolved_by` y `duplicate_of_id` no se exigen al
    -- cerrar porque se vacían si desaparece la cuenta o el reporte original.
    CONSTRAINT chk_catalog_report_resolution CHECK (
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
            AND resolution_code IN ('corrected', 'already_available')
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
    )
);

CREATE TRIGGER trg_catalog_report_updated_at
    BEFORE UPDATE ON catalog_report
    FOR EACH ROW EXECUTE FUNCTION fn_touch_updated_at();

-- A lo sumo un reporte abierto por persona, tipo, ficha, campo y nombre propuesto.
CREATE UNIQUE INDEX uq_catalog_report_open ON catalog_report (
    reporter_id,
    kind,
    (coalesce(artist_id, release_group_id, recording_id, '00000000-0000-0000-0000-000000000000'::uuid)),
    (coalesce(field, '')),
    (coalesce(search_key(proposed_name), ''))
) WHERE status IN ('pending', 'on_hold');

CREATE INDEX idx_catalog_report_queue ON catalog_report (status, created_at, id);
CREATE INDEX idx_catalog_report_reporter ON catalog_report (reporter_id, created_at);
CREATE INDEX idx_catalog_report_artist ON catalog_report (artist_id) WHERE artist_id IS NOT NULL;
CREATE INDEX idx_catalog_report_release_group ON catalog_report (release_group_id) WHERE release_group_id IS NOT NULL;
CREATE INDEX idx_catalog_report_recording ON catalog_report (recording_id) WHERE recording_id IS NOT NULL;
CREATE INDEX idx_catalog_report_duplicate_of ON catalog_report (duplicate_of_id) WHERE duplicate_of_id IS NOT NULL;
CREATE INDEX idx_catalog_report_resolved_by ON catalog_report (resolved_by) WHERE resolved_by IS NOT NULL;

-- Registro de lo que hace quien cura: cambios de estado y actualizaciones desde la fuente.
CREATE TABLE catalog_curation_action (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_id         UUID REFERENCES app_user (id) ON DELETE SET NULL,
    action           TEXT NOT NULL,
    report_id        UUID REFERENCES catalog_report (id) ON DELETE SET NULL,
    artist_id        UUID REFERENCES artist (id) ON DELETE SET NULL,
    release_group_id UUID REFERENCES release_group (id) ON DELETE SET NULL,
    summary          JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_catalog_curation_action CHECK (action IN (
        'refresh_artist', 'refresh_release_group', 'status_change'
    ))
);

CREATE INDEX idx_catalog_curation_action_created ON catalog_curation_action (created_at);
CREATE INDEX idx_catalog_curation_action_report ON catalog_curation_action (report_id) WHERE report_id IS NOT NULL;

-- Aviso de cierre de un reporte: sin actor, no desactivable (responde a una acción propia).
ALTER TABLE notification
    ADD COLUMN catalog_report_id UUID REFERENCES catalog_report (id) ON DELETE CASCADE;

ALTER TABLE notification
    ADD CONSTRAINT chk_notification_catalog_report CHECK (
        (kind = 'catalog_report') = (catalog_report_id IS NOT NULL)
    );

ALTER TABLE notification
    DROP CONSTRAINT chk_notification_kind;

ALTER TABLE notification
    ADD CONSTRAINT chk_notification_kind CHECK (kind IN (
        'comment_reply',
        'thread_reply',
        'new_follower',
        'follow_request',
        'follow_accepted',
        'moderation',
        'comment_like_milestone',
        'list_save_milestone',
        'artist_release',
        'artist_release_announced',
        'artist_single',
        'artist_award_nomination',
        'artist_award_win',
        'year_in_discs',
        'catalog_report'
    ));

ALTER TABLE notification
    DROP CONSTRAINT chk_notification_actor;

ALTER TABLE notification
    ADD CONSTRAINT chk_notification_actor CHECK (
        (
            kind IN (
                'moderation',
                'comment_like_milestone',
                'list_save_milestone',
                'artist_release',
                'artist_release_announced',
                'artist_single',
                'artist_award_nomination',
                'artist_award_win',
                'year_in_discs',
                'catalog_report'
            )
            AND actor_id IS NULL
        )
        OR (
            kind NOT IN (
                'moderation',
                'comment_like_milestone',
                'list_save_milestone',
                'artist_release',
                'artist_release_announced',
                'artist_single',
                'artist_award_nomination',
                'artist_award_win',
                'year_in_discs',
                'catalog_report'
            )
            AND actor_id IS NOT NULL
        )
    );

ALTER TABLE notification
    DROP CONSTRAINT chk_notification_target;

-- Igual que en 0089, más el aviso de reporte. Que ningún otro tipo lleve
-- `catalog_report_id` lo garantiza `chk_notification_catalog_report`.
ALTER TABLE notification
    ADD CONSTRAINT chk_notification_target CHECK (
        (
            kind IN ('comment_reply', 'thread_reply')
            AND comment_id IS NOT NULL
            AND follow_id IS NULL
            AND moderation_action_id IS NULL
            AND list_id IS NULL
            AND release_group_id IS NULL
            AND award_ceremony_id IS NULL
            AND milestone IS NULL
        )
        OR (
            kind = 'comment_like_milestone'
            AND comment_id IS NOT NULL
            AND milestone IS NOT NULL
            AND follow_id IS NULL
            AND moderation_action_id IS NULL
            AND list_id IS NULL
            AND release_group_id IS NULL
            AND award_ceremony_id IS NULL
        )
        OR (
            kind = 'list_save_milestone'
            AND list_id IS NOT NULL
            AND milestone IS NOT NULL
            AND comment_id IS NULL
            AND follow_id IS NULL
            AND moderation_action_id IS NULL
            AND release_group_id IS NULL
            AND award_ceremony_id IS NULL
        )
        OR (
            kind IN ('new_follower', 'follow_request', 'follow_accepted')
            AND follow_id IS NOT NULL
            AND comment_id IS NULL
            AND moderation_action_id IS NULL
            AND list_id IS NULL
            AND release_group_id IS NULL
            AND award_ceremony_id IS NULL
            AND milestone IS NULL
        )
        OR (
            kind = 'moderation'
            AND moderation_action_id IS NOT NULL
            AND comment_id IS NULL
            AND follow_id IS NULL
            AND list_id IS NULL
            AND release_group_id IS NULL
            AND award_ceremony_id IS NULL
            AND milestone IS NULL
        )
        OR (
            kind IN ('artist_release', 'artist_release_announced', 'artist_single')
            AND release_group_id IS NOT NULL
            AND comment_id IS NULL
            AND follow_id IS NULL
            AND moderation_action_id IS NULL
            AND list_id IS NULL
            AND award_ceremony_id IS NULL
            AND milestone IS NULL
        )
        OR (
            kind IN ('artist_award_nomination', 'artist_award_win')
            AND award_ceremony_id IS NOT NULL
            AND comment_id IS NULL
            AND follow_id IS NULL
            AND moderation_action_id IS NULL
            AND list_id IS NULL
            AND release_group_id IS NULL
            AND milestone IS NULL
        )
        OR (
            kind IN ('year_in_discs', 'catalog_report')
            AND comment_id IS NULL
            AND follow_id IS NULL
            AND moderation_action_id IS NULL
            AND list_id IS NULL
            AND release_group_id IS NULL
            AND award_ceremony_id IS NULL
            AND milestone IS NULL
        )
    );

CREATE UNIQUE INDEX uq_notification_recipient_catalog_report
    ON notification (recipient_id, catalog_report_id, kind)
    WHERE catalog_report_id IS NOT NULL;

CREATE INDEX idx_notification_catalog_report
    ON notification (catalog_report_id)
    WHERE catalog_report_id IS NOT NULL;
