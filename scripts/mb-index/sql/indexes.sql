-- Índices de las tablas terminadas. Van al final y en las dos bases: donde se arma y donde se publica.
-- Corre con `search_path = mb_index_next, public`.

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
