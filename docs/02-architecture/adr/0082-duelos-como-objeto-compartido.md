# ADR 0082 — Duelos como objeto compartido, cuadros personales como Láminas de autor, intención de voto

## Estado

Aceptado (2026-12-10, `add-tournaments-phase1`).

## Contexto

- `docs/05-features/tournaments.md` propone torneos de votación y enfrentamientos directos ("duelos"). Todo torneo se
  descompone en duelos, y cada duelo tiene página propia con comentarios y enlace para compartir.
- Un duelo no tiene dueño: lo vota y comenta cualquiera, y la dirección exige un solo duelo por par con historial global.
- Un cuadro jugado por una persona sola sí tiene dueño, título, audiencia y Lámina: es lo que ya modelan las Láminas de autor
  (`user_list` con `kind` `top`/`tier`).
- Quien llega por un enlace compartido sin cuenta debe poder votar en pocos pasos, sin que un voto cuente sin cuenta.

## Decisión

1. **El duelo tiene tablas propias** (`duel`, `duel_vote`, migración 0112), no vive en `user_list`. Cada lado es un arco
   exclusivo de FKs al catálogo (`a_artist_id`/`a_release_group_id`/`a_recording_id`, ídem `b_*`), como `comment`, `favorite`
   y `user_list_item`, con `CHECK` que liga el lado lleno a `entity_type`.
2. **El par no tiene orden y es único en la base**: columnas generadas `a_ref`/`b_ref`, `CHECK (a_ref < b_ref)` y
   `UNIQUE (entity_type, a_ref, b_ref)`. El servicio ordena los ids al crear; ante una carrera, `ON CONFLICT DO NOTHING` y
   relectura devuelven el mismo duelo.
3. **Un voto por cuenta y duelo**: PK `(duel_id, user_id)` en `duel_vote`, cambiable y retirable. El reparto se entrega solo a
   quien votó; el resto recibe el total. Ningún listado muestra quién votó; la única excepción es el lado votado junto al
   comentario propio en el duelo, avisado antes de publicar. Votar nunca escribe valoraciones.
4. **Comentarios**: `comment.duel_id` amplía el arco exclusivo del objetivo (cuatro columnas). Reportes y moderación siguen
   apuntando al comentario, sin cambios.
5. **Cuadro personal = Lámina de autor** (`user_list.kind = 'bracket'`, tramo B del mismo cambio, migración propia). Sus
   elecciones no votan en `duel`: un cuadro privado no infla el historial de un par. La fase 2 decidirá cómo agregarlas.
6. **Intención de voto** `duelo=<uuid>:<a|b>`, con la mecánica de ADR 0052/0076/0079 y la prioridad más baja. El destino es
   `/duels/<id>?votar=<a|b>` y el voto lo emite la página con sesión ya iniciada, nunca el flujo de autenticación: un enlace
   manipulado no vota sin que la persona vea el duelo.

## Consecuencias

- Un torneo comunitario (fase 2) podrá registrar sus votos como votos de duelo sin migrar los duelos existentes.
- Los conteos se calculan al leer; un resumen materializado queda para cuando el volumen lo pida.
- Las FKs `RESTRICT` impiden borrar del catálogo una entidad con duelos, como ya ocurre con los comentarios.
- Grupo contra grupo necesitará otra tabla: el par canónico solo modela uno contra uno.
- Páginas informativas: la Ayuda describe los duelos; Privacidad explica qué se ve de un voto y que se borra con la cuenta.
