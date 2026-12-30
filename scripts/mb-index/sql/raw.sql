-- Tablas crudas del volcado, con las columnas y el orden del esquema de MusicBrainz: `COPY` falla si cambian. Sin WAL
-- (UNLOGGED) y sin índices: se leen enteras una vez y se borran.

CREATE UNLOGGED TABLE raw_area (
    id INTEGER, gid UUID, name TEXT, type INTEGER, edits_pending INTEGER, last_updated TEXT,
    begin_y SMALLINT, begin_m SMALLINT, begin_d SMALLINT, end_y SMALLINT, end_m SMALLINT, end_d SMALLINT, ended BOOLEAN, comment TEXT
);
CREATE UNLOGGED TABLE raw_artist (
    id INTEGER, gid UUID, name TEXT, sort_name TEXT, begin_y SMALLINT, begin_m SMALLINT, begin_d SMALLINT,
    end_y SMALLINT, end_m SMALLINT, end_d SMALLINT, type INTEGER, area INTEGER, gender INTEGER, comment TEXT,
    edits_pending INTEGER, last_updated TEXT, ended BOOLEAN, begin_area INTEGER, end_area INTEGER
);
CREATE UNLOGGED TABLE raw_artist_alias (
    id INTEGER, artist INTEGER, name TEXT, locale TEXT, edits_pending INTEGER, last_updated TEXT, type INTEGER, sort_name TEXT,
    begin_y SMALLINT, begin_m SMALLINT, begin_d SMALLINT, end_y SMALLINT, end_m SMALLINT, end_d SMALLINT,
    primary_for_locale BOOLEAN, ended BOOLEAN
);
CREATE UNLOGGED TABLE raw_artist_credit_name (artist_credit INTEGER, position SMALLINT, artist INTEGER, name TEXT, join_phrase TEXT);
CREATE UNLOGGED TABLE raw_artist_type (id INTEGER, name TEXT, parent INTEGER, child_order INTEGER, description TEXT, gid UUID);
CREATE UNLOGGED TABLE raw_iso_3166_1 (area INTEGER, code TEXT);
CREATE UNLOGGED TABLE raw_l_area_area (
    id INTEGER, link INTEGER, entity0 INTEGER, entity1 INTEGER, edits_pending INTEGER, last_updated TEXT,
    link_order INTEGER, entity0_credit TEXT, entity1_credit TEXT
);
CREATE UNLOGGED TABLE raw_release (
    id INTEGER, gid UUID, name TEXT, artist_credit INTEGER, release_group INTEGER, status INTEGER, packaging INTEGER,
    language INTEGER, script INTEGER, barcode TEXT, comment TEXT, edits_pending INTEGER, quality SMALLINT, last_updated TEXT
);
CREATE UNLOGGED TABLE raw_release_country (release INTEGER, country INTEGER, y SMALLINT, m SMALLINT, d SMALLINT);
CREATE UNLOGGED TABLE raw_release_group (
    id INTEGER, gid UUID, name TEXT, artist_credit INTEGER, type INTEGER, comment TEXT, edits_pending INTEGER, last_updated TEXT
);
CREATE UNLOGGED TABLE raw_release_group_primary_type (id INTEGER, name TEXT, parent INTEGER, child_order INTEGER, description TEXT, gid UUID);
CREATE UNLOGGED TABLE raw_release_group_secondary_type (id INTEGER, name TEXT, parent INTEGER, child_order INTEGER, description TEXT, gid UUID);
CREATE UNLOGGED TABLE raw_release_group_secondary_type_join (release_group INTEGER, secondary_type INTEGER, created TEXT);
CREATE UNLOGGED TABLE raw_release_unknown_country (release INTEGER, y SMALLINT, m SMALLINT, d SMALLINT);
