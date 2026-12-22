## Context

El editor siempre manda `source: { type: "picked", targetIds }`: las fuentes (discografía, valoraciones…) solo llenan la selección
antes de crear. `POST /api/me/game-entrants` (`resolveEntrants`) describe participantes por ids o por la discografía de un artista. Los
premios viven en `award`, `award_ceremony`, `award_category`, `award_category_edition` y `award_nomination` (nominado con
`release_group_id`, `recording_id` o `artist_id`, o ninguno si no se resolvió); las listas oficiales son `user_list` con
`is_official = true`.

## Decisiones

### D1. Las fuentes llenan la selección, no son un tipo nuevo de creación
`createBracket` no cambia. Cada fuente nueva se resuelve a una lista de ids con su orden, y el formulario la trata como la
discografía: carga los participantes y se edita antes de crear. Así la siembra de un torneo oficial sigue siendo el orden cargado.

### D2. Se piden por `resolveEntrants`, con dos formas nuevas
`GameEntrantsRequestSchema` suma `{ awardCategoryEditionIds: uuid[] }` (una o varias ediciones de categoría; con «Ganadores» son las de
todas las ceremonias de esa categoría) y `{ listId }`. El servidor resuelve los ids (nominado resuelto, `won` según el modo) y
reutiliza `describe`. El orden es el de la fuente: `sort_order` del nominado; en ganadores, de la ceremonia más reciente a la más
antigua. Sin duplicados.

### D3. Para elegir, dos lecturas pequeñas y públicas
`GET /api/me/game-sources/awards` devuelve premios con sus ceremonias; con `?ceremonyId=` devuelve las categorías de esa ceremonia con su
tipo, su cobertura y cuántos participantes resueltos hay. Solo categorías con 4 o más resueltos (en «Ganadores», con 4 o más
ganadores resueltos entre ceremonias). `GET /api/me/game-sources/lists?type=` devuelve las listas oficiales publicadas de ese tipo
con 4 o más ítems. Ambas piden sesión y están acotadas (sin paginar: son decenas).

### D4. El tipo lo fija la fuente
La categoría de un premio trae su tipo (`release_group` → discos, `recording` → canciones, `artist` → artistas); elegirla cambia el
tipo del cuadro, como hace elegir un artista en la discografía. Una lista oficial es de un solo tipo por definición. Los torneos de
músicos no usan estas fuentes.

### D5. Nombre propuesto
La fuente propone el nombre («Nominados a {categoría} · {premio} {año}», «Ganadores de {categoría} · {premio}», el título de la lista);
vale lo mismo que el nombre propuesto de la discografía: se reemplaza si la persona no lo tocó.

### D6. Qué no entra
Criterios libres por género, década o año (el orden de un ranking del catálogo no está resuelto y ya hay listas generadas que lo
cubren), clases de un salón de la fama como fuente propia (entran por premio si su ceremonia tiene categorías), destacar el torneo en
Inicio y las propuestas de curadores.
