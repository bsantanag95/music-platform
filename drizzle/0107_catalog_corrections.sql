-- =====================================================================
-- 0107_catalog_corrections.sql
-- Correcciones locales protegidas de los datos del catálogo
-- (openspec: add-protected-catalog-corrections, ADR 0071).
--
-- El valor corregido se escribe en la columna de siempre y la base lo protege: cualquier
-- UPDATE (o INSERT ... ON CONFLICT DO UPDATE) que nombre una columna corregida deja la
-- fila como estaba y guarda en la corrección lo que se intentaba escribir.
--
-- Aditiva salvo dos CHECK que se rehacen (mismo nombre, regla más amplia): ninguna fila
-- existente los viola. Sin backfill: sin correcciones, ningún trigger actúa.
--
-- Los campos y sus columnas están también en `src/lib/catalog-corrections.ts` (un test
-- los compara). Todos los `IN (...)` sobre columnas que admiten nulo van con
-- `IS NOT NULL`: un CHECK que evalúa NULL se acepta (ver 0094).
-- =====================================================================

-- Campos con una corrección vigente. La mantiene el trigger de `catalog_correction`;
-- la aplicación solo la lee.
ALTER TABLE artist ADD COLUMN corrected_fields TEXT[] NOT NULL DEFAULT '{}';
ALTER TABLE release_group ADD COLUMN corrected_fields TEXT[] NOT NULL DEFAULT '{}';
ALTER TABLE recording ADD COLUMN corrected_fields TEXT[] NOT NULL DEFAULT '{}';

CREATE TABLE catalog_correction (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    -- `RESTRICT`: una sincronización que borrara y recreara la ficha fallaría en vez de perder la corrección.
    artist_id        UUID REFERENCES artist (id) ON DELETE RESTRICT,
    release_group_id UUID REFERENCES release_group (id) ON DELETE RESTRICT,
    recording_id     UUID REFERENCES recording (id) ON DELETE RESTRICT,
    field            TEXT NOT NULL,
    -- Las columnas del campo: lo corregido, lo que decía la fuente (o lo último dado por visto)
    -- y lo último que la fuente intentó escribir.
    value            JSONB NOT NULL,
    replaced_value   JSONB NOT NULL,
    source_value     JSONB,
    source_seen_at   TIMESTAMPTZ,
    -- Respaldo de la corrección; la ficha lo enlaza.
    source_url       TEXT NOT NULL,
    note             TEXT,
    report_id        UUID REFERENCES catalog_report (id) ON DELETE SET NULL,
    created_by       UUID REFERENCES app_user (id) ON DELETE SET NULL,
    -- Retirar es marcar: el historial queda.
    removed_at       TIMESTAMPTZ,
    removed_by       UUID REFERENCES app_user (id) ON DELETE SET NULL,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_catalog_correction_field CHECK (
        (
            artist_id IS NOT NULL AND release_group_id IS NULL AND recording_id IS NULL
            AND field IN ('name', 'country', 'begin_area', 'end_area', 'life_begin', 'life_end')
        )
        OR (
            release_group_id IS NOT NULL AND artist_id IS NULL AND recording_id IS NULL
            AND field IN ('title', 'type', 'date')
        )
        OR (
            recording_id IS NOT NULL AND artist_id IS NULL AND release_group_id IS NULL
            AND field IN ('title', 'duration')
        )
    ),
    CONSTRAINT chk_catalog_correction_values CHECK (
        jsonb_typeof(value) = 'object'
        AND jsonb_typeof(replaced_value) = 'object'
        AND (source_value IS NULL OR jsonb_typeof(source_value) = 'object')
        AND (source_value IS NULL) = (source_seen_at IS NULL)
    ),
    CONSTRAINT chk_catalog_correction_source_url CHECK (
        char_length(source_url) <= 500 AND source_url ~* '^https?://'
    ),
    CONSTRAINT chk_catalog_correction_note CHECK (note IS NULL OR char_length(note) BETWEEN 1 AND 500),
    CONSTRAINT chk_catalog_correction_removed CHECK (removed_by IS NULL OR removed_at IS NOT NULL)
);

CREATE TRIGGER trg_catalog_correction_updated_at
    BEFORE UPDATE ON catalog_correction
    FOR EACH ROW EXECUTE FUNCTION fn_touch_updated_at();

-- Una vigente por ficha y campo.
CREATE UNIQUE INDEX uq_catalog_correction_artist ON catalog_correction (artist_id, field)
    WHERE artist_id IS NOT NULL AND removed_at IS NULL;
CREATE UNIQUE INDEX uq_catalog_correction_release_group ON catalog_correction (release_group_id, field)
    WHERE release_group_id IS NOT NULL AND removed_at IS NULL;
CREATE UNIQUE INDEX uq_catalog_correction_recording ON catalog_correction (recording_id, field)
    WHERE recording_id IS NOT NULL AND removed_at IS NULL;

CREATE INDEX idx_catalog_correction_active ON catalog_correction (created_at, id) WHERE removed_at IS NULL;
-- Claves foráneas, retiradas incluidas: sin ellos, borrar una ficha recorre la tabla.
CREATE INDEX idx_catalog_correction_artist ON catalog_correction (artist_id) WHERE artist_id IS NOT NULL;
CREATE INDEX idx_catalog_correction_release_group ON catalog_correction (release_group_id)
    WHERE release_group_id IS NOT NULL;
CREATE INDEX idx_catalog_correction_recording ON catalog_correction (recording_id) WHERE recording_id IS NOT NULL;
CREATE INDEX idx_catalog_correction_report ON catalog_correction (report_id) WHERE report_id IS NOT NULL;
CREATE INDEX idx_catalog_correction_created_by ON catalog_correction (created_by) WHERE created_by IS NOT NULL;
CREATE INDEX idx_catalog_correction_removed_by ON catalog_correction (removed_by) WHERE removed_by IS NOT NULL;

-- Rehace la marca de la ficha a partir de sus correcciones vigentes.
CREATE FUNCTION fn_sync_corrected_fields() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
    v_row catalog_correction;
BEGIN
    IF TG_OP = 'DELETE' THEN v_row := OLD; ELSE v_row := NEW; END IF;

    IF v_row.artist_id IS NOT NULL THEN
        UPDATE artist SET corrected_fields = ARRAY(
            SELECT field FROM catalog_correction
             WHERE artist_id = v_row.artist_id AND removed_at IS NULL ORDER BY field
        ) WHERE id = v_row.artist_id;
    ELSIF v_row.release_group_id IS NOT NULL THEN
        UPDATE release_group SET corrected_fields = ARRAY(
            SELECT field FROM catalog_correction
             WHERE release_group_id = v_row.release_group_id AND removed_at IS NULL ORDER BY field
        ) WHERE id = v_row.release_group_id;
    ELSE
        UPDATE recording SET corrected_fields = ARRAY(
            SELECT field FROM catalog_correction
             WHERE recording_id = v_row.recording_id AND removed_at IS NULL ORDER BY field
        ) WHERE id = v_row.recording_id;
    END IF;
    RETURN NULL;
END;
$$;

CREATE TRIGGER trg_catalog_correction_mark
    AFTER INSERT OR DELETE OR UPDATE OF removed_at ON catalog_correction
    FOR EACH ROW EXECUTE FUNCTION fn_sync_corrected_fields();

-- Conserva un campo corregido. Argumentos: el campo y sus columnas separadas por coma.
-- Guarda lo que se intentaba escribir (lo que dice la fuente) y devuelve las columnas a su
-- valor. Corre solo cuando la fila tiene ese campo marcado (`WHEN` de cada trigger).
CREATE FUNCTION fn_keep_corrected_field() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
    v_field     TEXT := TG_ARGV[0];
    v_columns   TEXT[] := string_to_array(TG_ARGV[1], ',');
    v_new       JSONB := to_jsonb(NEW);
    v_old       JSONB := to_jsonb(OLD);
    v_attempted JSONB;
    v_kept      JSONB;
BEGIN
    SELECT jsonb_object_agg(c, v_new -> c), jsonb_object_agg(c, v_old -> c)
      INTO v_attempted, v_kept
      FROM unnest(v_columns) AS c;

    IF TG_TABLE_NAME = 'artist' THEN
        UPDATE catalog_correction SET source_value = v_attempted, source_seen_at = now()
         WHERE artist_id = OLD.id AND field = v_field AND removed_at IS NULL;
    ELSIF TG_TABLE_NAME = 'release_group' THEN
        UPDATE catalog_correction SET source_value = v_attempted, source_seen_at = now()
         WHERE release_group_id = OLD.id AND field = v_field AND removed_at IS NULL;
    ELSE
        UPDATE catalog_correction SET source_value = v_attempted, source_seen_at = now()
         WHERE recording_id = OLD.id AND field = v_field AND removed_at IS NULL;
    END IF;

    NEW := jsonb_populate_record(NEW, v_kept);
    RETURN NEW;
END;
$$;

-- Un trigger por campo. `UPDATE OF` hace que actúe siempre que la fuente vuelva a nombrar el
-- dato, también cuando coincide con la corrección.
CREATE TRIGGER trg_artist_keep_name BEFORE UPDATE OF name ON artist
    FOR EACH ROW WHEN ('name' = ANY (OLD.corrected_fields))
    EXECUTE FUNCTION fn_keep_corrected_field('name', 'name');
CREATE TRIGGER trg_artist_keep_country BEFORE UPDATE OF country ON artist
    FOR EACH ROW WHEN ('country' = ANY (OLD.corrected_fields))
    EXECUTE FUNCTION fn_keep_corrected_field('country', 'country');
CREATE TRIGGER trg_artist_keep_begin_area BEFORE UPDATE OF begin_area_name ON artist
    FOR EACH ROW WHEN ('begin_area' = ANY (OLD.corrected_fields))
    EXECUTE FUNCTION fn_keep_corrected_field('begin_area', 'begin_area_name');
CREATE TRIGGER trg_artist_keep_end_area BEFORE UPDATE OF end_area_name ON artist
    FOR EACH ROW WHEN ('end_area' = ANY (OLD.corrected_fields))
    EXECUTE FUNCTION fn_keep_corrected_field('end_area', 'end_area_name');
CREATE TRIGGER trg_artist_keep_life_begin BEFORE UPDATE OF life_begin ON artist
    FOR EACH ROW WHEN ('life_begin' = ANY (OLD.corrected_fields))
    EXECUTE FUNCTION fn_keep_corrected_field('life_begin', 'life_begin');
CREATE TRIGGER trg_artist_keep_life_end BEFORE UPDATE OF life_end, life_ended ON artist
    FOR EACH ROW WHEN ('life_end' = ANY (OLD.corrected_fields))
    EXECUTE FUNCTION fn_keep_corrected_field('life_end', 'life_end,life_ended');

CREATE TRIGGER trg_release_group_keep_title BEFORE UPDATE OF title ON release_group
    FOR EACH ROW WHEN ('title' = ANY (OLD.corrected_fields))
    EXECUTE FUNCTION fn_keep_corrected_field('title', 'title');
CREATE TRIGGER trg_release_group_keep_type BEFORE UPDATE OF category, primary_type, secondary_types ON release_group
    FOR EACH ROW WHEN ('type' = ANY (OLD.corrected_fields))
    EXECUTE FUNCTION fn_keep_corrected_field('type', 'category,primary_type,secondary_types');
CREATE TRIGGER trg_release_group_keep_date BEFORE UPDATE OF first_release_date, first_release_year ON release_group
    FOR EACH ROW WHEN ('date' = ANY (OLD.corrected_fields))
    EXECUTE FUNCTION fn_keep_corrected_field('date', 'first_release_date,first_release_year');

CREATE TRIGGER trg_recording_keep_title BEFORE UPDATE OF title ON recording
    FOR EACH ROW WHEN ('title' = ANY (OLD.corrected_fields))
    EXECUTE FUNCTION fn_keep_corrected_field('title', 'title');
CREATE TRIGGER trg_recording_keep_duration BEFORE UPDATE OF duration_sec ON recording
    FOR EACH ROW WHEN ('duration' = ANY (OLD.corrected_fields))
    EXECUTE FUNCTION fn_keep_corrected_field('duration', 'duration_sec');

-- Un reporte puede cerrarse corrigiendo el dato aquí.
ALTER TABLE catalog_report
    DROP CONSTRAINT chk_catalog_report_resolution;

ALTER TABLE catalog_report
    -- Igual que en 0106, más el código `corrected_here`.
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
                'corrected', 'already_available', 'added_manually', 'photo_applied', 'corrected_here'
            )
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
    ),
    ADD CONSTRAINT chk_catalog_report_corrected_here CHECK (
        resolution_code IS DISTINCT FROM 'corrected_here' OR kind IN ('wrong_data', 'missing_info')
    );

-- El registro de curación suma las correcciones y las canciones.
ALTER TABLE catalog_curation_action
    ADD COLUMN recording_id UUID REFERENCES recording (id) ON DELETE SET NULL;

CREATE INDEX idx_catalog_curation_action_recording ON catalog_curation_action (recording_id)
    WHERE recording_id IS NOT NULL;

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
        'remove_correction'
    ));
