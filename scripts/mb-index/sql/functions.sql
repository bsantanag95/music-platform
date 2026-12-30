-- Funciones de texto del índice de MusicBrainz (openspec: add-mb-search-index-phase1, D5). `search_normalize` y `search_key`
-- son copia de las migraciones 0050 y 0051 de la base principal: un test compara las definiciones para que no se separen.

CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS unaccent;

CREATE OR REPLACE FUNCTION search_normalize(value TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
STRICT
AS $$
    SELECT lower(public.unaccent('public.unaccent'::regdictionary, value))
$$;

CREATE OR REPLACE FUNCTION search_key(value TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
STRICT
AS $$
    SELECT btrim(regexp_replace(
        regexp_replace(public.search_normalize(value), '([[:alpha:]])[''’`´]([[:alpha:]])', '\1\2', 'g'),
        '[^[:alnum:]]+', ' ', 'g'
    ))
$$;

-- Clave sin artículo inicial: «dark side of the moon» = «The Dark Side of the Moon». Los mismos artículos que
-- `withoutLeadingArticle` (src/services/catalog/search/coverage.ts).
CREATE OR REPLACE FUNCTION search_base_key(value TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
STRICT
AS $$
    SELECT regexp_replace(public.search_key(value), '^(the|a|an|el|la|los|las|un|una|le|les|der|die|das) ', '')
$$;

-- Fecha parcial de MusicBrainz ("1973", "1973-03", "1973-03-24"); NULL sin año.
CREATE OR REPLACE FUNCTION mb_partial_date(y INTEGER, m INTEGER, d INTEGER)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
AS $$
    SELECT CASE
        WHEN y IS NULL OR y < 1 THEN NULL
        WHEN m IS NULL THEN lpad(y::text, 4, '0')
        WHEN d IS NULL THEN lpad(y::text, 4, '0') || '-' || lpad(m::text, 2, '0')
        ELSE lpad(y::text, 4, '0') || '-' || lpad(m::text, 2, '0') || '-' || lpad(d::text, 2, '0')
    END
$$;

-- Notoriedad de un disco (D7). Las ediciones a secas favorecen a quien publica decenas de versiones a la vez; los años distintos en que
-- se ha editado premian al que se sigue reeditando, pero no distinguen entre sí a los discos recientes. Juntos hacen las dos cosas.
CREATE OR REPLACE FUNCTION mb_signal(editions BIGINT, years BIGINT)
RETURNS REAL
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
AS $$
    SELECT (ln(1 + editions) * ln(1 + years))::real
$$;
