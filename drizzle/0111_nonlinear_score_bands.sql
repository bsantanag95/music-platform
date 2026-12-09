-- =====================================================================
-- 0111_nonlinear_score_bands.sql
-- Bandas no lineales estrellas ↔ puntaje detallado (openspec: rescale-detailed-score-bands,
-- ADR 0081, docs/01-domain/business-rules.md).
--
-- Antes cada medio punto ocupaba 10 puntos (½★ → 1–10 … 5★ → 91–100). Ahora las bandas son más
-- angostas cuanto más alta es la nota:
--   ½★ 1–20 · 1★ 21–35 · 1,5★ 36–50 · 2★ 51–60 · 2,5★ 61–70 · 3★ 71–80
--   3,5★ 81–85 · 4★ 86–90 · 4,5★ 91–95 · 5★ 96–100
-- Espejo en TS: `SCORE_BANDS_BY_STARS` (src/lib/rating-range.ts); un test compara ambos.
--
-- Los puntajes guardados se reescalan dentro de su banda conservando las estrellas:
--   nuevo = mínimoNuevo + round((viejo − mínimoViejo) · (anchoNuevo − 1) / 9)
-- (4★ con 78 → 89). Sin tocar updated_at: el reescalado no es actividad de la persona y
-- updated_at ordena el feed.
-- =====================================================================

-- Banda [min, max] del puntaje detallado que corresponde a unas estrellas.
CREATE OR REPLACE FUNCTION fn_score_band(stars NUMERIC) RETURNS int4range
    LANGUAGE sql IMMUTABLE STRICT AS $$
    SELECT CASE stars
        WHEN 0.5 THEN int4range(1, 20, '[]')
        WHEN 1.0 THEN int4range(21, 35, '[]')
        WHEN 1.5 THEN int4range(36, 50, '[]')
        WHEN 2.0 THEN int4range(51, 60, '[]')
        WHEN 2.5 THEN int4range(61, 70, '[]')
        WHEN 3.0 THEN int4range(71, 80, '[]')
        WHEN 3.5 THEN int4range(81, 85, '[]')
        WHEN 4.0 THEN int4range(86, 90, '[]')
        WHEN 4.5 THEN int4range(91, 95, '[]')
        WHEN 5.0 THEN int4range(96, 100, '[]')
    END
$$;

-- El CHECK de 0000 no tiene nombre: se busca por su definición (el único de `rating` que
-- menciona detailed_score) y se exige que sea exactamente uno.
DO $$
DECLARE
    found_names TEXT[];
BEGIN
    SELECT array_agg(conname) INTO found_names
      FROM pg_constraint
     WHERE conrelid = 'rating'::regclass
       AND contype = 'c'
       AND pg_get_constraintdef(oid) LIKE '%detailed_score%';
    IF coalesce(cardinality(found_names), 0) <> 1 THEN
        RAISE EXCEPTION 'Se esperaba un único CHECK de detailed_score en rating, hay: %', found_names;
    END IF;
    EXECUTE format('ALTER TABLE rating DROP CONSTRAINT %I', found_names[1]);
END
$$;

ALTER TABLE rating DISABLE TRIGGER trg_rating_touch;

UPDATE rating
   SET detailed_score = lower(fn_score_band(stars))
       + round(
           (detailed_score - ((round(stars * 2)::INT - 1) * 10 + 1))
           * (upper(fn_score_band(stars)) - lower(fn_score_band(stars)) - 1)
           / 9.0
         )::INT
 WHERE detailed_score IS NOT NULL;

ALTER TABLE rating ENABLE TRIGGER trg_rating_touch;

ALTER TABLE rating ADD CONSTRAINT chk_rating_detailed_score_band
    CHECK (
        detailed_score IS NULL OR (
            detailed_score BETWEEN 1 AND 100
            AND fn_score_band(stars) @> detailed_score::INT
        )
    );
