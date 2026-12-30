-- =====================================================================
-- 0134 — Idioma de reseñas y comentarios (openspec add-content-language; ADR 0103)
--
-- `language` es el idioma del texto (código ISO 639-1 en minúsculas) o NULL si no se sabe: texto corto, dudoso o anterior a esta migración. La
-- lista cerrada de idiomas vive en la aplicación (`src/lib/content-languages.ts`): aquí solo se exige la forma, para que sumar un idioma no pida
-- una migración. En `review`, `language_source` dice si lo detectó el sistema (`auto`) o lo eligió su autor (`author`), que se conserva al editar.
-- Aditiva y sin índice: nada filtra por idioma. Lo publicado se rellena con `scripts/backfill-content-language.ts`.
-- =====================================================================

ALTER TABLE comment
    ADD COLUMN language TEXT,
    ADD CONSTRAINT chk_comment_language CHECK (language IS NULL OR language ~ '^[a-z]{2,3}$');

ALTER TABLE review
    ADD COLUMN language TEXT,
    ADD COLUMN language_source TEXT NOT NULL DEFAULT 'auto',
    ADD CONSTRAINT chk_review_language CHECK (language IS NULL OR language ~ '^[a-z]{2,3}$'),
    ADD CONSTRAINT chk_review_language_source CHECK (language_source IN ('auto', 'author')),
    -- Un idioma elegido por el autor nunca es «desconocido».
    ADD CONSTRAINT chk_review_language_author CHECK (language_source = 'auto' OR language IS NOT NULL);
