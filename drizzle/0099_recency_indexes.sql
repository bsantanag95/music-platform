-- =====================================================================
-- 0099_recency_indexes.sql
-- Índices de "lo más reciente" (openspec: fix-db-high-priority, D3).
--
-- "Recientes" de /activity, Inicio, el feed de seguidos y el rastro propio
-- ordenan por fecha DESC con desempate por id, globalmente o por autor, y
-- paginan por cursor `(fecha, id) < (…)`. Sin estos índices cada lectura
-- recorría y ordenaba la tabla entera. Las columnas coinciden con el
-- ORDER BY y con la condición del cursor: cada página es una búsqueda en el
-- índice.
--
-- `idx_rating_user (user_id)` queda cubierto por `idx_rating_user_updated`
-- (mismo prefijo) y se borra. `idx_comment_user_created` cubre además la FK
-- `comment.user_id`, que no tenía índice.
--
-- Sin CONCURRENTLY: db:migrate corre cada migración en una transacción y las
-- tablas son pequeñas.
-- =====================================================================

CREATE INDEX idx_rating_updated ON rating (updated_at DESC, id DESC);
CREATE INDEX idx_rating_user_updated ON rating (user_id, updated_at DESC, id DESC);
DROP INDEX idx_rating_user;

CREATE INDEX idx_review_updated ON review (updated_at DESC, id DESC);
CREATE INDEX idx_review_user_updated ON review (user_id, updated_at DESC, id DESC);

CREATE INDEX idx_comment_created ON comment (created_at DESC, id DESC);
CREATE INDEX idx_comment_user_created ON comment (user_id, created_at DESC, id DESC);

CREATE INDEX idx_user_list_updated ON user_list (updated_at DESC, id DESC);
