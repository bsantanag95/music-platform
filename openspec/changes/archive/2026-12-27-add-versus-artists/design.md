## Context

`add-versus-albums` (ADR 0099) dejó el formato `versus`: cruces independientes, dos lados en `tournament_side` y `artist_id` preparado con un `CHECK`
que exigía disco. Las reglas del juego (`src/lib/brackets/versus.ts`) no saben qué es un lado ni qué es un participante.

## Goals / Non-Goals

**Goals:** duelo de dos artistas por canciones o por discos, con todo lo que ya tiene el formato, sin reglas nuevas de juego.

**Non-Goals:** en vivo, torneos oficiales, video, y armar solo una discografía que no está en el catálogo.

## Decisions

### D1. Tres modos, derivados y no guardados

`album-songs`, `artist-songs` y `artist-albums`. Salen de lo que ya está en la base: el tipo del lado y `tournament.entity_type`. No se agrega una columna
que podría contradecirlos. `VERSUS_MODES` y `versusModeOf` viven con las reglas; todo lo demás pregunta por el modo, no por el tipo.

### D2. Esquema

Una migración que quita `chk_tournament_side_album` (queda `chk_tournament_side_single`: disco **o** artista), agrega la unicidad del artista en un torneo y
deja que un `versus` sea de canciones o de discos. Que un duelo de discos enteros tenga artistas a los lados lo garantiza el servicio: es una regla
entre dos tablas y no cabe en un `CHECK`.

### D3. Qué es «de» un artista

Una canción o un disco es de un artista si tiene un crédito suyo, principal o invitado. Si también tiene uno del otro, **no compite**: no se sabría a quién
le suma. La misma regla para canciones y discos, en el alta y en el servidor. Los participantes traen `artistIds` para que el alta lo diga.

_Alternativa:_ exigir que esté en su discografía principal. Descartada: dejaría fuera sencillos y colaboraciones que quien crea puede querer.

### D4. De dónde salen las canciones de un artista

Pueden ser miles y el catálogo solo conoce las de los discos que alguien abrió. Entonces:

- **Propuesta:** hasta 10 canciones de sus discos principales con pistas guardadas, de la mejor a la peor (nota de quien crea; después la media de la casa;
  después su lugar en el disco y el disco), sin intros ni interludios y sin repetir título (la misma canción en dos discos). Sin notas, ese desempate alterna
  discos: la primera de cada uno, luego la segunda; si no, serían diez del primer disco.
- **Agregar:** la lista de sus discos principales; abrir uno muestra sus canciones y las trae si faltan, con el pedido que ya existe por disco.

No se traen discos por adelantado: cada uno es un turno de la cola de MusicBrainz, y quien crea sabe cuáles quiere.

_Alternativa:_ mostrar las 300 mejor valoradas en una lista. Descartada: larga, y no tiene lo que nadie abrió.

### D5. Discos de un artista

Los de su sección principal (como las tier lists y los cuadros). Esa sección incluye los EP, y un EP frente a un álbum es un cruce desparejo: se proponen fuera, como las
intros, salvo que sin ellos queden menos de 3. Las canciones propuestas siguen la misma regla. El orden de salida es el inicial: el primero contra el primero.

### D6. Armado

Por orden solo existe con discos y en `album-songs`; entre canciones de una discografía no dice nada. Por canciones se empieza por fuerza. Lo demás (3 a 20
cruces, máximo del lado más corto, intercambio a mano, edición antes de jugar) no cambia. Al editar, la base son los cruces guardados.

### D7. Color e imagen de un artista

El color es el de la carátula que ya lo representa (`resolveArtistPortraitCovers`); sin él, el de reserva. En el juego, cada campo lleva la carátula de la
canción o el disco del cruce y el nombre del artista: no hace falta su foto. En el marcador y el resultado va su foto con autor y licencia a la vista.

### D8. Nombres

El formato, la pestaña y la dirección siguen siendo «Canción por canción». Un duelo de discos enteros se nombra «Disco por disco» donde se dice qué es (la
partida, el torneo, Mis juegos, la actividad, la imagen). Una pestaña más dividiría una lista corta.

### D9. Ficha y exclusiones

El duelo aparece en la sección Torneos de los dos artistas, con el marcador de la comunidad, y no en la ficha de cada disco que compitió. Siguen fuera
los rankings de cuadros: gana un artista y los participantes son otra cosa.

## Risks / Trade-offs

- **Un artista recién llegado no tiene canciones guardadas** → la propuesta sale vacía y el alta dice que abra un disco.
- **Código que supone lados que son discos** → el modo viaja con los lados y `tsc` marca cada lugar; el smoke recorre los tres modos.
- **Otra rama toma el mismo número** → se confirma contra `main` antes de integrar.

## Migration Plan

Aditiva, antes del despliegue. Volver atrás exige borrar primero los duelos de artistas.

## Open Questions

Ninguna que bloquee.
