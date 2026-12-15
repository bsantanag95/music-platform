## Why

Las tier lists y los torneos hacen del puntaje 1–100 una pieza central, pero la comunidad no tiene nota en esa
escala en ninguna parte: la cabecera de un álbum o una canción solo muestra la media en estrellas, y la spec actual
prohíbe convertirla. El puntaje propio ya quedó a la par de las estrellas en el panel (`surface-detailed-score-input`);
falta el otro lado: ver de un vistazo qué nota le da la comunidad.

## What Changes

- Nueva **nota de la comunidad** de un álbum o de una canción: promedio de las valoraciones donde cada una aporta su
  puntaje detallado o, si solo puso estrellas, el centro de su banda; entero de 1–100; solo con al menos 5 valoraciones.
- Nueva **insignia circular** arriba a la derecha de la identidad (título y artista) del álbum y de la canción: solo el
  número, sin texto ni «/100», con el borde en el color del nivel. Discreta: no compite con el título. Bajo el umbral no
  se dibuja nada.
- La media en estrellas de la franja de comunidad se mantiene; la insignia no la reemplaza.
- Se levanta la regla «las medias de la comunidad no se convierten a 1–100» de `rating-display` y el escenario «Sin media
  del puntaje detallado» de `album-community-stats`.

Fuera de alcance (fases siguientes): columna «Media» de la discografía, tarjetas de álbum y Explora, y puntuar en 1–100
desde la lista de canciones.

## Capabilities

### New Capabilities
- `community-score-badge`: cálculo de la nota de la comunidad 1–100 y su insignia en las cabeceras de álbum y canción.

### Modified Capabilities
- `album-community-stats`: el bloque ya no prohíbe una nota 1–100 de la comunidad (la franja sigue sin celda `/100`).
- `rating-display`: las medias de la comunidad dejan de estar vetadas en 1–100; la insignia lleva color de nivel.

## Impact

- `src/services/catalog/album-community{,-shared}.ts` y `song-community.ts`: agregado por estrellas con suma de
  puntajes; función pura `communityScore`.
- Componente nuevo `CommunityScoreBadge`; `AlbumIdentity` y `SongIdentity` reciben la insignia; páginas de álbum y canción.
- Mensajes `catalog.json` es/en (etiqueta accesible), `client-messages.json`, docs (`ratings-and-reviews.md`, ADR),
  Ayuda (`info.json`) si describe la media de la comunidad. Sin migración.
