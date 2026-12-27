# genre-page-subgenres Specification

## Purpose
Subgéneros de un género: cuáles se muestran y con qué artistas, en el Resumen y en la pestaña Subgéneros con su buscador, y sus géneros relacionados en ambos sentidos.
## Requirements
### Requirement: Subgénero con música

Un subgénero SHALL tener música cuando él o alguno de sus descendientes tiene al menos un álbum o un artista de tipo conocido. Su cifra SHALL ser la cantidad de
álbumes distintos de su subárbol y, si no tiene ninguno, la de artistas distintos. Los subgéneros SHALL ordenarse por álbumes, después por artistas y después por
el nombre en el idioma de la página. Un álbum de varios subgéneros SHALL contar una vez en cada uno y una sola vez en su antepasado común.

#### Scenario: Solo artistas

- **WHEN** el punk rock tiene 5 artistas y ningún álbum en el catálogo
- **THEN** aparece como subgénero con música del punk, con «5 artistas»

#### Scenario: Álbum en dos subgéneros

- **WHEN** un álbum es de hard rock y de glam rock
- **THEN** suma 1 en cada uno y 1, no 2, en rock

### Requirement: Artistas de un subgénero

Cada subgénero mostrado en el Resumen SHALL nombrar hasta 3 artistas que lo tengan, a él o a un descendiente, entre sus 3 primeros géneros de estilo. El orden SHALL ser: con
algún álbum de estudio propio, con el género en primer lugar, más seguidores, más álbumes de estudio, nombre e identificador. La cantidad de seguidores SHALL NOT
mostrarse. La foto SHALL ser la del primero de ellos con una foto sin bloquear y con autor, licencia y archivo de origen; sin ninguna, la tarjeta SHALL mostrarse sin
foto. Una foto ya mostrada en la portada o en otra tarjeta SHALL usarse solo si ninguno de los otros tiene una. Las lecturas SHALL hacerse en lote.

#### Scenario: Foto sin licencia

- **WHEN** el primer artista de un subgénero tiene una foto sin licencia guardada y el segundo una completa
- **THEN** la tarjeta usa la foto del segundo y nombra a los dos en su orden

#### Scenario: Sin discos propios

- **WHEN** un artista tiene el género en primer lugar pero ningún álbum de estudio, y otro lo tiene en segundo lugar con 8
- **THEN** el segundo se nombra antes

### Requirement: Subgéneros en el Resumen

El Resumen SHALL empezar por la sección «Subgéneros» con los subgéneros directos con música: los 4 primeros como tarjetas con foto y hasta 24 más en una lista visible, sin
desplegable. Cada uno SHALL enlazar a su página, nombrar a sus artistas y enlazar hasta 4 de sus propios subgéneros con música; si hay más, SHALL indicar cuántos y
enlazar a la pestaña. La sección SHALL ofrecer «Ver los N» hacia la pestaña Subgéneros, donde N cuenta los subgéneros con música de todos los niveles. SHALL omitirse
sin subgéneros con música.

#### Scenario: Muchos subgéneros

- **WHEN** el rock tiene 25 subgéneros directos con música
- **THEN** 4 se ven con foto y los otros 21 en la lista, todos sin pulsar nada

#### Scenario: Subgénero con más de cuatro propios

- **WHEN** el rock alternativo tiene 10 subgéneros con música
- **THEN** se enlazan 4 y «y 6 más» lleva a la pestaña Subgéneros

#### Scenario: Sin subgéneros

- **WHEN** una persona abre k-pop, que no tiene subgéneros
- **THEN** el Resumen no muestra la sección

### Requirement: Géneros relacionados en ambos sentidos

La página SHALL mostrar los géneros de estilo relacionados en tres grupos: **Viene de** (sus padres, aquellos de los que es fusión y los que lo influyeron), **Mezclado con
otros sonidos** (los que son fusión de este género, con música y que no están ya en su árbol) e **Influyó en** (los influidos por el género o por uno de sus descendientes). «Influyó en» SHALL excluir los
géneros de su propio árbol y los que descienden de otro del mismo grupo, mostrar solo los que tienen música y hasta 9, por álbumes. Un género SHALL NOT repetirse dentro de
un grupo y un grupo vacío SHALL omitirse. En el Resumen, «Mezclado con otros sonidos» e «Influyó en» SHALL ir junto a los subgéneros y «Viene de» después; si el
género no tiene subgéneros con música, los tres SHALL mostrarse juntos como «Géneros cercanos».

#### Scenario: Post-punk desde el punk

- **WHEN** el post-punk es subgénero del rock e influido por el punk rock, y una persona abre punk
- **THEN** «Influyó en» incluye post-punk

#### Scenario: Post-punk desde el rock

- **WHEN** una persona abre rock
- **THEN** post-punk aparece entre sus subgéneros y no en «Influyó en»

#### Scenario: Influencia repetida por la rama

- **WHEN** el rock influyó en el metal y en el heavy metal, que es subgénero del metal
- **THEN** «Influyó en» muestra solo metal

### Requirement: Pestaña Subgéneros

La pestaña Subgéneros SHALL mostrar el árbol de descendientes con música del género, a cualquier profundidad y sin niveles plegados, como una lista anidada con la cifra de
cada uno y su enlace. Un subgénero con dos padres dentro del árbol SHALL aparecer bajo cada uno y un ciclo SHALL NOT repetirse. Los que no tienen música SHALL ir
aparte, en un desplegable con su cantidad, por nombre. Debajo SHALL mostrar los tres grupos de géneros relacionados. La pestaña SHALL omitirse cuando el género no tiene
ningún subgénero.

#### Scenario: Tercer nivel

- **WHEN** una persona abre `/es/genre/rock?tab=subgenres`
- **THEN** ve rock alternativo, dentro indie rock y dentro slowcore, cada uno enlazado y con su cifra

#### Scenario: Sin música

- **WHEN** 76 de los 131 subgéneros del rock no tienen álbumes ni artistas
- **THEN** no están en el árbol y «76 todavía sin música» los despliega

#### Scenario: Género sin subgéneros

- **WHEN** una persona abre `/es/genre/k-pop?tab=subgenres`
- **THEN** ve el Resumen con respuesta 200 y ninguna pestaña Subgéneros

### Requirement: Buscar un subgénero

La pestaña SHALL ofrecer una búsqueda por `q` en la URL, que funcione sin JavaScript y coincida, sin distinguir acentos ni mayúsculas, con el nombre en español o en inglés de
cualquier descendiente, tenga o no música. Los resultados SHALL ser una lista plana en el orden de los subgéneros; cada uno SHALL indicar de qué género cuelga. Sin resultados
SHALL mostrar un estado vacío con «Limpiar búsqueda».

#### Scenario: Buscar en el otro idioma

- **WHEN** una persona busca `psychedelic` en la pestaña del rock en español
- **THEN** encuentra rock psicodélico

#### Scenario: Subgénero sin música

- **WHEN** la búsqueda coincide con un subgénero sin álbumes ni artistas
- **THEN** aparece indicando que todavía no tiene música

#### Scenario: Sin coincidencias

- **WHEN** ningún subgénero coincide
- **THEN** la pestaña lo dice y ofrece «Limpiar búsqueda»

