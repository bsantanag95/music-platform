## Why

Todo torneo nace de un cuadro armado por una persona. La página no puede proponer los suyos (un «Grammy 2026», los mejores discos de un
género) para que cualquiera los juegue con su propio campeón. Ya hay roles y una cuenta curadora (`@exploracion`) para el contenido
oficial de las listas, pero no se usan en los torneos.

## What Changes

- Un `admin` (permiso `editorial.publish`) puede armar un cuadro **como torneo oficial** desde el mismo editor de cuadros: aparece una
  opción «Publicar como» (yo / torneo oficial). El cuadro oficial es de `@exploracion`, nace sin publicar y con el orden de los
  participantes como siembra (sin usar las notas privadas del admin).
- El admin abre ese cuadro en `/me/cards/<id>` aunque no sea suyo: ve la vista previa, cambia la siembra, edita los participantes y lo
  **publica** o lo **retira**. Un cuadro oficial no se juega desde ahí: se juega con «Arma la tuya», como cualquier torneo.
- Publicar lo hace público: la página del torneo existe, entra en `/tournaments` y cualquier persona con sesión lo juega y tiene su
  cuadro y su campeón propios. La comunidad suma desde 3 jugadas, como siempre.
- Los torneos oficiales llevan la insignia «Oficial» en `/tournaments` y en su página.
- `/admin` lista los torneos oficiales con su estado (sin publicar, publicado, retirado) y el enlace para gestionarlos.
- Sin migración: oficial es que el dueño del cuadro sea la cuenta curadora; publicar y retirar cambian su audiencia y quedan en
  `editorial_action`.

## Capabilities

### New Capabilities

_Ninguna._

### Modified Capabilities

- `tournaments`: torneos oficiales (crear, publicar, retirar, insignia, qué se puede hacer sobre el cuadro oficial).
