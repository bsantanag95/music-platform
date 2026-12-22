## Decisiones

### D1. Oficial = el dueño es la cuenta curadora
No se usa `user_list.is_official`: ese campo alimenta la página de listas oficiales (`/explore`, destacados, comunidad) y un cuadro
ahí se mezclaría. Un torneo es oficial si su cuadro de origen es de `@exploracion`. No hay migración. Publicado = audiencia `public`
(la página de un torneo ya exige un cuadro público de una cuenta pública y activa, y `@exploracion` lo es); retirado o sin publicar =
`private`. La consulta de listas editoriales de `/admin` se limita a `kind = 'standard'` para no mostrar cuadros.

### D2. El admin actúa en nombre del dueño
`/me/cards/<id>` y sus rutas piden que el cuadro sea de quien llama. Se agrega `actingBracketOwner(actorId, id)`: devuelve el dueño
real si el cuadro es de la cuenta curadora y quien llama tiene `editorial.publish`; si no, devuelve a quien llama (y el resto da
404 como hoy). Se usa solo en leer, cambiar título, siembra y participantes. Las elecciones (`picks`) siguen siendo de quien llama: un
cuadro oficial no se juega, así que no cuenta como jugada ni tiene campeón propio.

### D3. Siembra sin datos privados
`createBracket` siembra por las notas del dueño. La cuenta curadora no tiene notas, así que la siembra es el orden en que se eligieron
los participantes, y el admin la cambia en la vista previa. No se leen las valoraciones ni los favoritos del admin. Las fuentes de un
cuadro oficial son el buscador (`picked`) y la discografía de un artista, datos públicos del catálogo.

### D4. Publicar y retirar tienen su ruta y su rastro
`POST /api/admin/editorial/tournaments/[id]/publish|withdraw` con `editorial.publish`, y `editorial_action` (`create`, `publish`,
`withdraw`). Cambiar la audiencia por `PATCH /api/me/cards/[id]` se rechaza en un cuadro oficial. Retirar no toca los cuadros de
quienes ya lo jugaron.

### D5. Qué no entra
Premios (nominados por categoría) y criterios del catálogo (género, década) como fuente de participantes, y el destacado en Inicio,
quedan para fases siguientes. Borrar un cuadro oficial tampoco: se retira.
