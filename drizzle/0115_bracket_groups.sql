-- =====================================================================
-- 0115 — Formato grupos + eliminación (openspec add-tournaments-phase4; ADR 0084)
--
-- Un cuadro de grupos guarda en `lamina_format` `g8` … `g64` (el número es el total de participantes, en grupos de 4). Las
-- elecciones de la fase de grupos van en bracket_pick con `round = 0` y `slot = grupo·6 + duelo` (hasta 16 grupos: 0 … 95); la
-- eliminación sigue en las rondas 1 … 5 (un cuadro de 64 en grupos deja 32 en la eliminación). El torneo copia el formato del
-- cuadro que lo creó. Los cuadros y torneos existentes son de eliminación directa: el default los cubre.
-- =====================================================================

ALTER TABLE user_list DROP CONSTRAINT chk_user_list_lamina_format;

ALTER TABLE user_list ADD CONSTRAINT chk_user_list_lamina_format CHECK (
    lamina_format IS NULL
    OR (kind = 'top' AND lamina_format IN ('top5', 'top10', 'grid9'))
    OR (kind = 'bracket' AND lamina_format IN ('b4', 'b8', 'b16', 'b32', 'b64', 'g8', 'g16', 'g32', 'g64'))
);

ALTER TABLE bracket_pick DROP CONSTRAINT chk_bracket_pick_round;
ALTER TABLE bracket_pick ADD CONSTRAINT chk_bracket_pick_round CHECK (round BETWEEN 0 AND 6);

-- La eliminación sigue con cruces 0 … 31; la fase de grupos usa hasta 95.
ALTER TABLE bracket_pick DROP CONSTRAINT chk_bracket_pick_slot;
ALTER TABLE bracket_pick ADD CONSTRAINT chk_bracket_pick_slot CHECK (
    (round = 0 AND slot BETWEEN 0 AND 95) OR (round >= 1 AND slot BETWEEN 0 AND 31)
);

ALTER TABLE tournament ADD COLUMN format TEXT NOT NULL DEFAULT 'knockout';

ALTER TABLE tournament ADD CONSTRAINT chk_tournament_format CHECK (format IN ('knockout', 'groups'));

-- Grupos de 4 con al menos dos grupos.
ALTER TABLE tournament ADD CONSTRAINT chk_tournament_groups_size CHECK (format = 'knockout' OR size >= 8);
