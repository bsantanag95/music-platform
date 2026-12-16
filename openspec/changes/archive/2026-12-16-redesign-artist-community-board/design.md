## Context

`ArtistCommunitySection` (servidor) recibe la discografía que la portada ya carga. Cada disco trae
`community: { average, score, count }`: la cantidad está siempre y `average`/`score` solo con 5 valoraciones. El tier usa
`average` interpolado (`communityTierScore`, ADR 0081); el resto del sitio muestra `score` (ADR 0088). Torneos es una
sección aparte debajo, en su propio `Suspense`.

Medido a 1440 px: Sabrina Carpenter (sin votos suficientes) 478 px; Mötley Crüe 1009 px. El mockup A da 545 y 767 px.

## Goals / Non-Goals

**Goals:** que la falta de votos lleve a votar; que letra y nota no se contradigan; reunir lo que hace la comunidad.

**Non-Goals:** comparar el tier propio con el de la comunidad; cambiar el umbral de 5; cambiar `/artist/<id>/tier-lists`;
cambiar la sección Torneos de disco y canción.

## Decisions

**D1 · El nivel sale de `community.score`.** Es la nota que se ve en la insignia, y ya existe con el mismo umbral. El
nivel es el tramo de `SCORE_BANDS` que la contiene. Alternativa descartada: mostrar la nota interpolada, que daría dos
notas de la comunidad para el mismo disco. Un ADR nuevo lo registra; el 0081 no se reescribe.

**D2 · Valorar con `AlbumQuickActions`.** Es el menú que ya usa la discografía, con sus estrellas y su invitación sin
sesión. Gana `onRatingSettled`, que avisa cuando la valoración cambió y ya no queda nada abierto. Va sin marcas precargadas (`authenticated`): las pide al abrirse y la sección no suma consultas. La carátula sigue
llevando al disco. Alternativa descartada: estrellas bajo cada carátula, demasiado chicas para el dedo en tres columnas.

**D3 · Después de valorar, `router.refresh()` al cerrar el menú** si cambió la valoración. El conteo, la nota y el nivel
los decide el servidor. Alternativa descartada: sumar 1 en el cliente, que no sabe la nota al llegar a 5. El refresco no
debe cerrar el menú ni mover el foco, y la grilla de la discografía, que guarda sus marcas en estado propio, se revisa
para que no quede con la valoración anterior.

**D4 · Límite de discos sin nivel.** Hasta 12 a la vista; el resto, en un desplegable «Ver los N restantes». Orden: más
valoraciones primero y, a igualdad, el más reciente; sin año, al final.

**D5 · Niveles vacíos.** Los que están por debajo del último nivel con discos se juntan en una línea. Los que quedan por
encima o en medio siguen como franja angosta, para que el salto se vea.

**D6 · La propia, en un bloque.** `getOwnArtistTierList` devuelve `{ id, audience, placedCount, preview }` sobre lo
que encuentra `findOwnArtistTierList`, con `tierPreviewsFor` sobre un solo id. La lista de otras personas excluye al dueño que mira para no repetirla; la página
completa la sigue incluyendo. El ancla `#tier-lists`, destino de la intención de ADR 0079, pasa al bloque propio, que
existe siempre que haya discos.

**D7 · Torneos dentro.** `EntityTournamentsSection` separa el contenido del marco: disco y canción conservan el suyo, y
el artista usa el contenido con encabezado h3 en la columna. Cada bloque va en su `Suspense` para no demorar el tier.

**D8 · Artista sin discos pero con torneos.** Antes Torneos aparecía igual, porque era otra sección. Se conserva:
Comunidad muestra solo ese bloque, a una columna.

## Risks / Trade-offs

- [Algún disco cambia de letra] → solo cerca de un corte, y ahora coincide con su nota visible.
- [En móvil, lo propio queda debajo del tier] → sin votos son 9 carátulas en 3 columnas; aceptado en el mockup.
- [Sin votos la sección crece de 478 a 545 px] → a cambio muestra los discos y cómo valorarlos.
- [El estado vacío de Torneos se conoce después de cargar] → el bloque no reserva espacio: va último en la columna.
