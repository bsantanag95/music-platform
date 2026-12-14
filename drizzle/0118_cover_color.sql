-- =====================================================================
-- 0118 — Color de la carátula (openspec redesign-collection-vitrina-phase3)
--
-- Color de los lomos de la colección física:
-- - `cover_color`: color dominante de la miniatura, hex `#rrggbb` en minúscula, ya ajustado para llevar texto encima.
-- - `cover_color_source`: URL de la carátula de la que salió. El color solo vale si es igual a `cover_thumb_url`: cuando la
--   carátula cambia, por el camino que sea, el color viejo deja de usarse. Origen al día con color nulo = la imagen no se
--   pudo leer (no se reintenta).
--
-- Aditiva: columnas que admiten nulo, sin reescribir la tabla.
-- =====================================================================

ALTER TABLE release_group
    ADD COLUMN cover_color TEXT,
    ADD COLUMN cover_color_source TEXT,
    ADD CONSTRAINT chk_release_group_cover_color CHECK (
        cover_color IS NULL OR (cover_color ~ '^#[0-9a-f]{6}$' AND cover_color_source IS NOT NULL)
    );
