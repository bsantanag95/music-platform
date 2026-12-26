-- =====================================================================
-- Migración 0130 — las familias de géneros pasan a tener un eje
-- =====================================================================
-- openspec: split-genres-sound-and-scenes-phase1 (ADR 0097).
--
-- - `axis` reemplaza a `tier`: `sound` (cómo suena la música), `scene` (la de un
--   lugar o una cultura) u `other` (otras formas). 15 + 13 + 2 familias, en ese
--   orden: la primera familia de un género sigue siendo su sonido.
-- - Sale `world` ("Del mundo"), que hacía de cajón: un género sin regla queda
--   sin familia. `caribbean` deja de incluir el reggae, que es un sonido propio.
-- - La pertenencia no se mueve acá: la recalcula `scripts/load-genre-taxonomy.ts`
--   desde `data/genres/taxonomy.json`, que hay que correr después de migrar.
--   Hasta entonces las familias nuevas están vacías y no se muestran.
-- =====================================================================

-- Datos derivados, no de usuarios: se regeneran con la carga.
DELETE FROM genre_family_member WHERE family_key = 'world';
DELETE FROM genre_family WHERE key = 'world';

ALTER TABLE genre_family
    ADD COLUMN axis TEXT,
    DROP COLUMN tier;

-- `position` es única y no diferible: se apartan las filas vivas antes de reordenar.
UPDATE genre_family SET position = position + 100;

INSERT INTO genre_family (key, axis, position) VALUES
    ('rock', 'sound', 1),
    ('metal', 'sound', 2),
    ('punk', 'sound', 3),
    ('pop', 'sound', 4),
    ('electronic', 'sound', 5),
    ('hip-hop', 'sound', 6),
    ('rnb', 'sound', 7),
    ('jazz', 'sound', 8),
    ('blues', 'sound', 9),
    ('folk', 'sound', 10),
    ('country', 'sound', 11),
    ('classical', 'sound', 12),
    ('experimental', 'sound', 13),
    ('ambient', 'sound', 14),
    ('reggae', 'sound', 15),
    ('korean', 'scene', 16),
    ('japanese', 'scene', 17),
    ('chinese', 'scene', 18),
    ('latin', 'scene', 19),
    ('brazilian', 'scene', 20),
    ('caribbean', 'scene', 21),
    ('african', 'scene', 22),
    ('middle-eastern', 'scene', 23),
    ('south-asian', 'scene', 24),
    ('southeast-asian', 'scene', 25),
    ('iberian', 'scene', 26),
    ('european', 'scene', 27),
    ('pacific', 'scene', 28),
    ('religious', 'other', 29),
    ('spoken', 'other', 30)
ON CONFLICT (key) DO UPDATE SET axis = EXCLUDED.axis, position = EXCLUDED.position;

-- Falla si quedara alguna familia sin eje.
ALTER TABLE genre_family
    ALTER COLUMN axis SET NOT NULL,
    ADD CONSTRAINT chk_genre_family_axis CHECK (axis IN ('sound', 'scene', 'other'));
