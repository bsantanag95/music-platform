-- =====================================================================
-- Migración 0122 — registro de los torneos oficiales borrados
-- =====================================================================
-- Motivo (openspec: add-official-tournament-delete): un admin puede borrar un torneo oficial no publicado y sin jugadas. El rastro de un
-- cuadro (`editorial_action`) se borra en cascada con él, así que «quién borró qué y cuándo» necesita su propia tabla: no se toca
-- `editorial_action` (un cambio de su FK dejaría filas huérfanas que bloquean el borrado de sus autores en todo el sistema).
--
-- `actor_id` usa RESTRICT como el resto de la auditoría: una cuenta con historial no se elimina. El título se copia: el cuadro ya no existe.
-- =====================================================================

CREATE TABLE official_tournament_deletion (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_id    UUID        NOT NULL REFERENCES app_user (id) ON DELETE RESTRICT,
    title       TEXT        NOT NULL,
    entity_type TEXT        NOT NULL,
    size        INTEGER     NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_official_tournament_deletion_title CHECK (char_length(title) BETWEEN 1 AND 200),
    CONSTRAINT chk_official_tournament_deletion_entity_type CHECK (entity_type IN ('artist', 'release-group', 'recording')),
    CONSTRAINT chk_official_tournament_deletion_size CHECK (size > 0)
);

CREATE INDEX idx_official_tournament_deletion_created ON official_tournament_deletion (created_at DESC);
-- Sin índice por actor: solo se recorre al borrar una cuenta (como las demás columnas de auditoría).
