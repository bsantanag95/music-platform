## REMOVED Requirements

### Requirement: Cifras de la cabecera

**Reason**: las cantidades no ayudan a elegir y la «década de auge» contaba directos, recopilatorios y singles.

**Migration**: las cifras de cada subgénero están en la pestaña Subgéneros (`genre-page-subgenres`); las demás no se reemplazan.

### Requirement: Árbol del género

**Reason**: los subgéneros dejan de ser una lista lateral.

**Migration**: lo reemplaza la capacidad `genre-page-subgenres`.

### Requirement: Rieles de Esenciales y Novedades

**Reason**: Esenciales casi nunca llega a su mínimo y Novedades mostraba sobre todo singles.

**Migration**: los reemplaza «Por dónde empezar»; las novedades siguen en la pestaña Álbumes con `orden=recientes`.

## ADDED Requirements

### Requirement: Por dónde empezar

El Resumen SHALL mostrar hasta 6 álbumes de estudio del género o de sus subgéneros, uno por artista principal, con carátula, título, artista y año. SHALL usar el primer nivel
que alcance su mínimo: (1) **valorados**, si hay al menos 6 con 3 valoraciones o más, por promedio; (2) **premiados**, si al menos 4 artistas tienen un álbum ganador
de un premio o incluido en un salón de la fama, cada uno con el nombre del premio y su año; (3) los álbumes destacados de los artistas del género. En los niveles 1 y 2 el
título SHALL ser «Por dónde empezar»; en el 3, «Discos de estudio». Una nominación sin premio SHALL NOT contar. La sección SHALL ofrecer «Ver todos» hacia
`?tab=albums&tipo=studio` y SHALL omitirse sin álbumes de estudio.

#### Scenario: Premiados

- **WHEN** el género no tiene álbumes con valoraciones suficientes y 13 artistas tienen un álbum premiado
- **THEN** muestra 6 bajo «Por dónde empezar», de artistas distintos y cada uno con su premio

#### Scenario: Sin valoraciones ni premios

- **WHEN** el metal tiene álbumes de estudio pero ninguno valorado ni premiado
- **THEN** muestra hasta 6 bajo «Discos de estudio», sin motivo

#### Scenario: Solo nominaciones

- **WHEN** los álbumes del género fueron nominados pero ninguno ganó
- **THEN** no se usa el nivel de premiados

#### Scenario: Solo artistas

- **WHEN** el género tiene artistas y ningún álbum
- **THEN** la sección no aparece

## MODIFIED Requirements

### Requirement: Distribución por década

El Resumen SHALL mostrar «Por década» cuando los álbumes **de estudio** del género abarquen al menos dos décadas: una entrada por década, de la más antigua a la más reciente, con la
carátula de un álbum de esa década y el año de inicio. El álbum SHALL ser, en este orden, el mejor valorado con 3 valoraciones o más, uno premiado, el más popular o el
primero por año con carátula. Cada entrada SHALL enlazar a `?tab=albums&tipo=studio&decada=<año>` y tener un nombre accesible con la década. SHALL omitirse con menos de dos décadas.

#### Scenario: Varias décadas

- **WHEN** el género tiene álbumes de estudio de las décadas de 1970, 1980 y 1990
- **THEN** se ven tres entradas y cada una enlaza a la pestaña Álbumes filtrada por esa década y por estudio

#### Scenario: Una década solo con recopilatorios

- **WHEN** los únicos álbumes de los años 2010 son recopilatorios y directos
- **THEN** 2010 no aparece

### Requirement: Artistas en el Resumen

El Resumen SHALL mostrar hasta 8 artistas del género con su foto, o la carátula de respaldo, y su nombre, en el orden de «Artistas de un subgénero» (`genre-page-subgenres`), empezando
por los de la portada, y «Ver todos» hacia la pestaña Artistas. La cantidad de álbumes SHALL NOT decidir el orden. SHALL omitir la sección si no hay artistas.

#### Scenario: Ver todos los artistas

- **WHEN** el género tiene 40 artistas
- **THEN** el Resumen muestra 8 y «Ver todos» lleva a `?tab=artists`

### Requirement: Secciones que se omiten sin datos

Toda sección del Resumen SHALL omitirse por completo cuando su lectura devuelva menos de su mínimo; el Resumen SHALL
NOT mostrar encabezados de sección sin contenido. Las lecturas SHALL aplicar los umbrales en el servicio, de modo que
una sección bajo su umbral no se renderice aunque el componente reciba datos vacíos.

#### Scenario: Género con pocos datos

- **WHEN** un género tiene 2 álbumes sin valoraciones ni listas ni reseñas
- **THEN** el Resumen muestra la cabecera, los géneros relacionados, «Discos de estudio» si alguno lo es y los artistas, y ninguna otra sección
