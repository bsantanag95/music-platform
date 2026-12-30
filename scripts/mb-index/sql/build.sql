-- Arma las tablas del índice a partir de las crudas. Corre con `search_path = mb_index_next, public`.

CREATE INDEX ON raw_artist (id);
CREATE INDEX ON raw_artist_credit_name (artist_credit);
ANALYZE raw_artist, raw_artist_credit_name, raw_release, raw_release_group, raw_l_area_area;

-- País de cada área: las ciudades y regiones heredan el del país que las contiene (el más cercano).
CREATE UNLOGGED TABLE tmp_area_country AS
WITH RECURSIVE tree AS (
    SELECT area, code, 0 AS depth FROM raw_iso_3166_1
    UNION
    SELECT link.entity1, tree.code, tree.depth + 1
    FROM tree JOIN raw_l_area_area link ON link.entity0 = tree.area
    WHERE tree.depth < 8
)
SELECT DISTINCT ON (area) area, code FROM tree ORDER BY area, depth, code;
CREATE UNIQUE INDEX ON tmp_area_country (area);

-- Fecha de cada edición: la más temprana de sus países. «99» ordena lo desconocido al final del año o del mes.
CREATE UNLOGGED TABLE tmp_release_event AS
SELECT release,
       lpad(y::text, 4, '0') || '-' || coalesce(lpad(m::text, 2, '0'), '99') || '-' || coalesce(lpad(d::text, 2, '0'), '99') AS sort_date,
       y
FROM (
    SELECT release, y, m, d FROM raw_release_country
    UNION ALL
    SELECT release, y, m, d FROM raw_release_unknown_country
) events;
CREATE INDEX ON tmp_release_event (release);
CREATE INDEX ON raw_release (release_group);
ANALYZE tmp_release_event;

-- Notoriedad de un disco: ediciones y años distintos que abarcan. Sin copias piratas ni pseudoediciones
-- (estados 3 y 4 de MusicBrainz).
CREATE UNLOGGED TABLE tmp_group_stats AS
SELECT release.release_group,
       count(DISTINCT release.id) FILTER (WHERE release.status IS DISTINCT FROM 3 AND release.status IS DISTINCT FROM 4) AS editions,
       count(DISTINCT event.y) FILTER (WHERE event.y > 0 AND release.status IS DISTINCT FROM 3 AND release.status IS DISTINCT FROM 4) AS years,
       min(event.sort_date) FILTER (WHERE event.y > 0) AS first_date
FROM raw_release release
LEFT JOIN tmp_release_event event ON event.release = release.id
GROUP BY release.release_group;
CREATE UNIQUE INDEX ON tmp_group_stats (release_group);

CREATE UNLOGGED TABLE tmp_credit AS
SELECT credit.artist_credit,
       jsonb_agg(jsonb_build_object('name', credit.name, 'joinphrase', credit.join_phrase,
                                    'artist', jsonb_build_object('id', artist.gid, 'name', artist.name)) ORDER BY credit.position) AS credit,
       string_agg(credit.name, ' ' ORDER BY credit.position) AS names
FROM raw_artist_credit_name credit
JOIN raw_artist artist ON artist.id = credit.artist
WHERE credit.artist_credit IN (SELECT artist_credit FROM raw_release_group)
GROUP BY credit.artist_credit;
CREATE UNIQUE INDEX ON tmp_credit (artist_credit);

CREATE UNLOGGED TABLE tmp_secondary AS
SELECT links.release_group, array_agg(kind.name ORDER BY kind.name) AS names
FROM raw_release_group_secondary_type_join links
JOIN raw_release_group_secondary_type kind ON kind.id = links.secondary_type
GROUP BY links.release_group;
CREATE UNIQUE INDEX ON tmp_secondary (release_group);
ANALYZE tmp_group_stats, tmp_credit, tmp_secondary, tmp_area_country;

-- Discos. `base_key` (título sin artículo) sirve la igualdad; `full_key` (artistas y título), el «contiene» y las erratas. Va entre
-- espacios para que «% u2 %» encuentre la palabra también en los extremos.
-- Las tres tablas se guardan de más a menos notorio: con una palabra común, los 200 primeros salen de pocas páginas seguidas.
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
INSERT INTO release_group
SELECT grp.gid, grp.name, kind.name, secondary.names,
       regexp_replace(stats.first_date, '(-99)+$', ''),
       coalesce(credit.credit, '[]'::jsonb),
       search_base_key(grp.name),
       ' ' || search_key(coalesce(credit.names, '') || ' ' || grp.name) || ' ',
       coalesce(stats.editions, 0),
       mb_signal(coalesce(stats.editions, 0), coalesce(stats.years, 0))
FROM raw_release_group grp
LEFT JOIN raw_release_group_primary_type kind ON kind.id = grp.type
LEFT JOIN tmp_secondary secondary ON secondary.release_group = grp.id
LEFT JOIN tmp_group_stats stats ON stats.release_group = grp.id
LEFT JOIN tmp_credit credit ON credit.artist_credit = grp.artist_credit
ORDER BY 10 DESC;

-- Notoriedad de un artista: suma del logaritmo de las ediciones de sus discos. Un disco de una sola edición no suma: si sumara, quien
-- publica miles de sencillos superaría a Pink Floyd. El número de discos solo desempata, porque la mayoría queda en cero.
CREATE UNLOGGED TABLE tmp_artist_stats AS
SELECT credit.artist, count(DISTINCT grp.id) AS discs,
       sum(ln(greatest(stats.editions, 1))) + ln(1 + count(DISTINCT grp.id)) / 100 AS signal
FROM raw_release_group grp
JOIN raw_artist_credit_name credit ON credit.artist_credit = grp.artist_credit
LEFT JOIN tmp_group_stats stats ON stats.release_group = grp.id
GROUP BY credit.artist;
CREATE UNIQUE INDEX ON tmp_artist_stats (artist);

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
INSERT INTO artist
SELECT artist.gid, artist.name, kind.name, country.code, begin_area.gid, begin_area.name,
       mb_partial_date(artist.begin_y, artist.begin_m, artist.begin_d), mb_partial_date(artist.end_y, artist.end_m, artist.end_d),
       artist.ended, nullif(artist.comment, ''), search_key(artist.name), search_base_key(artist.name),
       coalesce(stats.discs, 0), coalesce(stats.signal, 0)
FROM raw_artist artist
LEFT JOIN raw_artist_type kind ON kind.id = artist.type
LEFT JOIN tmp_area_country country ON country.area = artist.area
LEFT JOIN raw_area begin_area ON begin_area.id = artist.begin_area
LEFT JOIN tmp_artist_stats stats ON stats.artist = artist.id
ORDER BY 14 DESC;

-- Alias, solo los que se buscan distinto del nombre. `signal` se repite aquí para acotar sin cruzar tablas.
CREATE TABLE artist_alias (artist_mbid UUID NOT NULL, key TEXT NOT NULL, signal REAL NOT NULL);
INSERT INTO artist_alias
SELECT DISTINCT artist.gid, search_key(alias.name), coalesce(stats.signal, 0)::real
FROM raw_artist_alias alias
JOIN raw_artist artist ON artist.id = alias.artist
LEFT JOIN tmp_artist_stats stats ON stats.artist = artist.id
WHERE search_key(alias.name) <> '' AND search_key(alias.name) <> search_key(artist.name)
ORDER BY 3 DESC;

DROP TABLE raw_area, raw_artist, raw_artist_alias, raw_artist_credit_name, raw_artist_type, raw_iso_3166_1, raw_l_area_area, raw_release,
    raw_release_country, raw_release_group, raw_release_group_primary_type, raw_release_group_secondary_type,
    raw_release_group_secondary_type_join, raw_release_unknown_country, tmp_area_country, tmp_release_event, tmp_group_stats, tmp_credit,
    tmp_secondary, tmp_artist_stats;

ALTER TABLE artist ADD PRIMARY KEY (mbid);
CREATE INDEX artist_base_key ON artist (base_key);
-- El «contiene» va en dos tramos: primero los notorios (el 8 % de los artistas), que casi siempre bastan, y el resto solo si faltan. Una
-- palabra común leería si no miles de filas dispersas. `signal >= 0.5` equivale a tener algún disco con más de una edición.
CREATE INDEX artist_known_trgm ON artist USING gin (key gin_trgm_ops) WHERE signal >= 0.5;
CREATE INDEX artist_rest_trgm ON artist USING gin (key gin_trgm_ops) WHERE signal < 0.5;
CREATE INDEX artist_signal ON artist (signal DESC);
CREATE INDEX artist_alias_key ON artist_alias (key);
CREATE INDEX artist_alias_known_trgm ON artist_alias USING gin (key gin_trgm_ops) WHERE signal >= 0.5;
CREATE INDEX artist_alias_rest_trgm ON artist_alias USING gin (key gin_trgm_ops) WHERE signal < 0.5;
ALTER TABLE release_group ADD PRIMARY KEY (mbid);
CREATE INDEX release_group_base_key ON release_group (base_key);
-- Los mismos dos tramos: los discos con dos ediciones o más son el 14 %.
CREATE INDEX release_group_known_trgm ON release_group USING gin (full_key gin_trgm_ops) WHERE editions >= 2;
CREATE INDEX release_group_rest_trgm ON release_group USING gin (full_key gin_trgm_ops) WHERE editions < 2;
CREATE INDEX release_group_signal ON release_group (signal DESC);
ANALYZE artist, artist_alias, release_group;
