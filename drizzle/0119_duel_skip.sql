-- =====================================================================
-- 0119_duel_skip.sql
-- Duelos descartados por una cuenta con «No conozco a ninguno»
-- (openspec: redesign-tournaments-home-phase1, spec duels).
--
-- Aditiva: una tabla nueva y vacía. No es un voto: solo evita volver a ofrecer ese duelo para votar.
-- Votarlo borra la fila (lo hace la aplicación).
-- =====================================================================

CREATE TABLE duel_skip (
    duel_id    UUID NOT NULL REFERENCES duel (id) ON DELETE CASCADE,
    user_id    UUID NOT NULL REFERENCES app_user (id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (duel_id, user_id)
);

-- Para la cascada al borrar la cuenta.
CREATE INDEX idx_duel_skip_user ON duel_skip (user_id);
