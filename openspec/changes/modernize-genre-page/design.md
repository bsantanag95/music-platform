# Diseño

## Context

La página carga la identidad y el árbol en `getGenrePage` y cada sección en su propio `Suspense`. Los retratos, sus créditos y la lista elegida a mano ya
existen para Explorar (`portrait-picks.ts`, `family-portraits.ts`, `PhotoCredits`). Medido el 26-12-2026, solo lectura:

| | Prueba | Real |
|---|---|---|
| Subgéneros del rock, a cualquier nivel | 131 | 131 |
| … con discos | 45 | 26 |
| … con discos o artistas | 55 | 45 |
| Subgéneros del punk con discos | 7 | 0 |
| … con discos o artistas | 9 | 5 |
| Géneros con 4 o más artistas premiados | 7 | 7 |
| Contar discos del árbol del rock, cada nivel | 63–98 ms | 19–45 ms |

## Goals / Non-Goals

**Goals:** los de la propuesta, sin consultas por subgénero y sin JavaScript nuevo en el cliente.

**Non-Goals:** elegir a mano los artistas de cada subgénero.

## Decisions

### D1. «Con música» significa discos o artistas

Un subgénero tiene música si su subárbol tiene al menos un álbum o un artista de tipo conocido. Con la regla de hoy, en la base real el punk no mostraría
ningún subgénero, aunque The Clash y Ramones estén cargados. La cifra que se muestra es la de discos y, sin discos, la de artistas.

### D2. Una lectura del árbol para el Resumen y la pestaña

`src/services/genres/tree.ts` guarda en memoria la taxonomía entera (2.200 géneros y 3.500 relaciones) y resuelve ahí el subárbol y los relacionados; en dos consultas agrupadas lee los discos y artistas distintos de cada nodo **contando su propio
subárbol**. No se pueden sumar los hijos: un disco puede ser de varios. El anidado se arma en memoria. Un género con dos padres aparece bajo cada uno, y un
ciclo se corta al repetir un antepasado. En caché de 10 minutos por género, con tope de entradas.

`childAlbumCounts` queda reemplazada. Se conserva su forma de filtrar la vista (`= ANY(ARRAY(...))`), que es la que usa el índice.

### D3. Orden y qué va en el Resumen

Por discos, después por artistas y después por nombre. El Resumen muestra los subgéneros **directos con música**: los cuatro primeros con foto y hasta 24
en la lista, cada uno con hasta cuatro de sus propios subgéneros. El enlace «Ver los N» lleva a la pestaña y cuenta los de todos los niveles. Los que no tienen
música van solo en la pestaña, plegados.

Alternativa descartada: todos con foto, como en el primer boceto. Mostraba 12 y escondía el resto.

### D4. Artistas de cada subgénero, automáticos

Hasta tres por subgénero, entre los que tienen ese género o un descendiente entre sus 3 primeros de estilo. Orden: primero quien tiene algún disco de
estudio propio; luego quien lo tiene en su primer género; luego seguidores, discos de estudio, nombre e id. Poner antes el disco propio evita que un músico de
sesión encabece rock and roll, como pasa hoy en la base real con el orden de Explorar.

La foto es la del primero de esos tres con foto utilizable (la regla de Explorar, con autor y licencia); sin ninguna, la tarjeta es plana. Una persona no
repite foto entre la portada y las cuatro tarjetas mientras haya otra opción. Una sola consulta para todos los subgéneros visibles.

### D5. Retratos de la portada

Un género que da nombre a una familia usa la lista elegida a mano de Explorar, completada con el orden de D4. La correspondencia va en un mapa pequeño
(`rock` → Rock, `r-and-b` → R&B, soul y funk…). Los demás géneros usan solo D4. Con menos de tres fotos se muestran las que haya; sin ninguna, la portada es solo
texto. Los retratos salen en el Resumen; las otras pestañas usan una cabecera baja, para llegar antes al contenido.

### D6. La frase de la portada sale de Wikipedia

La primera oración del texto guardado, tal cual (Fuentes de datos promete mostrarlo sin modificar), de hasta 280 caracteres; si es más larga o no hay texto en el idioma, no se muestra. Lleva
al lado un enlace «Wikipedia» al bloque «Sobre el género», donde está la atribución completa.

No sirve la descripción corta de Wikidata: en jazz, hip hop y reggae dice solo «género musical», y en rock contradice al artículo sobre la década. Tampoco se
escriben textos propios, que habría que mantener en dos idiomas para cientos de géneros.

### D7. Relacionados en ambos sentidos

- **Viene de**: sus padres, de qué es fusión y quién lo influyó.
- **Mezclado con otros sonidos**: los que son fusión de este género, con música y fuera de su árbol.
- **Influyó en**: los influidos por el género o por cualquiera de sus subgéneros, sin los que ya están en su árbol ni los que descienden de otro de la
  lista. Con música y hasta 9, por discos.

Hay que mirar el árbol y no solo el género: el post-punk declara influencia del *punk rock*, no del *punk*. Los datos traen vínculos discutibles, como rock →
nuevo flamenco; se muestran como los declara MusicBrainz y la curaduría de la taxonomía puede corregirlos.

En el Resumen van las mezclas e «Influyó en», con sus artistas; «Viene de» va al final. En la pestaña van los tres como enlaces. Si el género no tiene
subgéneros, el Resumen muestra «Géneros cercanos» con los tres juntos.

### D8. La pestaña Subgéneros

Se omite si el género no tiene ningún subgénero; `?tab=subgenres` cae entonces al Resumen. Va en segundo lugar. El árbol es una lista anidada en
columnas, sin plegar niveles. En electrónica son 355 géneros, de los que 36 tienen discos: los que no tienen música van en un desplegable al final.

La búsqueda usa `?q=`, como Álbumes y Artistas: un formulario `GET`, sin acentos ni mayúsculas, en los dos idiomas, también sobre los que no tienen
música. Los resultados son una lista plana que dice de qué género cuelga cada uno. Se filtra en memoria sobre la lectura de D2.

Alternativa descartada: filtrar en el cliente. Es más inmediato, pero suma JavaScript y el enlace no se puede compartir.

### D9. Por dónde empezar

Hasta 6 discos de estudio, uno por artista principal. Se usa el primer nivel que llegue a su mínimo:

1. **Valorados**: al menos 6 con 3 valoraciones o más, por promedio (el umbral de Esenciales).
2. **Premiados**: al menos 4 artistas con un disco ganador o en un salón de la fama. Cada disco dice su premio y su año. Orden: salones y premios
   distintos que reunió, después popularidad y después el año más antiguo.
3. **Discos de estudio**, con ese título y sin decir que son un punto de partida. Un disco por artista, en el orden de D4, elegido con D10.

Con 1 y 2 el título es «Por dónde empezar». Una nominación no cuenta. Hoy el segundo nivel alcanza en 7 géneros de cada base; los demás muestran el tercero.

### D10. Disco destacado de un artista

Mejor valorado con 3 valoraciones o más; si no, premiado; si no, el más popular con alguna actividad; si no, el **primero** de estudio. Ninguna regla
sin datos acierta siempre, pero el primer disco es un dato neutro y el último suele ser el peor consejo. La misma función sirve a la tarjeta de artista, a D9 y
a la carátula de cada década.

### D11. Por década

Solo discos de estudio con año, desde dos décadas. Cada una lleva una carátula y enlaza a Álbumes con `decada` y `tipo=studio`. La carátula es de un disco
premiado, valorado o popular de esa década; si no hay, el primero por año con carátula. Se retiran las barras y sus cifras.

### D12. Qué pasa con lo demás

Orden del Resumen: Subgéneros, Por dónde empezar, Tu huella (con sesión), Por década, Artistas, Para descubrir, Listas, Reseñas, Viene de, Sobre
el género y Créditos. «Artistas» usa el orden de D4 en vez de la cantidad de discos, que hoy pone primero a Deep Purple con 507; la pestaña conserva sus
órdenes. Novedades se retira porque eran casi todos singles; siguen en Álbumes con `orden=recientes`.

### D13. Retiro de «Me mueve»

El botón solo guarda el género en el perfil, donde ya existe el editor. Con él se van su ruta, su cliente, el código de error y la cifra de personas. No se
toca `app_user.genres` ni lo que cada persona eligió. El índice de la migración 0059 queda sin uso; retirarlo exige una migración y no estorba.

### D14. Créditos

`PhotoCredits` plegado al final del Resumen con todas las fotos mostradas, como en Explorar. La pestaña Subgéneros no lleva fotos.

## Risks / Trade-offs

- **El orden automático puede elegir artistas poco representativos.** → Se revisan a mano los 15 sonidos en las dos bases antes de cerrar, y la lista de
  Explorar cubre las portadas principales.
- **La página crece**: en el boceto, el rock pasa de 2.144 a unos 3.600 px en escritorio y de 4.830 a 5.400 en el teléfono (el boceto, sin contar el pie). → Aceptado al
  elegir A; lo que más se usa va arriba.
- **Más consultas en el Resumen.** → Todas por lote y tras `Suspense`; se mide con `countQueries` y contra el tiempo de hoy.
- **Una foto retirada puede verse hasta que venza la caché.** → Los artistas y las fotos se guardan 1 hora como máximo, igual que en Explorar.
- **Los nombres en español de algunos géneros** vienen de Wikidata y pueden sonar raros. → Se corrigen en la curaduría, fuera de este cambio.

## Migration Plan

Sin migración. El cambio se puede entregar en dos partes: los grupos 1 a 4 (portada, subgéneros, pestaña y «Me mueve») y los grupos 5 y 6 (discos, décadas y
artistas). Para volver atrás basta revertir el código.

## Open Questions

- Ninguna que impida empezar.
