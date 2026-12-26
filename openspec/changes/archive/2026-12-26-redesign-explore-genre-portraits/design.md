# Diseño

## Context

`artist` ya guarda la foto con su autor, licencia y archivo de Commons, y `PhotoCredits` ya resuelve el crédito plegado en Torneos. Falta decidir
a quién mostrar. Consulta de solo lectura del 26-12-2026, artistas con foto sobre los que tienen la familia entre sus 3 primeros géneros:

| Familia | Prueba | Real | | Familia | Prueba | Real |
|---|---|---|---|---|---|---|
| Rock | 303/353 | 218/253 | | Clásica | 23/23 | 3/3 |
| Metal | 61/81 | 62/71 | | Experimental | 6/7 | 2/3 |
| Punk y hardcore | 20/27 | 5/5 | | Ambient y new age | 4/5 | 1/1 |
| Jazz | 30/34 | 21/22 | | Reggae, ska y dub | 8/9 | 15/18 |
| Latina | 11/11 | 98/123 | | K-pop y Corea | 8/8 | 5/5 |

Hay fotos en todas las familias, pero **los artistas del boceto casi no están en la base real**: David Bowie, Ella Fitzgerald, Miles Davis, Bach o
Buckethead no existen ahí, y The Rolling Stones o Kendrick Lamar existen sin foto.

## Goals / Non-Goals

**Goals:** los de la propuesta, con una sección que se vea bien también en una base con pocos artistas.

**Non-Goals:** elegir artistas desde una pantalla de administración, o rotarlos entre visitas.

## Decisions

### D1. Lista elegida a mano, con respaldo automático

`src/services/discovery/portrait-picks.ts` declara por familia los MBID candidatos, en orden, con su nombre como comentario. Se muestra el primero
que está en la base con foto utilizable; una escena toma los tres primeros. Si no alcanzan, completa el orden automático de D2.

Decidir quién representa a un género es una decisión editorial, como la lista de escenas. Alternativas descartadas:

- *Solo automático*: por discos de estudio, Pop sería Karel Gott. Hoy no hay seguidores ni valoraciones suficientes para algo mejor.
- *Tabla con pantalla de administración*: mucha obra para una lista que cambia pocas veces al año.

Lista propuesta. Los primeros de cada fila son los del boceto, salvo The Clash (la foto de My Chemical Romance es muy oscura); los demás son
respaldo:

| Sonido | Candidatos |
|---|---|
| Rock | The Rolling Stones, David Bowie, Queen |
| Metal | Black Sabbath, Metallica, Iron Maiden |
| Punk y hardcore | The Clash, My Chemical Romance, Ramones |
| Pop | Sabrina Carpenter, Taylor Swift, Madonna |
| Electrónica | FKA twigs, Daft Punk, Aphex Twin |
| Hip hop | Kendrick Lamar, Snoop Dogg, Missy Elliott |
| R&B, soul y funk | SZA, Mary J. Blige, Aretha Franklin |
| Jazz | Ella Fitzgerald, Miles Davis, John Coltrane |
| Blues | John Lee Hooker, B.B. King, Muddy Waters |
| Folk y cantautor | Phoebe Bridgers, Bob Dylan, Joni Mitchell |
| Country | Waylon Jennings, Dolly Parton, Johnny Cash |
| Clásica | Johann Sebastian Bach, Wolfgang Amadeus Mozart, Clara Schumann |
| Experimental | Buckethead, Laurie Anderson, John Zorn |
| Ambient y new age | Deep Forest, Brian Eno, Enya |
| Reggae, ska y dub | Freddie McGregor, Bob Marley, Jimmy Cliff |

| Escena | Candidatos |
|---|---|
| K-pop y Corea | JENNIE, j-hope, KISS OF LIFE, BTS |
| J-pop y Japón | =LOVE, Hikaru Utada, YOASOBI, Perfume |
| Latina | Bad Bunny, Santana, Farruko, Shakira |
| Canción y folclore de Europa | Celtic Woman, Gilbert Bécaud, Christy Moore |
| Brasileña | Caetano Veloso, Gilberto Gil, Elis Regina |
| Flamenco, España y Portugal | Rosalía, Paco de Lucía, Camarón de la Isla |

Las demás escenas usan solo el orden automático hasta que se les elija lista.

### D2. Orden automático

El que ya usa `scene-highlights.ts`: primero quien tiene la familia en su primer género, luego seguidores, discos de estudio propios, nombre e
id, y ahora solo con foto. Un artista no representa a dos sonidos: se asignan en el orden de la taxonomía y primero todos los elegidos a mano, para
que un respaldo automático no se quede con el elegido de otra familia. Entre sonidos y escenas sí puede repetirse.

### D3. Qué es una foto utilizable

Tiene `photo_url`, autor, licencia y archivo de origen, y `photo_blocked_at` es nulo: la misma regla que los duelos. Sin esos datos no se puede dar el crédito que exige la licencia.

Si una familia de sonido no tiene ninguna, su tarjeta es plana con el nombre. Una escena sin fotos queda con nombre, artistas y géneros, como hoy.
No se vuelve al mosaico de carátulas: `family-covers.ts` se retira, y con él una consulta de cerca de 1 s en frío.

### D4. Los nombres de la escena son los de sus fotos

Los artistas nombrados siguen el mismo orden que las fotos. Si hay menos de tres con foto, los nombres se completan con los siguientes sin foto.

### D5. Una lectura por visita, en caché

`family-portraits.ts` resuelve sonidos y escenas juntos, con pocas consultas en total y no una por familia, y 6 horas de caché en memoria como
hoy. Un error no se guarda: la portada pinta tarjetas planas y reintenta en la próxima visita. Si se retira una foto, `takedown-artist-photo.ts`
la quita de la base, pero la portada puede seguir mostrándola hasta 6 horas; por eso los retratos se guardan **1 hora como máximo**: media hora
fresca y media más mientras se recalcula.

### D6. Composición

- Escritorio y tableta: filas de 4, 5 y 6 tarjetas, de 270, 200 y 164 px de alto (210, 160 y 132 px por debajo de 1024). El orden es el de la
  taxonomía, así que cambia respecto del boceto: Rock, Metal, Punk y hardcore y Pop van en la primera fila.
- Con otro número de sonidos se llenan en ese orden y una fila nunca queda con una sola tarjeta: la última de la fila anterior baja con ella.
- Teléfono (menos de 768 px): la primera a todo el ancho y las demás en dos columnas. Si la última queda sola, ocupa el ancho.
- Escenas: cuatro columnas, dos en tableta y en teléfono; en el teléfono se ven dos fotos y no tres.
- Cada elegido puede declarar su punto de encuadre (`focus`) para no cortar caras; sin él, `50% 22%`.
- Velo bajo el nombre, como hoy, para garantizar el contraste. La foto se aclara y crece un poco al pasar el mouse; con
  `prefers-reduced-motion` no crece.

Se construye en el servidor, sin JavaScript en el cliente. Las fotos son decorativas (`alt=""`): el enlace se nombra con la familia. Se cargan con
`loading="lazy"`, a los 500 px que ya pide `COMMONS_THUMB_WIDTH`.

### D7. Créditos

`PhotoCredits` con `collapsed`, al final de la sección, con todas las fotos mostradas. Es el patrón de Torneos y de los perfiles, aceptado en
`data-licensing.md`. El componente vive en `components/duels` con el tipo de un duelo; se reutiliza sin moverlo.

### D8. Traer a los artistas que faltan

`scripts/load-genre-portraits.ts` recorre la lista: crea el artista por MBID si falta y completa perfil, géneros y foto con los servicios que ya
existen, por la cola de MusicBrainz y Wikimedia. No carga discografías. Es repetible, tiene `--dry-run` y al final informa qué queda sin foto. Es
la forma de que la base real se parezca al boceto; sin correrlo, la sección funciona con el respaldo automático.

## Risks / Trade-offs

- **La lista es una opinión.** → Está en un solo archivo, y este documento la muestra para revisarla antes de implementar.
- **Cargar artistas suma a las escenas.** Japón tiene 3 artistas en la base real; con la lista llegaría al mínimo de 5 y pasaría a verse. → Es el
  efecto deseado, pero se comprueba qué escenas aparecen antes y después.
- **Una foto puede cambiar en Commons o ser mala.** → Hay varios candidatos, y el equipo ya puede sustituir fotos desde la moderación.
- **La sección crece**: en el boceto, de 830 a 1.342 px en escritorio y de 1.508 a 1.861 px en el teléfono. → Aceptado al elegir B.
- **Los nombres en otra escritura** siguen como en el resto del sitio.

## Migration Plan

Sin migración. Se despliega el código y después, con confirmación, se corre el script en la base real. Para volver atrás basta revertir el código:
los artistas cargados son datos normales del catálogo.

## Open Questions

- ¿Los candidatos de D1 son los adecuados? Hay que confirmarlos antes de implementar.
