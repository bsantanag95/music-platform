-- =====================================================================
-- 0107_tier_list_seven_levels.sql
-- Tier list de siete niveles, S a F (openspec: redesign-ratings-score-phase4,
-- docs/05-features/sharing.md §4.3 y §5.3).
--
-- La escala de la casa pasa de seis tramos a siete (1–40 se parte en 21–40 y 1–20), así
-- que la tier list suma un nivel F (1–20) al final. Las tier lists guardadas suman F vacío
-- con la etiqueta «F»: ningún ítem cambia de nivel (la ubicación es decisión de la
-- persona, no se reinterpreta por nota). user_list_item.tier: 0 = S … 6 = F.
-- =====================================================================

ALTER TABLE user_list DROP CONSTRAINT chk_user_list_tier_labels;

-- Cada etiqueta: de 1 a 12 caracteres, sin espacios a los costados; ahora siete.
CREATE OR REPLACE FUNCTION fn_tier_labels_valid(labels TEXT[]) RETURNS BOOLEAN
    LANGUAGE sql IMMUTABLE STRICT AS $$
    SELECT cardinality(labels) = 7
       AND NOT EXISTS (
           SELECT 1 FROM unnest(labels) AS label
           WHERE label IS NULL OR char_length(label) NOT BETWEEN 1 AND 12 OR label <> btrim(label)
       )
$$;

UPDATE user_list
   SET tier_labels = tier_labels || ARRAY['F']
 WHERE tier_labels IS NOT NULL AND cardinality(tier_labels) = 6;

ALTER TABLE user_list ADD CONSTRAINT chk_user_list_tier_labels
    CHECK (tier_labels IS NULL OR fn_tier_labels_valid(tier_labels));

ALTER TABLE user_list_item DROP CONSTRAINT chk_user_list_item_tier;

ALTER TABLE user_list_item ADD CONSTRAINT chk_user_list_item_tier
    CHECK (tier IS NULL OR tier BETWEEN 0 AND 6);
