-- Títulos en la imagen de una tier list (openspec: add-tier-list-titles). Como lamina_show_scores: se guarda en la Lámina porque la imagen
-- pública y la vista previa del enlace se arman sin quien comparte. Nace en false: ninguna imagen existente cambia.
ALTER TABLE user_list
    ADD COLUMN lamina_show_titles BOOLEAN NOT NULL DEFAULT false;
