-- =====================================================================
-- 0121_listen_link.sql
-- Enlaces «Escuchar» de los participantes de un torneo
-- (openspec: add-tournament-listen-links, ADR 0091).
--
-- - listen_link: el enlace de YouTube o Spotify que pone quien creó un cuadro, una liga o un torneo en vivo.
--   Se guarda el identificador del contenido, nunca la dirección pegada. Cambiarlo retira la fila (`removed_at`)
--   y crea otra, para que un reporte siga apuntando a lo que se reportó.
-- - content_report.listen_link_id y moderation_action.listen_link_id: reportarlo, retirarlo y restaurarlo.
-- Aditiva: las filas existentes cumplen los CHECK nuevos. La 0120 es de add-musician-tournaments.
-- =====================================================================

CREATE TABLE listen_link (
    id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tournament_id      UUID REFERENCES tournament (id) ON DELETE CASCADE,
    league_id          UUID REFERENCES league (id) ON DELETE CASCADE,
    live_tournament_id UUID REFERENCES live_tournament (id) ON DELETE CASCADE,
    artist_id          UUID REFERENCES artist (id) ON DELETE CASCADE,
    release_group_id   UUID REFERENCES release_group (id) ON DELETE CASCADE,
    recording_id       UUID REFERENCES recording (id) ON DELETE CASCADE,
    container_ref      UUID GENERATED ALWAYS AS (COALESCE(tournament_id, league_id, live_tournament_id)) STORED,
    ref                UUID GENERATED ALWAYS AS (COALESCE(artist_id, release_group_id, recording_id)) STORED,
    provider           TEXT NOT NULL,
    media_type         TEXT NOT NULL,
    media_id           TEXT NOT NULL,
    hidden_at          TIMESTAMPTZ,
    removed_at         TIMESTAMPTZ,
    created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_listen_link_container CHECK (num_nonnulls(tournament_id, league_id, live_tournament_id) = 1),
    CONSTRAINT chk_listen_link_entity CHECK (num_nonnulls(artist_id, release_group_id, recording_id) = 1),
    -- Las mismas formas que `src/lib/listen-links.ts`: de aquí sale la dirección que se abre.
    CONSTRAINT chk_listen_link_media CHECK (
        (provider = 'youtube' AND media_type = 'video' AND media_id ~ '^[A-Za-z0-9_-]{11}$')
        OR (provider = 'youtube' AND media_type = 'playlist' AND media_id ~ '^[A-Za-z0-9_-]{12,64}$')
        OR (provider = 'spotify' AND media_type IN ('track', 'album', 'artist') AND media_id ~ '^[A-Za-z0-9]{22}$')
    ),
    -- Un artista de Spotify solo para un artista; una canción no acepta listas ni discos.
    CONSTRAINT chk_listen_link_media_entity CHECK (
        artist_id IS NOT NULL
        OR (release_group_id IS NOT NULL AND media_type <> 'artist')
        OR (recording_id IS NOT NULL AND media_type IN ('video', 'track'))
    )
);

-- Uno vigente por participante y torneo. También sirve la lectura en lote por torneo.
CREATE UNIQUE INDEX uq_listen_link_current ON listen_link (container_ref, ref) WHERE removed_at IS NULL;
-- Para saber si un contenido ya fue retirado por moderación.
CREATE INDEX idx_listen_link_hidden ON listen_link (container_ref, ref) WHERE hidden_at IS NOT NULL;
-- Claves foráneas (cascada al borrar).
CREATE INDEX idx_listen_link_tournament ON listen_link (tournament_id) WHERE tournament_id IS NOT NULL;
CREATE INDEX idx_listen_link_league ON listen_link (league_id) WHERE league_id IS NOT NULL;
CREATE INDEX idx_listen_link_live ON listen_link (live_tournament_id) WHERE live_tournament_id IS NOT NULL;
CREATE INDEX idx_listen_link_artist ON listen_link (artist_id) WHERE artist_id IS NOT NULL;
CREATE INDEX idx_listen_link_release_group ON listen_link (release_group_id) WHERE release_group_id IS NOT NULL;
CREATE INDEX idx_listen_link_recording ON listen_link (recording_id) WHERE recording_id IS NOT NULL;

ALTER TABLE content_report
    DROP CONSTRAINT content_report_target_check,
    ADD COLUMN listen_link_id UUID REFERENCES listen_link (id) ON DELETE CASCADE,
    ADD CONSTRAINT content_report_target_check
        CHECK (num_nonnulls(comment_id, review_id, user_id, concert_id, listen_link_id) = 1);

-- Un reporte abierto por persona y enlace.
CREATE UNIQUE INDEX uq_content_report_open_listen_link
    ON content_report (reporter_id, listen_link_id)
    WHERE listen_link_id IS NOT NULL AND status = 'pending';
CREATE INDEX idx_content_report_listen_link ON content_report (listen_link_id) WHERE listen_link_id IS NOT NULL;

ALTER TABLE moderation_action
    DROP CONSTRAINT moderation_action_target_check,
    ADD COLUMN listen_link_id UUID REFERENCES listen_link (id) ON DELETE SET NULL,
    ADD CONSTRAINT moderation_action_target_check
        CHECK (num_nonnulls(comment_id, review_id, list_id, restriction_id, user_id, concert_id, league_id, live_tournament_id, listen_link_id) <= 1);
CREATE INDEX idx_moderation_action_listen_link ON moderation_action (listen_link_id) WHERE listen_link_id IS NOT NULL;
