-- =====================================================================
-- 0105_shared_limits.sql
-- Límites compartidos entre instancias (análisis de escalabilidad, 2026-12-04; ADR 0067).
-- Hasta ahora el ritmo hacia las APIs externas y el rate limiting de entrada vivían en la
-- memoria de cada proceso: con dos instancias, MusicBrainz recibiría el doble de su límite y
-- cada intento de login se contaría por separado. Postgres ya es el estado compartido; estas
-- dos tablas guardan solo estado efímero, así que son UNLOGGED (sin WAL: más baratas, y un
-- corte las vacía, lo mismo que pasaba al reiniciar el proceso).
--
-- Aditiva, sin backfill.
-- =====================================================================

-- Próximo turno libre por servicio externo. Una fila por servicio.
CREATE UNLOGGED TABLE external_rate_slot (
    service       TEXT PRIMARY KEY,
    next_slot_at  TIMESTAMPTZ NOT NULL,
    CONSTRAINT chk_external_rate_slot_service CHECK (char_length(service) BETWEEN 1 AND 64)
);

-- Reserva el próximo turno de `p_service` con `p_interval_ms` entre turnos y devuelve cuántos
-- milisegundos faltan para él (0 si ya llegó). Atómica: el UPDATE de la fila serializa a las
-- instancias que reservan a la vez. El reloj es el de la base, el mismo para todas.
CREATE OR REPLACE FUNCTION reserve_rate_slot(p_service TEXT, p_interval_ms INTEGER)
RETURNS INTEGER AS $$
DECLARE
    step  INTERVAL := make_interval(secs => p_interval_ms / 1000.0);
    slot  TIMESTAMPTZ;
BEGIN
    INSERT INTO external_rate_slot AS s (service, next_slot_at)
    VALUES (p_service, clock_timestamp() + step)
    ON CONFLICT (service) DO UPDATE
        SET next_slot_at = greatest(s.next_slot_at, clock_timestamp()) + step
    RETURNING next_slot_at - step INTO slot;
    RETURN greatest(0, ceil(extract(epoch FROM (slot - clock_timestamp())) * 1000))::INTEGER;
END;
$$ LANGUAGE plpgsql;

-- Intentos recientes por clave de rate limiting (docs/02-architecture/auth.md sección 4). La
-- clave puede llevar una IP o un email, así que se guarda su SHA-256 y solo mientras dura su
-- ventana: `expires_at` es el final de la ventana del último intento y la app borra las filas
-- vencidas (no es anonimización: es retención mínima).
CREATE UNLOGGED TABLE auth_rate_limit (
    key_hash    BYTEA PRIMARY KEY,
    attempts    TIMESTAMPTZ[] NOT NULL,
    expires_at  TIMESTAMPTZ NOT NULL,
    CONSTRAINT chk_auth_rate_limit_key_hash CHECK (octet_length(key_hash) = 32)
);

-- La limpieza borra por vencimiento.
CREATE INDEX idx_auth_rate_limit_expires ON auth_rate_limit (expires_at);

-- Ventana deslizante, igual que el contador en memoria que reemplaza: admite el intento si en
-- los últimos `p_window_ms` hubo menos de `p_max` y, solo entonces, lo anota. Devuelve si lo
-- admitió. Atómica por clave (el upsert bloquea la fila).
CREATE OR REPLACE FUNCTION consume_rate_limit(p_key_hash BYTEA, p_max INTEGER, p_window_ms INTEGER)
RETURNS BOOLEAN AS $$
DECLARE
    at_now   TIMESTAMPTZ := clock_timestamp();
    win      INTERVAL := make_interval(secs => p_window_ms / 1000.0);
    admitted BOOLEAN;
BEGIN
    INSERT INTO auth_rate_limit AS r (key_hash, attempts, expires_at)
    VALUES (p_key_hash, CASE WHEN p_max > 0 THEN ARRAY[at_now] ELSE ARRAY[]::TIMESTAMPTZ[] END, at_now + win)
    ON CONFLICT (key_hash) DO UPDATE
        SET attempts = CASE
                WHEN cardinality(ARRAY(SELECT a FROM unnest(r.attempts) a WHERE a > at_now - win)) >= p_max
                    THEN ARRAY(SELECT a FROM unnest(r.attempts) a WHERE a > at_now - win)
                ELSE ARRAY(SELECT a FROM unnest(r.attempts) a WHERE a > at_now - win) || at_now
            END,
            expires_at = greatest(r.expires_at, at_now + win)
    RETURNING at_now = ANY (attempts) INTO admitted;
    RETURN admitted;
END;
$$ LANGUAGE plpgsql;
