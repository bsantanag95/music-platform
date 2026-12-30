## Context

El plan de tres fases está en `openspec/changes/archive/2026-12-29-redesign-explore-cross-phase1/design.md`. Las dos primeras están publicadas. La página de géneros no se
dibujó en las maquetas: solo su enlace. La maqueta de este documento es la descripción de D3 y D6.

### Lo que dicen los datos

Medido el 2026-12-30 en la base de prueba (`music_platform_scratch`), en solo lectura. Hay que repetir la medición con datos de producción.

| Qué | Valor |
| --- | --- |
| Géneros de estilo | 2200 |
| Con música (álbum o artista propio o de un descendiente) | 344 |
| Con nombre en español | 362; entre los que tienen música, 110 se llaman distinto en los dos idiomas |
| Sin familia | 11, ninguno con música |
| Letras con géneros, en español | 23; la mayor, R, con 34; Q, U y X vacías |
| Familias con más géneros con música | Rock 75, Electrónica 64, Pop 44, Hip-hop 38 |
| Calcular los que tienen música | 135–179 ms |
| Fotos utilizables por familia | sonidos: 3 elegidas a mano, Blues 2; escenas: 3 en seis, 1 en cuatro y ninguna en tres; otras formas: ninguna |

## Goals / Non-Goals

**Goals:** encontrar un género por su nombre; no prometer lo que el catálogo no tiene; ninguna consulta nueva por visita.

**Non-Goals:** los de la propuesta.

## Decisions

### D1. Se listan los géneros con música; el buscador llega a todos

La lista muestra los 344 géneros con música, con la regla que ya usa la pestaña Subgéneros (`hasMusic`: un álbum o un artista, propio o de un descendiente). Con los
2200, cinco de cada seis enlaces llevarían a una página vacía.

Los otros 1856 existen y tienen página, así que el buscador los encuentra y los marca «Aún sin música en el catálogo». Quien busca un género raro sabe que se
reconoce y que falta música, en vez de creer que no existe.

Por eso el título es **«Géneros de la A a la Z»** y no «Todos los géneros…», como decía la maqueta. Debajo, una línea: «344 géneros con música en el catálogo. El
buscador encuentra también los que aún no la tienen».

*Alternativas descartadas:* los 2200 a la vista, y un interruptor para verlos, que añade un control para una lista que nadie recorre entera.

### D2. La dirección es `/genres`

Es el plural de `/genre/<slug>`, como `/tournaments` o `/lists`. Las migas son Inicio › Explorar › Géneros. La página no depende de que Explorar esté activado,
igual que la de un género; si está apagado, las migas omiten ese tramo.

### D3. Una página con índice de letras, sin paginar

- **Lista:** un `h2` por letra y, debajo, los géneros en columnas (una en el teléfono, dos desde `sm`, tres desde `lg`, cuatro desde `xl`), con áreas táctiles de 44 px.
- **Índice de letras:** la A–Z con enlaces a cada grupo, fijo al desplazarse. Una letra sin géneros se ve apagada y no es un enlace. En el teléfono se desplaza en
  horizontal sin ensanchar la página. Con un solo grupo se omite: no hay a dónde saltar.
- **Orden:** el del idioma activo, sobre el nombre que se ve. La letra se saca sin acentos ni signos iniciales: «ópera» va en la O y «ʻōteʻa» también. Lo que empieza
  por cifra va en «#», al final, y solo si hay alguno.
- **Mayúscula inicial**, como en el selector de género de la década: MusicBrainz los guarda en minúscula. La función `capitalize` pasa de `explore/page.tsx` a `names.ts`.
- **Nombres repetidos:** si dos géneros se ven igual en el idioma activo (hoy, «guaracha»), se añade el nombre de MusicBrainz a los dos.
- **Sin cifras por género.** Aquí se busca por nombre; el conteo diría qué se ha explorado, no cuánto pesa el género.

Son 344 enlaces, así que van sin precarga (`prefetch={false}`): de lo contrario cada visita pediría decenas de páginas. La lista completa cabe en una
página aunque todos llegaran a tener música; la tarea 1.4 mide ese caso.

*Alternativa descartada:* una página por letra. Obliga a adivinar si es «Rock psicodélico» o «Psychedelic rock».

### D4. Búsqueda y filtro en un formulario, con la dirección como estado

Un formulario GET con el texto (`q`) y la familia (`familia`), como el de la pestaña Subgéneros. Así funciona sin JavaScript, se comparte y Atrás funciona.

- La búsqueda mira los dos idiomas, sin acentos ni mayúsculas (`normalizeSearchText`, que además trata los guiones como espacios: «hip hop» encuentra «hip-hop»), y ordena: nombre exacto, los que empiezan igual y el resto. Con resultados no hay
  letras: es una lista corta. Si coincidió el nombre del otro idioma, el resultado lo muestra al lado: buscar «progressive» y ver «Rock progresivo» necesita explicación.
- El desplegable agrupa las familias en «Por sonido», «Por escena» y «Otras formas», y ofrece solo las que tienen algún género con música. Un género
  con varias familias sale en cada una.
- Los dos se combinan. Una familia desconocida se ignora; un texto de más de 60 caracteres se recorta. Ninguna dirección rompe la página.
- Sin resultados, un mensaje y un enlace para quitar los filtros.

*Alternativa descartada:* filtrar en el navegador mientras se escribe. Manda la taxonomía entera (65 KB) a cada visita y duplica la búsqueda.

### D5. Se calcula una vez y se guarda diez minutos

`tree.ts` ya guarda la taxonomía completa en memoria. Se añade una consulta con los géneros que tienen algún álbum o artista propio y se sube por «subgénero de» en
memoria. El resultado se guarda diez minutos, como el árbol, y no depende de la persona ni del idioma.

Un error no se guarda y no se disfraza de lista vacía: se propaga a la página de error, que ofrece reintentar, como en el árbol. Decir «0 géneros» sería falso. En la
portada y en la vista de familia el enlace es un complemento: si el cálculo falla, la vista de familia lo omite y sigue.

### D6. Cabecera de familia con fotos de sus artistas

- **Contenido:** el nombre de la familia en grande, el título «Álbumes · Rock», hasta tres fotos con el nombre del artista enlazado y, en los quince sonidos, el enlace
  a la página completa de su género. Debajo sigue todo como hoy: géneros, otras familias y filtros.
- **Fotos, no carátulas.** El cruce presenta cada sonido con la cara de un artista, y al elegirlo se reconoce la misma. Las carátulas ya identifican a la década. La primera
  foto es la del cruce, y siguen las elegidas a mano y el orden automático, como en Escenas. Salen de la lectura que ya guarda `family-portraits.ts`: no hay consulta nueva.
- **Créditos** de cada foto en el desplegable de siempre, porque su licencia lo exige.
- **Sin fotos** (Caribe, Oriente Medio, Pacífico y las dos otras formas): solo texto, sin huecos.
- **Alto acotado:** la primera fila de discos no puede quedar más abajo que en la vista de década. Para lograrlo, los créditos comparten línea con el enlace al género, el enlace a la
  lista completa y «Otras familias» van en la misma línea, y en el teléfono los géneros se deslizan en una fila. Medido el 2026-12-30 (borde superior de la primera fila, en px):

  | Ancho | Década | Rock | R&B | Europa | Latina |
  | --- | --- | --- | --- | --- | --- |
  | 1440 | 528 | 524 | 524 | 484 | 524 |
  | 1024 | 528 | 524 | 524 | 484 | 524 |
  | 820 | 557 | 545 | 542 | 484 | 542 |
  | 390 | 696 | 680 | 666 | 656 | 666 |

- **Sin cifras**, a diferencia de la década: es la regla de las familias en Explorar.

El enlace a la página del género solo va en los sonidos, donde familia y género son lo mismo. Una escena no equivale a un género: K-pop no es toda la música de Corea. El
mapa ya existe (`GENRE_PORTRAIT_FAMILY`).

*Alternativa descartada:* mandar `/explore?familia=rock` a `/genre/rock`. Son conjuntos distintos: la familia incluye géneros que no cuelgan de «rock», y las escenas no tienen página.

### D7. Dónde se enlaza

- **Cruce:** «Géneros de la A a la Z», junto a «Ver todos los discos de…». Se muestra aunque falle el cruce, en el lugar que ocupa.
- **Vista de familia:** «Ver los 75 géneros de Rock» lleva una cifra de géneros, no de discos: es el tamaño de la lista que se abre. Solo si hay más que los de la fila.

No se suma una sección a la portada ni una entrada a la barra «En esta página».

## Risks / Trade-offs

- **La lista crece con el catálogo.** → Sin precarga y medida con los 2200 (1.4). Si el HTML comprimido supera 100 KB o la respuesta 500 ms en caché fría, se revisa D3 antes de seguir.
  Medido el 2026-12-30 con el build de producción: la página pesa 72 KB comprimida con 344 géneros y responde en unos 190 ms en frío. **Con muchos más pasaría de 100 KB**: una búsqueda
  de una sola letra (`q=a`, 1565 resultados) pesa 269 KB y tarda 0,3–0,4 s. Hoy la lista cabe; queda pendiente decidir un tope para las búsquedas muy amplias.
- **Nombres en dos idiomas mezclados.** Con el sitio en español, 234 de los 344 solo tienen el nombre de MusicBrainz o se llaman igual. → El buscador mira ambos. Traducirlos a mano no es de este cambio.
- **La cabecera empuja los discos.** → Límite de alto en D6, comprobado en el navegador.
- **Dos vistas parecidas, familia y género.** → El enlace dice «página completa»; unirlas es otra decisión.

## Migration Plan

Ninguno: no hay datos ni direcciones que migrar. Se revierte quitando la ruta y los enlaces.

## Notas

`album-discovery` describe la cabecera de la década con un mosaico 2×2 y sin cifras; la publicada lleva una pila de carátulas y el número de álbumes. Es anterior a este cambio
y no se corrige aquí: hay que decidir cuál de las dos manda.
