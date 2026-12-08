-- =====================================================================
-- Migracion 0109 — los CHECK de resolucion/revocacion toleran al actor eliminado
-- =====================================================================

-- `content_report.resolved_by` y `user_restriction.revoked_by` son ON DELETE SET NULL para
-- conservar el registro cuando desaparece la cuenta del actor. Pero sus CHECK de la 0022
-- exigian que la fecha y el actor fueran los dos nulos o los dos presentes
-- (`(resolved_at IS NULL) = (resolved_by IS NULL)`, y lo mismo con `revoked_*`): el SET NULL
-- dejaba la fecha sin actor, violaba el CHECK y `DELETE FROM app_user` fallaba con 23514.
--
-- Peor: ese 23514 saltaba antes que el RESTRICT de `moderation_action.actor_id`, asi que a una
-- persona que habia resuelto un reporte o revocado una restriccion le llegaba un 500 en lugar
-- del 409 `ACCOUNT_DELETION_BLOCKED` (`deleteAccount` solo traduce 23001/23503).
--
-- Mismo criterio que la 0046 (`moderation_action`) y que `catalog_report` (0101): el registro se
-- conserva sin actor. Se relaja a "si hay actor, hay fecha" (la direccion contraria ya no se
-- exige). Una cuenta con filas de auditoria en `moderation_action` sigue sin poder borrarse
-- (RESTRICT, 409); una sin ellas se borra y el reporte o la restriccion quedan sin autor.
-- Las filas existentes cumplen el CHECK nuevo (todo par completo lo cumple, y un reporte
-- pendiente nunca lleva actor).

ALTER TABLE content_report
    DROP CONSTRAINT content_report_check1,
    ADD CONSTRAINT chk_content_report_resolved
        CHECK (resolved_by IS NULL OR resolved_at IS NOT NULL);

ALTER TABLE user_restriction
    DROP CONSTRAINT user_restriction_check1,
    ADD CONSTRAINT chk_user_restriction_revoked
        CHECK (revoked_by IS NULL OR revoked_at IS NOT NULL);
