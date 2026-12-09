## MODIFIED Requirements

### Requirement: Modo Muro con la Ficha del puntaje
El modo Muro SHALL mostrar una pared de carátulas cuadradas en hasta seis columnas (cinco hasta `xl`, dos en teléfono) con su
leyenda debajo: el título, una línea de detalle con el artista, el tipo y el año (según la agrupación), la fila de
estrellas y, si hay puntaje, el nombre de su nivel. Sobre la esquina inferior izquierda de cada carátula SHALL ir
la Ficha: con puntaje, un cuadro con el número en grande y `/100`, con el fondo y el tono de su nivel
(`score-levels`); sin puntaje, el mismo cuadro con borde punteado del color del nivel de sus estrellas, la palabra
«afinar» y la banda de puntaje que permiten sus estrellas (`96–100` para 5★). La Ficha SHALL ser un botón separado del enlace
de la carátula: con puntaje abre el diálogo de puntaje y sin puntaje abre el selector de banda para afinar
(`my-ratings-library`). Con puntero grueso SHALL medir al menos 44 px de alto. La carátula SHALL enlazar a la página
del álbum o la canción. La etiqueta accesible del enlace de la carátula SHALL exponer título, artista, tipo,
estrellas, puntaje (`86/100`, o "Sin afinar") y el nombre del nivel si hay puntaje; la Ficha SHALL llamarse "Editar
la nota de …" con el puntaje y su nivel, o "Afinar … entre 96 y 100". Cada carátula SHALL llevar una marca fija de
tipo (disco para álbum, nota musical para canción) en la esquina superior derecha. Una canción sin carátula propia
SHALL mostrar la carátula del álbum donde aparece o, si no hay, el disco genérico. Las seis primeras carátulas
SHALL cargarse con prioridad. El contenedor SHALL tener el ancho único de la página.

#### Scenario: Ver el puntaje sin pasar el cursor
- **WHEN** la persona abre `/me/ratings` en modo Muro y tiene un álbum con 4★ y 88
- **THEN** la carátula lleva la Ficha `88` con el color del nivel Alto y la leyenda muestra el título, el detalle,
  las estrellas y "Alto"

#### Scenario: Sin puntaje
- **WHEN** una valoración de 5★ no tiene puntaje
- **THEN** su Ficha es un recuadro punteado del color de Muy alto con "afinar" y "96–100", y la leyenda no muestra
  ningún nombre de nivel

#### Scenario: Navegar a la ficha
- **WHEN** hace clic sobre la carátula fuera de la Ficha
- **THEN** navega a la página del álbum o la canción

#### Scenario: Editar desde la pared
- **WHEN** activa la Ficha de una carátula con puntaje
- **THEN** se abre el diálogo de puntaje con la valoración de esa carátula y no se navega

#### Scenario: Teclado
- **WHEN** la persona recorre la pared con Tab
- **THEN** cada carátula tiene dos paradas, el enlace y la Ficha, y ambas muestran el foco

#### Scenario: Táctil
- **WHEN** la persona usa un dispositivo con puntero grueso
- **THEN** la Ficha mide al menos 44 px de alto y la pared muestra dos columnas en un teléfono

#### Scenario: Distinguir canción de álbum
- **WHEN** la pared muestra un álbum y una canción sin agrupar
- **THEN** el álbum lleva la marca de disco y la canción la de nota musical, y la línea de detalle de cada
  una dice "Álbum" o "Canción"

#### Scenario: Canción sin carátula
- **WHEN** una canción valorada no tiene carátula
- **THEN** la pared muestra el disco genérico con su Ficha y la ficha funciona igual

#### Scenario: Etiqueta accesible completa
- **WHEN** un lector de pantalla recorre una carátula valorada con 4★ y 88
- **THEN** anuncia título, artista, tipo, "4 estrellas", "88/100" y "Alto"

#### Scenario: Primera fila con prioridad
- **WHEN** la pared se muestra con más de seis carátulas
- **THEN** las seis primeras se cargan con prioridad y el resto de forma diferida

### Requirement: Modo Lista con la Ficha y la regla de la banda
El modo Lista SHALL mostrar las valoraciones como una lista ordenada (`<ol>`) con una fila por valoración separada de
la siguiente por una línea fina. Cada fila SHALL tener: el número de su posición dentro de la sección, solo con el orden
«Mejor nota» y solo desde `sm` (decorativo: la lista ordenada ya anuncia la posición); la carátula (48 px; 44 px en
teléfono); el título enlazado a la página del álbum o la canción y, debajo, el artista, el tipo y el año según la
agrupación; las estrellas, editables en la fila desde `sm` con el control de selección de `rating-display`; y a la
derecha la Ficha del puntaje (`RatingLevelBadge`, la misma del muro y con el mismo comportamiento: con puntaje abre
el diálogo, sin puntaje es punteada con «afinar» y la banda y abre el selector para afinar en el lugar), con el
nombre del nivel y una mini regla con una marca por cifra de la banda de sus estrellas (de 5 a 20 marcas), que marca dónde cae el
puntaje (las anteriores en el color del nivel atenuado, la del puntaje en el color pleno y más alta, las siguientes
en gris; sin puntaje, todas en gris). La mini regla SHALL ser decorativa (`aria-hidden`). En pantallas angostas la
fila SHALL reducirse a carátula, título (con las estrellas de solo lectura en la línea de detalle) y Ficha, sin el
número, el nombre del nivel ni la mini regla. Las seis primeras carátulas SHALL cargarse con prioridad.

#### Scenario: Fila con puntaje
- **WHEN** la persona ve en modo Lista, ordenado por «Mejor nota», un álbum con 4★ y 88 en tercera posición
- **THEN** la fila muestra el 3, la carátula, el título con su detalle, cuatro estrellas, la Ficha 88 en el
  color de Alto, «Alto» y la mini regla de cinco marcas con la tercera resaltada

#### Scenario: Fila sin puntaje
- **WHEN** una valoración de 5★ no tiene puntaje
- **THEN** su Ficha es punteada del color de Muy alto con «afinar» y «96–100», no muestra nombre de nivel y la mini
  regla tiene sus cinco marcas en gris

#### Scenario: Afinar desde la Lista
- **WHEN** la persona activa esa Ficha punteada y elige 98
- **THEN** se guarda 5★ con 98 sin abrir el diálogo, la Ficha muestra 98 en el color de Muy alto, la fila no cambia
  de posición y el foco vuelve a la Ficha

#### Scenario: Número solo como ranking
- **WHEN** la persona ordena por «Más reciente», «Título» o «Peor nota»
- **THEN** las filas no muestran número de posición

#### Scenario: Teléfono
- **WHEN** la persona ve la Lista en una pantalla angosta
- **THEN** cada fila muestra carátula, título, detalle con las estrellas y la Ficha, sin desbordar el ancho

#### Scenario: Lector de pantalla
- **WHEN** un lector de pantalla recorre una fila con 4★ y 88
- **THEN** anuncia la posición en la lista, el título, las estrellas y la Ficha «Editar la nota de … 88, Alto», y no
  lee la mini regla
