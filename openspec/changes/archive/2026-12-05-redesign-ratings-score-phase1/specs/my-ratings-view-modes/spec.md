## REMOVED Requirements

### Requirement: Modo Gráfico con la nota visible
**Reason**: El puntaje pasa de un número pequeño en la leyenda a una insignia («Ficha») sobre la carátula, coloreada
por nivel (`score-levels`), y lo no afinado pasa de un guion a una marca para afinar. El escenario «Sin overlay sobre
el arte» deja de cumplirse por diseño: la Ficha es un botón sobre la carátula. Un MODIFIED no puede quitar escenarios,
así que el requisito se reemplaza por «Modo Gráfico con la Ficha del puntaje».
**Migration**: Ver el requisito agregado «Modo Gráfico con la Ficha del puntaje»; el enlace de la carátula, la marca
de tipo, la etiqueta accesible, la carga prioritaria y la apertura del diálogo se conservan.

## ADDED Requirements

### Requirement: Modo Gráfico con la Ficha del puntaje
El modo Gráfico SHALL mostrar una pared de carátulas cuadradas en hasta cinco columnas (dos en teléfono) con su
leyenda debajo: el título, una línea de detalle con el artista, el tipo y el año (según la agrupación), la fila de
estrellas y, si hay puntaje, el nombre de su nivel. Sobre la esquina inferior izquierda de cada carátula SHALL ir
la Ficha: con puntaje, un cuadro con el número en grande y `/100`, con el fondo y el tono de su nivel
(`score-levels`); sin puntaje, el mismo cuadro con borde punteado del color del nivel de sus estrellas, la palabra
«afinar» y la banda de puntaje que permiten sus estrellas (`91–100`). La Ficha SHALL ser un botón separado del enlace
de la carátula: con puntaje abre el diálogo de puntaje y sin puntaje abre el selector de banda para afinar
(`my-ratings-library`). Con puntero grueso SHALL medir al menos 44 px de alto. La carátula SHALL enlazar a la página
del álbum o la canción. La etiqueta accesible del enlace de la carátula SHALL exponer título, artista, tipo,
estrellas, puntaje (`86/100`, o "Sin afinar") y el nombre del nivel si hay puntaje; la Ficha SHALL llamarse "Editar
la nota de …" con el puntaje y su nivel, o "Afinar … entre 91 y 100". Cada carátula SHALL llevar una marca fija de
tipo (disco para álbum, nota musical para canción) en la esquina superior derecha. Una canción sin carátula propia
SHALL mostrar la carátula del álbum donde aparece o, si no hay, el disco genérico. Las seis primeras carátulas
SHALL cargarse con prioridad. El contenedor SHALL tener el ancho único de la página.

#### Scenario: Ver el puntaje sin pasar el cursor
- **WHEN** la persona abre `/me/ratings` en modo Gráfico y tiene un álbum con 4,5★ y 86
- **THEN** la carátula lleva la Ficha `86` con el color del nivel Alto y la leyenda muestra el título, el detalle,
  las estrellas y "Alto"

#### Scenario: Sin puntaje
- **WHEN** una valoración de 5★ no tiene puntaje
- **THEN** su Ficha es un recuadro punteado del color de Muy alto con "afinar" y "91–100", y la leyenda no muestra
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
- **WHEN** un lector de pantalla recorre una carátula valorada con 4,5★ y 86
- **THEN** anuncia título, artista, tipo, "4,5 estrellas", "86/100" y "Alto"

#### Scenario: Primera fila con prioridad
- **WHEN** la pared se muestra con más de seis carátulas
- **THEN** las seis primeras se cargan con prioridad y el resto de forma diferida
