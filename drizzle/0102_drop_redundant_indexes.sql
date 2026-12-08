-- =====================================================================
-- 0102_drop_redundant_indexes.sql
-- Índices redundantes (auditoría de base de datos 2026-11-30, prioridad baja).
--
-- Cada uno lo cubre otro índice que empieza por las mismas columnas, así que
-- solo costaba espacio y escrituras. Comprobado con EXPLAIN en scratch: sin
-- ellos, las mismas consultas usan el índice que los cubre (también la
-- única diferible de user_list_item, que sirve el orden por posición).
--
--   idx_user_list_item_list (list_id, position) → user_list_item_list_id_position_key (único)
--   idx_membership_person (person_id)           → uq_membership_person_group (person_id, group_id)
--   idx_track_release (release_id)              → track_release_id_disc_number_position_key
--   idx_user_role_user (user_id)                → uq_user_role_user_role (user_id, role)
--   idx_concert_date (event_date DESC)          → idx_concert_date_city_key (event_date, city_key)
-- =====================================================================

DROP INDEX idx_user_list_item_list;
DROP INDEX idx_membership_person;
DROP INDEX idx_track_release;
DROP INDEX idx_user_role_user;
DROP INDEX idx_concert_date;
