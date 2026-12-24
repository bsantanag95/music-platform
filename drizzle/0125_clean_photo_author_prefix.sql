-- =====================================================================
-- 0125_clean_photo_author_prefix.sql
-- Quita la etiqueta «Credit:» del principio del autor de las fotos de artista ya guardadas
-- (`photoAuthorOf` en `src/services/wikimedia/mappers.ts` ya la quita al leer una foto de Commons).
--
-- Solo datos: ninguna columna cambia. Idempotente: una fila sin la etiqueta no se toca. Si sin la etiqueta no queda
-- texto, el autor queda nulo (como lo guarda el código).
-- =====================================================================

UPDATE artist
SET photo_author = NULLIF(btrim(regexp_replace(photo_author, '^\s*credits?\s*:\s*', '', 'i')), '')
WHERE photo_author ~* '^\s*credits?\s*:';
