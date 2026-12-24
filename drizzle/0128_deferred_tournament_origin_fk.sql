-- La FK de origen de un torneo, diferida (fix/deferred-origin-fk). Al borrar en una sola sentencia varias cuentas con cuadros en los mismos
-- torneos, el trigger que marca el resultado viejo (`fn_tournament_touch`) actualiza un torneo que ya se actualizó en la transacción, y
-- Postgres vuelve a chequear `origin_list_id` antes de que corra el `ON DELETE SET NULL` del cuadro de origen borrado: 23503. Diferida, el
-- chequeo se hace al confirmar, cuando el origen ya quedó en NULL. Un origen inválido sigue fallando, al confirmar.
ALTER TABLE tournament ALTER CONSTRAINT tournament_origin_list_id_fkey DEFERRABLE INITIALLY DEFERRED;
