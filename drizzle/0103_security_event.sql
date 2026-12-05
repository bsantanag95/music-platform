-- =====================================================================
-- 0103_security_event.sql
-- Registro de eventos de seguridad de la cuenta (auditoría de seguridad 2026-12-03,
-- docs/06-operations/security.md): inicios de sesión, intentos fallidos, cambios de
-- contraseña y de email, sesiones revocadas, vinculación con Google y desactivación.
--
-- Guarda la IP y el dispositivo (user agent) de la petición, que son datos personales:
-- se conservan 90 días (`pnpm run db:maintenance` borra lo anterior) y se borran con la
-- cuenta (ON DELETE CASCADE). Declarado en /privacy.
--
-- Aditiva, sin backfill.
-- =====================================================================

CREATE TABLE security_event (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     UUID NOT NULL REFERENCES app_user (id) ON DELETE CASCADE,
    kind        TEXT NOT NULL,
    ip          TEXT,
    user_agent  TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_security_event_kind CHECK (kind IN (
        'login_succeeded', 'login_failed', 'login_google',
        'password_changed', 'password_reset', 'email_changed',
        'session_revoked', 'sessions_revoked_all',
        'identity_linked', 'identity_unlinked', 'account_deactivated'
    )),
    CONSTRAINT chk_security_event_ip CHECK (ip IS NULL OR char_length(ip) BETWEEN 2 AND 45),
    CONSTRAINT chk_security_event_user_agent CHECK (user_agent IS NULL OR char_length(user_agent) BETWEEN 1 AND 512)
);

-- La historia de una cuenta, de la más reciente a la más vieja.
CREATE INDEX idx_security_event_user_created ON security_event (user_id, created_at DESC);
-- La retención borra por fecha.
CREATE INDEX idx_security_event_created ON security_event (created_at);
