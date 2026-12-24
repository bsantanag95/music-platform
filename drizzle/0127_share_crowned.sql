-- Compartir «Los más coronados» (openspec: add-most-crowned-share): el ranking de Cuadros como tipo de objeto. La referencia es el tipo
-- de participante (artist, release-group, recording). Misma lista que SHARE_TARGET_KINDS (src/lib/share/kinds.ts).
ALTER TABLE share_event DROP CONSTRAINT chk_share_event_target_kind;

ALTER TABLE share_event ADD CONSTRAINT chk_share_event_target_kind CHECK (target_kind IN (
    'album', 'song', 'artist', 'genre', 'awards', 'award', 'ceremony',
    'halls', 'hall', 'hall_class', 'collections', 'collection', 'profile',
    'review', 'comment', 'list', 'camino', 'user_collection', 'fingerprint',
    'rating', 'listen', 'top', 'discography', 'tier', 'year', 'duel', 'bracket', 'tournament', 'league', 'live', 'crowned'
));
