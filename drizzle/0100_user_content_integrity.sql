-- =====================================================================
-- 0100_user_content_integrity.sql
-- Integridad del contenido de la gente y claves foráneas indexadas
-- (openspec: fix-db-medium-priority).
--
-- 1. Las claves foráneas del contenido que escribe o elige la gente hacia el
--    catálogo (release_group, recording, artist) pasan de CASCADE a RESTRICT:
--    borrar una entidad del catálogo con contenido de usuarios falla en vez de
--    borrarlo en silencio (D1). Los datos derivados del catálogo (créditos,
--    ediciones, géneros, notificaciones) siguen en cascada. Mismos nombres.
-- 2. Índices en claves foráneas que se recorren al borrar (RESTRICT y
--    cascadas) o al leer ("listas que contienen este disco") (D2). Parciales
--    en las columnas de objetivo excluyentes, casi siempre nulas.
-- 3. UNIQUE (user_id, position) en destacados y enlaces del perfil: la base
--    garantiza un solo conjunto aunque dos guardados coincidan (D3). Sin
--    duplicados previos (comprobado en scratch y en la base de desarrollo).
-- =====================================================================

-- 1. RESTRICT
ALTER TABLE artist_follow DROP CONSTRAINT artist_follow_artist_id_fkey;
ALTER TABLE artist_follow ADD CONSTRAINT artist_follow_artist_id_fkey FOREIGN KEY (artist_id) REFERENCES artist(id) ON DELETE RESTRICT;
ALTER TABLE collection_entry DROP CONSTRAINT collection_entry_release_group_id_fkey;
ALTER TABLE collection_entry ADD CONSTRAINT collection_entry_release_group_id_fkey FOREIGN KEY (release_group_id) REFERENCES release_group(id) ON DELETE RESTRICT;
ALTER TABLE comment DROP CONSTRAINT comment_artist_id_fkey;
ALTER TABLE comment ADD CONSTRAINT comment_artist_id_fkey FOREIGN KEY (artist_id) REFERENCES artist(id) ON DELETE RESTRICT;
ALTER TABLE comment DROP CONSTRAINT comment_recording_id_fkey;
ALTER TABLE comment ADD CONSTRAINT comment_recording_id_fkey FOREIGN KEY (recording_id) REFERENCES recording(id) ON DELETE RESTRICT;
ALTER TABLE comment DROP CONSTRAINT comment_release_group_id_fkey;
ALTER TABLE comment ADD CONSTRAINT comment_release_group_id_fkey FOREIGN KEY (release_group_id) REFERENCES release_group(id) ON DELETE RESTRICT;
ALTER TABLE concert_entry DROP CONSTRAINT concert_entry_artist_id_fkey;
ALTER TABLE concert_entry ADD CONSTRAINT concert_entry_artist_id_fkey FOREIGN KEY (artist_id) REFERENCES artist(id) ON DELETE RESTRICT;
ALTER TABLE discography_preference DROP CONSTRAINT discography_preference_artist_id_fkey;
ALTER TABLE discography_preference ADD CONSTRAINT discography_preference_artist_id_fkey FOREIGN KEY (artist_id) REFERENCES artist(id) ON DELETE RESTRICT;
ALTER TABLE discography_share DROP CONSTRAINT discography_share_artist_id_fkey;
ALTER TABLE discography_share ADD CONSTRAINT discography_share_artist_id_fkey FOREIGN KEY (artist_id) REFERENCES artist(id) ON DELETE RESTRICT;
ALTER TABLE favorite DROP CONSTRAINT favorite_artist_id_fkey;
ALTER TABLE favorite ADD CONSTRAINT favorite_artist_id_fkey FOREIGN KEY (artist_id) REFERENCES artist(id) ON DELETE RESTRICT;
ALTER TABLE favorite DROP CONSTRAINT favorite_recording_id_fkey;
ALTER TABLE favorite ADD CONSTRAINT favorite_recording_id_fkey FOREIGN KEY (recording_id) REFERENCES recording(id) ON DELETE RESTRICT;
ALTER TABLE favorite DROP CONSTRAINT favorite_release_group_id_fkey;
ALTER TABLE favorite ADD CONSTRAINT favorite_release_group_id_fkey FOREIGN KEY (release_group_id) REFERENCES release_group(id) ON DELETE RESTRICT;
ALTER TABLE listen_entry DROP CONSTRAINT listen_entry_artist_id_fkey;
ALTER TABLE listen_entry ADD CONSTRAINT listen_entry_artist_id_fkey FOREIGN KEY (artist_id) REFERENCES artist(id) ON DELETE RESTRICT;
ALTER TABLE listen_entry DROP CONSTRAINT listen_entry_recording_id_fkey;
ALTER TABLE listen_entry ADD CONSTRAINT listen_entry_recording_id_fkey FOREIGN KEY (recording_id) REFERENCES recording(id) ON DELETE RESTRICT;
ALTER TABLE listen_entry DROP CONSTRAINT listen_entry_release_group_id_fkey;
ALTER TABLE listen_entry ADD CONSTRAINT listen_entry_release_group_id_fkey FOREIGN KEY (release_group_id) REFERENCES release_group(id) ON DELETE RESTRICT;
ALTER TABLE rating DROP CONSTRAINT rating_artist_id_fkey;
ALTER TABLE rating ADD CONSTRAINT rating_artist_id_fkey FOREIGN KEY (artist_id) REFERENCES artist(id) ON DELETE RESTRICT;
ALTER TABLE rating DROP CONSTRAINT rating_recording_id_fkey;
ALTER TABLE rating ADD CONSTRAINT rating_recording_id_fkey FOREIGN KEY (recording_id) REFERENCES recording(id) ON DELETE RESTRICT;
ALTER TABLE rating DROP CONSTRAINT rating_release_group_id_fkey;
ALTER TABLE rating ADD CONSTRAINT rating_release_group_id_fkey FOREIGN KEY (release_group_id) REFERENCES release_group(id) ON DELETE RESTRICT;
ALTER TABLE review DROP CONSTRAINT review_artist_id_fkey;
ALTER TABLE review ADD CONSTRAINT review_artist_id_fkey FOREIGN KEY (artist_id) REFERENCES artist(id) ON DELETE RESTRICT;
ALTER TABLE review DROP CONSTRAINT review_recording_id_fkey;
ALTER TABLE review ADD CONSTRAINT review_recording_id_fkey FOREIGN KEY (recording_id) REFERENCES recording(id) ON DELETE RESTRICT;
ALTER TABLE review DROP CONSTRAINT review_release_group_id_fkey;
ALTER TABLE review ADD CONSTRAINT review_release_group_id_fkey FOREIGN KEY (release_group_id) REFERENCES release_group(id) ON DELETE RESTRICT;
ALTER TABLE release_group_genre_vote DROP CONSTRAINT release_group_genre_vote_release_group_id_fkey;
ALTER TABLE release_group_genre_vote ADD CONSTRAINT release_group_genre_vote_release_group_id_fkey FOREIGN KEY (release_group_id) REFERENCES release_group(id) ON DELETE RESTRICT;
ALTER TABLE user_list DROP CONSTRAINT user_list_journey_artist_id_fkey;
ALTER TABLE user_list ADD CONSTRAINT user_list_journey_artist_id_fkey FOREIGN KEY (journey_artist_id) REFERENCES artist(id) ON DELETE RESTRICT;
ALTER TABLE user_list_item DROP CONSTRAINT user_list_item_artist_id_fkey;
ALTER TABLE user_list_item ADD CONSTRAINT user_list_item_artist_id_fkey FOREIGN KEY (artist_id) REFERENCES artist(id) ON DELETE RESTRICT;
ALTER TABLE user_list_item DROP CONSTRAINT user_list_item_recording_id_fkey;
ALTER TABLE user_list_item ADD CONSTRAINT user_list_item_recording_id_fkey FOREIGN KEY (recording_id) REFERENCES recording(id) ON DELETE RESTRICT;
ALTER TABLE user_list_item DROP CONSTRAINT user_list_item_release_group_id_fkey;
ALTER TABLE user_list_item ADD CONSTRAINT user_list_item_release_group_id_fkey FOREIGN KEY (release_group_id) REFERENCES release_group(id) ON DELETE RESTRICT;
ALTER TABLE user_pinned_item DROP CONSTRAINT user_pinned_item_artist_id_fkey;
ALTER TABLE user_pinned_item ADD CONSTRAINT user_pinned_item_artist_id_fkey FOREIGN KEY (artist_id) REFERENCES artist(id) ON DELETE RESTRICT;
ALTER TABLE user_pinned_item DROP CONSTRAINT user_pinned_item_recording_id_fkey;
ALTER TABLE user_pinned_item ADD CONSTRAINT user_pinned_item_recording_id_fkey FOREIGN KEY (recording_id) REFERENCES recording(id) ON DELETE RESTRICT;
ALTER TABLE user_pinned_item DROP CONSTRAINT user_pinned_item_release_group_id_fkey;
ALTER TABLE user_pinned_item ADD CONSTRAINT user_pinned_item_release_group_id_fkey FOREIGN KEY (release_group_id) REFERENCES release_group(id) ON DELETE RESTRICT;
ALTER TABLE want_to_listen_entry DROP CONSTRAINT want_to_listen_entry_artist_id_fkey;
ALTER TABLE want_to_listen_entry ADD CONSTRAINT want_to_listen_entry_artist_id_fkey FOREIGN KEY (artist_id) REFERENCES artist(id) ON DELETE RESTRICT;
ALTER TABLE want_to_listen_entry DROP CONSTRAINT want_to_listen_entry_release_group_id_fkey;
ALTER TABLE want_to_listen_entry ADD CONSTRAINT want_to_listen_entry_release_group_id_fkey FOREIGN KEY (release_group_id) REFERENCES release_group(id) ON DELETE RESTRICT;
ALTER TABLE wanted_entry DROP CONSTRAINT wanted_entry_release_group_id_fkey;
ALTER TABLE wanted_entry ADD CONSTRAINT wanted_entry_release_group_id_fkey FOREIGN KEY (release_group_id) REFERENCES release_group(id) ON DELETE RESTRICT;
ALTER TABLE year_hidden DROP CONSTRAINT year_hidden_release_group_id_fkey;
ALTER TABLE year_hidden ADD CONSTRAINT year_hidden_release_group_id_fkey FOREIGN KEY (release_group_id) REFERENCES release_group(id) ON DELETE RESTRICT;
ALTER TABLE year_top DROP CONSTRAINT year_top_release_group_id_fkey;
ALTER TABLE year_top ADD CONSTRAINT year_top_release_group_id_fkey FOREIGN KEY (release_group_id) REFERENCES release_group(id) ON DELETE RESTRICT;

-- 2. Índices de claves foráneas
CREATE INDEX idx_user_list_item_artist ON user_list_item (artist_id) WHERE artist_id IS NOT NULL;
CREATE INDEX idx_user_list_item_recording ON user_list_item (recording_id) WHERE recording_id IS NOT NULL;
CREATE INDEX idx_user_list_item_release_group ON user_list_item (release_group_id) WHERE release_group_id IS NOT NULL;
CREATE INDEX idx_user_pinned_item_artist ON user_pinned_item (artist_id) WHERE artist_id IS NOT NULL;
CREATE INDEX idx_user_pinned_item_recording ON user_pinned_item (recording_id) WHERE recording_id IS NOT NULL;
CREATE INDEX idx_user_pinned_item_release_group ON user_pinned_item (release_group_id) WHERE release_group_id IS NOT NULL;
CREATE INDEX idx_year_top_release_group ON year_top (release_group_id);
CREATE INDEX idx_year_hidden_release_group ON year_hidden (release_group_id);
CREATE INDEX idx_notification_actor ON notification (actor_id) WHERE actor_id IS NOT NULL;
CREATE INDEX idx_notification_comment ON notification (comment_id) WHERE comment_id IS NOT NULL;
CREATE INDEX idx_notification_follow ON notification (follow_id) WHERE follow_id IS NOT NULL;
CREATE INDEX idx_notification_list ON notification (list_id) WHERE list_id IS NOT NULL;
CREATE INDEX idx_notification_moderation_action ON notification (moderation_action_id) WHERE moderation_action_id IS NOT NULL;
CREATE INDEX idx_notification_release_group ON notification (release_group_id) WHERE release_group_id IS NOT NULL;
CREATE INDEX idx_notification_award_ceremony ON notification (award_ceremony_id) WHERE award_ceremony_id IS NOT NULL;
CREATE INDEX idx_content_report_comment ON content_report (comment_id) WHERE comment_id IS NOT NULL;
CREATE INDEX idx_content_report_review ON content_report (review_id) WHERE review_id IS NOT NULL;
CREATE INDEX idx_content_report_concert ON content_report (concert_id) WHERE concert_id IS NOT NULL;
CREATE INDEX idx_content_report_user ON content_report (user_id) WHERE user_id IS NOT NULL;
CREATE INDEX idx_moderation_action_user ON moderation_action (user_id) WHERE user_id IS NOT NULL;
CREATE INDEX idx_rating_highlight_rating ON rating_highlight (rating_id);
CREATE INDEX idx_listen_entry_highlight_entry ON listen_entry_highlight (listen_entry_id);
CREATE INDEX idx_user_list_pin_list ON user_list_pin (list_id);
CREATE INDEX idx_release_calendar_entry_release_group ON release_calendar_entry (release_group_id) WHERE release_group_id IS NOT NULL;
CREATE INDEX idx_award_nomination_anchor ON award_nomination (anchor_release_group_id) WHERE anchor_release_group_id IS NOT NULL;

-- 3. Una posición por persona
ALTER TABLE user_pinned_item ADD CONSTRAINT uq_user_pinned_item_position UNIQUE (user_id, position);
ALTER TABLE user_profile_link ADD CONSTRAINT uq_user_profile_link_position UNIQUE (user_id, position);
