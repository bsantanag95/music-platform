-- =====================================================================
-- 0129 — «El que gana sigue» (openspec add-winner-stays-format; ADR 0097)
--
-- Tercer formato de un cuadro: quien gana un duelo se queda y el siguiente participante lo reta. Con N participantes (de 4 a 64, cualquier
-- número) son N − 1 duelos, y cada uno es una ronda con un solo cruce: `bracket_pick` con `round` 1 … 63 y `slot` 0. En `lamina_format` va
-- `w4` … `w64`. `tournament.entry_order` guarda cómo entran, que es la siembra del torneo: `random` (sorteado al crear), `strong_last`
-- (de menor a mayor nota de quien lo creó) o `manual`. Solo lo tiene este formato.
-- Aditiva: no cambia filas existentes.
-- =====================================================================

ALTER TABLE user_list DROP CONSTRAINT chk_user_list_lamina_format;
ALTER TABLE user_list ADD CONSTRAINT chk_user_list_lamina_format CHECK (
    lamina_format IS NULL
    OR (kind = 'top' AND lamina_format IN ('top5', 'top10', 'grid9'))
    OR (kind = 'bracket' AND (
        lamina_format IN ('b4', 'b8', 'b16', 'b32', 'b64', 'g8', 'g16', 'g32', 'g64')
        OR lamina_format ~ '^w([4-9]|[1-5][0-9]|6[0-4])$'
    ))
);

-- Las rondas 7 en adelante solo existen en este formato, con un cruce cada una.
ALTER TABLE bracket_pick DROP CONSTRAINT chk_bracket_pick_round;
ALTER TABLE bracket_pick ADD CONSTRAINT chk_bracket_pick_round CHECK (round BETWEEN 0 AND 63);
ALTER TABLE bracket_pick DROP CONSTRAINT chk_bracket_pick_slot;
ALTER TABLE bracket_pick ADD CONSTRAINT chk_bracket_pick_slot CHECK (
    (round = 0 AND slot BETWEEN 0 AND 95)
    OR (round BETWEEN 1 AND 6 AND slot BETWEEN 0 AND 31)
    OR (round >= 7 AND slot = 0)
);

ALTER TABLE tournament DROP CONSTRAINT chk_tournament_format;
ALTER TABLE tournament ADD CONSTRAINT chk_tournament_format CHECK (format IN ('knockout', 'groups', 'winner_stays'));
ALTER TABLE tournament DROP CONSTRAINT chk_tournament_size;
ALTER TABLE tournament ADD CONSTRAINT chk_tournament_size CHECK (
    size IN (4, 8, 16, 32, 64) OR (format = 'winner_stays' AND size BETWEEN 4 AND 64)
);
ALTER TABLE tournament DROP CONSTRAINT chk_tournament_groups_size;
ALTER TABLE tournament ADD CONSTRAINT chk_tournament_groups_size CHECK (format <> 'groups' OR size >= 8);

ALTER TABLE tournament ADD COLUMN entry_order TEXT;
ALTER TABLE tournament ADD CONSTRAINT chk_tournament_entry_order CHECK (
    (format = 'winner_stays') = (entry_order IS NOT NULL)
    AND (entry_order IS NULL OR entry_order IN ('random', 'strong_last', 'manual'))
);
-- El que gana sigue no lleva instrumento.
ALTER TABLE tournament ADD CONSTRAINT chk_tournament_winner_stays_instrument CHECK (format <> 'winner_stays' OR instrument IS NULL);
