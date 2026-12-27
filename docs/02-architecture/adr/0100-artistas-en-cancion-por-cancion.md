# ADR 0100 — Los lados de «Canción por canción» pueden ser artistas

## Estado

Aceptado (2026-12-27). Amplía el ADR 0099, que dejó la tabla lista; sus reglas de juego no cambian.

## Contexto

Dos artistas se comparan de dos maneras: por sus canciones o por sus discos. En la segunda el disco se vota entero, porque la pregunta es quién tiene la mejor
discografía. Un artista puede tener miles de canciones, y el catálogo solo guarda las de los discos que alguien abrió.

## Decisión

- **Mismo formato.** `tournament_side` guarda dos artistas, y los participantes son canciones o discos. El modo (`albumSongs`, `artistSongs`,
  `artistAlbums`) **se deduce** del tipo de los lados y de `tournament.entity_type`: una columna aparte podría contradecirlos.
- **Lo que es de los dos no compite.** Pertenece a un artista lo que tiene un crédito suyo, principal o invitado; si también lo tiene del otro, sumaría a
  ambos. Lo comprueba el servidor al crear y al editar.
- **Se parte de una propuesta corta y no se trae nada por adelantado.** Hasta 10 canciones por artista de lo ya guardado. Las demás se agregan abriendo un disco,
  que trae sus pistas en ese momento: traer una discografía entera serían decenas de turnos de la cola de MusicBrainz para usar diez canciones.
- **«Disco por disco» es un nombre, no otra pestaña.** Se dice en la partida, el torneo, Mis juegos, la actividad y la imagen.

## Consecuencias

- El tipo de los lados ya no se puede suponer: viaja con ellos (`VersusSides.mode`, `TournamentListItem.sideType`, `BracketProgress.versus.sideType`).
- Que un duelo de discos enteros tenga artistas a los lados es una regla entre dos tablas; la garantiza `createVersus`, no un `CHECK`.
- La propuesta de un artista poco visitado sale corta o vacía hasta que alguien abra sus discos.
- Un artista con un duelo no se puede borrar (`RESTRICT`), como ya pasa con un disco.
- Quedan fuera: en vivo, torneos oficiales y video para compartir.
