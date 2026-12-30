## ADDED Requirements

### Requirement: El índice local responde antes que MusicBrainz

En Artistas y Álbumes, si el índice local está configurado, una búsqueda con texto y sin más filtros que Solista o Grupo, categorías o década SHALL
responderse con el índice, y lo que otros requisitos dicen de la respuesta de MusicBrainz SHALL valer para la del índice. SHALL preguntarse a MusicBrainz
cuando el índice no está configurado, falla o supera su tiempo máximo, cuando no encuentra ningún nombre igual o que contenga el texto, cuando hay otros
criterios o un separador explícito, y cuando la petición lo pide. Un fallo del índice SHALL NOT mostrarse como error si MusicBrainz responde. Si el índice solo
tiene nombres parecidos y MusicBrainz no trae nada o falla, SHALL mostrarse lo parecido.

#### Scenario: Disco conocido por el índice
- **WHEN** una persona busca `rumours` en Álbumes y el disco de Fleetwood Mac no está en el catálogo propio
- **THEN** aparece sin ninguna solicitud a MusicBrainz

#### Scenario: Nombre que el índice no tiene
- **WHEN** una persona busca un artista añadido a MusicBrainz después de la última carga
- **THEN** la búsqueda pregunta a MusicBrainz y lo muestra

#### Scenario: Índice caído
- **WHEN** la base del índice no responde
- **THEN** la búsqueda sigue con MusicBrainz, sin aviso de error

#### Scenario: Sin índice
- **WHEN** `MB_INDEX_DATABASE_URL` no está definida
- **THEN** la búsqueda se comporta como antes de este cambio

### Requirement: Total acotado y búsqueda ampliada

Cuando el índice alcanza su tope de candidatos o no recorre todas las coincidencias, la respuesta SHALL marcar el total como acotado y la página SHALL decir «más de» una cifra redondeada hacia abajo
en lugar de una exacta. «Cargar más» SHALL seguir en la fuente con la que empezó la lista. Al final de una lista que vino del índice, la página SHALL ofrecer buscar también en
MusicBrainz, que repite la búsqueda con esa fuente.

#### Scenario: Muchos homónimos
- **WHEN** una persona busca `love` en Álbumes y responde el índice
- **THEN** la página dice «más de 300» o la centena que corresponda y «Cargar más» trae los siguientes del índice

#### Scenario: Buscar también en MusicBrainz
- **WHEN** la persona pulsa ese enlace
- **THEN** ve los resultados de MusicBrainz para el mismo texto y filtros

## MODIFIED Requirements

### Requirement: Presupuesto de MusicBrainz por tipo

Cada búsqueda SHALL limitar sus solicitudes a MusicBrainz según el tipo: **Artistas**, una
búsqueda de artistas, y ninguna si responde el índice local; **Álbumes**, una búsqueda de
release-groups, y ninguna si responde el índice local; **Usuarios**, ninguna;
**Canciones**, una búsqueda de artistas para detectar la interpretación, como máximo un browse de
discografía por interpretación probada (solo si no hay créditos locales) y como máximo dos
búsquedas de recordings (una por interpretación). Ninguna búsqueda SHALL hacer browse de
apariciones de una grabación (`/release?recording=`), tampoco en **Canciones con `purpose=pick`**.
"Cargar más" SHALL costar una solicitud, o ninguna en una lista que vino del índice. Todas las búsquedas SHALL compartir la caché TTL del
cliente de MusicBrainz.

#### Scenario: Buscar un artista
- **WHEN** una persona busca `Sabrina Carpenter` en Artistas con la caché fría y sin índice local
- **THEN** se emite exactamente una solicitud a MusicBrainz

#### Scenario: Consulta repetida
- **WHEN** la misma búsqueda de álbumes se repite dentro de la TTL
- **THEN** no se emite ninguna solicitud a MusicBrainz

#### Scenario: Canciones en modo de elección
- **WHEN** se busca `megadeth rust in peace` en Canciones con `purpose=pick` y la caché fría
- **THEN** no se emite ningún browse de apariciones (`/release?recording=`) y el total de solicitudes a
  MusicBrainz es como mucho cuatro (artistas, un browse de discografía, dos búsquedas de recordings)

#### Scenario: Canciones sin modo de elección
- **WHEN** se busca `pink floyd time` en Canciones (sin `purpose`) con la caché fría
- **THEN** el total de solicitudes a MusicBrainz es como mucho cuatro (artistas, un browse de
  discografía, dos búsquedas de recordings) y ninguna es un browse de apariciones

#### Scenario: Buscar un artista con el índice
- **WHEN** una persona busca `Sabrina Carpenter` en Artistas y el índice local la encuentra
- **THEN** no se emite ninguna solicitud a MusicBrainz
