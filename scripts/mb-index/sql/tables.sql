-- Tablas del índice. Las crea la carga antes de llenarlas (`build.sql`) y la publicación en otra base antes de copiarlas.
-- Corre con `search_path = mb_index_next, public`.

CREATE TABLE release_group (
    mbid UUID NOT NULL,
    title TEXT NOT NULL,
    primary_type TEXT,
    secondary_types TEXT[],
    first_release_date TEXT,
    credit JSONB NOT NULL,
    base_key TEXT NOT NULL,
    full_key TEXT NOT NULL,
    editions INTEGER NOT NULL,
    signal REAL NOT NULL
);

CREATE TABLE artist (
    mbid UUID NOT NULL,
    name TEXT NOT NULL,
    type TEXT,
    country TEXT,
    begin_area_mbid UUID,
    begin_area TEXT,
    begin_date TEXT,
    end_date TEXT,
    ended BOOLEAN NOT NULL,
    disambiguation TEXT,
    key TEXT NOT NULL,
    base_key TEXT NOT NULL,
    discs INTEGER NOT NULL,
    signal REAL NOT NULL
);

CREATE TABLE artist_alias (artist_mbid UUID NOT NULL, key TEXT NOT NULL, signal REAL NOT NULL);
