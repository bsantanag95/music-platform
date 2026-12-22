# ADR 0093: Torneos oficiales

- Estado: aceptada (2026-12-22, cambio `add-official-tournaments`, fase 1)
- Relacionadas: ADR 0012 y 0013 (roles y autoría editorial), ADR 0084 (cuadros con grupos)

## Contexto

Todo torneo de cuadro lo arma una persona y nace privado. Faltaba un torneo que arme la propia página para que cualquiera lo juegue, con su
propio campeón, y que tenga página y lugar en la lista de Torneos.

## Decisión

1. **Oficial = su cuadro de origen es de la cuenta curadora (`@exploracion`).** No se reutiliza `user_list.is_official`: ese campo alimenta
   las listas oficiales (`/explore`, destacados, comunidad) y un cuadro se mezclaría ahí. No hay columna ni migración. Un torneo oficial es
   un torneo común cuyo cuadro de origen tiene ese dueño.
2. **Solo el rol `admin`** (`editorial.publish`). Sin ciclo borrador → propuesta → publicado y sin rol nuevo; `editorial_curator` queda fuera
   por ahora. Se arma en el mismo editor (`/brackets/new`) con la opción «Publicar como: yo / torneo oficial», solo visible con ese permiso.
3. **Estado derivado de la audiencia del origen.** Sin publicar o retirado = `private`; publicado = `public`. «Sin publicar» frente a
   «retirado» se distingue por si hubo una acción `publish` en `editorial_action` (que además registra `create`, `publish` y `withdraw`
   con quién la hizo). Publicar y retirar tienen su ruta (`POST /api/admin/editorial/tournaments/[id]/publish|withdraw`); cambiar la
   audiencia por `PATCH /api/me/cards/[id]` se rechaza en un cuadro oficial.
4. **El admin actúa en nombre de la cuenta** con `actingBracketOwner`, solo para leer, cambiar título, siembra y participantes. Las
   elecciones siguen siendo de quien llama: el cuadro oficial no se juega desde su página, no tiene campeón y no cuenta como jugada.
5. **Retirar cierra todo.** `hasPage()` excluye a un torneo oficial cuyo origen no es público, de modo que la página, la lista, el enlace
   «Ver el torneo» del perfil y «Arma la tuya» (incluso desde el cuadro público de otra persona) dejan de funcionar aunque otros
   hayan publicado el suyo. Los cuadros de quienes ya lo jugaron no se tocan.
6. **Siembra sin datos privados.** La cuenta curadora no tiene notas y no se leen las del admin: la siembra es el orden elegido, que el admin
   cambia en la vista previa. Las fuentes de un cuadro oficial son el buscador y la discografía de un artista.
7. **Juego igual que «Arma la tuya».** Cada persona con sesión tiene su cuadro y su campeón; el resultado de la comunidad aparece desde 3
   jugadas. El juego sin sesión no entra.

## Consecuencias

- Una cuenta curadora ausente (`exploracion`) impide armar uno oficial (`INTERNAL_ERROR`); la crea `scripts/seed-discovery.ts`.
- `/admin` lista los torneos oficiales con su estado; las listas editoriales de `/admin` se limitan a `kind = 'standard'`.
- Quedan para fases siguientes: nominados de un premio y criterios del catálogo (género, década, año) como fuente, el destacado en Inicio
  («Para jugar»), propuestas de `editorial_curator`, borrar un oficial (hoy solo se retira) y el juego anónimo.
