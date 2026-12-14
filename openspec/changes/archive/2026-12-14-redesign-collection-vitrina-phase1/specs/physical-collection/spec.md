## ADDED Requirements

### Requirement: La copia como objeto físico
En el modo Vitrina, el sistema SHALL dibujar cada copia con la forma de su formato, apoyada en una
repisa y alineada por la base:

- `vinyl`: funda cuadrada con el disco asomado por el costado;
- `cd`: caja con el lomo a la izquierda de la carátula, más chica que la funda de un vinilo;
- `cassette`: caja vertical con la carátula arriba;
- `other`: funda cuadrada sin disco.

Un vinilo con `colored-vinyl` SHALL mostrar el disco en un tono fijo distinto del disco común, sin
presentarlo como el color real de la copia, y uno con `picture-disc` SHALL mostrar la carátula en
el disco. La edición SHALL mostrarse como una pegatina sobre el objeto, con el primer atributo
compatible con el formato y "+N" si hay más. El formato SHALL figurar además como texto al pie: la
forma SHALL NOT ser la única manera de conocerlo. El dibujo SHALL quedar oculto a lectores de
pantalla. Con preferencia de movimiento reducido, el objeto SHALL NOT animarse.

#### Scenario: Vinilo y CD se distinguen por la forma
- **WHEN** la colección tiene un vinilo y un CD del mismo álbum
- **THEN** el vinilo muestra la funda con el disco asomado y el CD una caja con lomo, más chica, y
  los dos se apoyan en la misma repisa

#### Scenario: Pegatina de edición
- **WHEN** una copia tiene los atributos `limited-edition` y `numbered`
- **THEN** su objeto lleva la pegatina "Edición limitada +1"

#### Scenario: Copia sin atributos
- **WHEN** una copia no tiene atributos de edición
- **THEN** su objeto no lleva pegatina

#### Scenario: Vinilo de color
- **WHEN** una copia en vinilo tiene `colored-vinyl`
- **THEN** el disco asomado se ve distinto del disco común y la pegatina dice "Vinilo de color"

### Requirement: Ficha de la copia
En el modo Vitrina, activar el objeto de una copia SHALL abrir una hoja lateral con el objeto en
grande, el título, el artista y el año, el formato, todos los atributos de edición, la nota si la
tiene y la fecha de alta. Para el dueño SHALL mostrar además la audiencia y la acción "Editar
copia", que reemplaza la ficha por la hoja de edición. La ficha SHALL ofrecer "Ver álbum", y el
título al pie del objeto SHALL seguir enlazando al álbum. Al cerrarse, el foco SHALL volver al
objeto que la abrió. La ficha SHALL NOT viajar en la URL.

#### Scenario: Ver una copia completa
- **WHEN** el dueño activa una copia en CD con la nota "Portada con OBI"
- **THEN** la ficha muestra el formato, la edición, la nota, la fecha de alta y la audiencia

#### Scenario: De la ficha a la edición
- **WHEN** el dueño pulsa "Editar copia" en la ficha
- **THEN** la ficha se cierra y se abre la hoja de edición de esa copia

#### Scenario: Cerrar la ficha
- **WHEN** la persona cierra la ficha con Escape
- **THEN** el foco vuelve al objeto de esa copia

#### Scenario: Ir al álbum desde el título
- **WHEN** la persona activa el título al pie del objeto
- **THEN** navega a la página del álbum sin abrir la ficha

### Requirement: Aviso de edición incoherente
En el modo Vitrina y en la ficha, una copia propia con un atributo que no corresponde a su formato
SHALL mostrar "Revisar edición" ("Revisar" al pie en pantallas angostas), y la ficha SHALL nombrar el atributo en conflicto. Ese atributo
SHALL NOT usarse en la pegatina. En la colección ajena SHALL NOT mostrarse el aviso ni el atributo
incoherente en el objeto ni en la ficha.

#### Scenario: CD con un atributo de vinilo
- **WHEN** el dueño ve en la Vitrina un CD heredado con `colored-vinyl`
- **THEN** el pie dice "Revisar edición" y el objeto no lleva la pegatina "Vinilo de color"

#### Scenario: La misma copia vista por otra persona
- **WHEN** un visitante ve ese CD en la colección ajena
- **THEN** no ve el aviso ni el atributo incoherente

## MODIFIED Requirements

### Requirement: Editar y quitar una entrada propia
El sistema SHALL permitir al dueño de una entrada editar su formato, atributos, nota y
audiencia, y eliminarla por su identificador, **desde la superficie `/me/collection`** además de
desde la página del álbum. La edición desde la estantería SHALL usar el mismo formulario de
formato/atributos/nota que el alta, con los atributos agrupados por tipo, presentado en una hoja
lateral que no desplaza la página, y SHALL reflejar el cambio de forma optimista, revirtiendo si
la API falla. Quitar una entrada que no existe o que no pertenece al usuario SHALL responder
`404` sin revelar su existencia.

En `/me/collection`, cada copia SHALL ofrecer un menú `⋯` con "Editar copia…", las tres
audiencias (marcada la vigente) y "Quitar", con la misma forma en los tres modos de
visualización. Tras quitar, la superficie SHALL ofrecer "Deshacer" durante unos segundos, que
vuelve a crear la copia con el mismo álbum, formato, atributos, nota y audiencia. El quitado
SHALL anunciarse a lectores de pantalla y, si falla, el error SHALL mostrarse junto a esa
entrada.

#### Scenario: Editar una entrada propia desde la estantería
- **WHEN** el dueño elige "Editar copia…" en el menú de una entrada en `/me/collection` y cambia
  su formato o sus atributos en la hoja lateral
- **THEN** la entrada queda actualizada, la superficie refleja el cambio de inmediato y, si la
  API falla, la ficha vuelve a su estado anterior con un aviso de error

#### Scenario: Cambiar la audiencia de una entrada desde la ficha
- **WHEN** el dueño elige otra audiencia en el menú `⋯` de una entrada
- **THEN** la entrada queda con la audiencia elegida sin necesidad de abrir la hoja de edición

#### Scenario: Quitar una entrada propia
- **WHEN** el dueño elimina una entrada propia por su identificador
- **THEN** la entrada se elimina y desaparece de la colección

#### Scenario: Quitar una entrada ajena o inexistente
- **WHEN** un usuario intenta eliminar una entrada que no es suya o no existe
- **THEN** la API responde `404` con código `COLLECTION_ENTRY_NOT_FOUND` y no elimina nada

#### Scenario: Sesión requerida para editar
- **WHEN** una request sin sesión intenta editar o eliminar una entrada
- **THEN** la API responde `401` con código `AUTH_REQUIRED`

#### Scenario: Quitar desde la Estantería
- **WHEN** el dueño abre el menú `⋯` de una copia en modo Vitrina
- **THEN** el menú ofrece "Quitar" además de "Editar copia…" y las audiencias

#### Scenario: Deshacer un quitado
- **WHEN** el dueño quita una copia y pulsa "Deshacer" en el aviso
- **THEN** la copia vuelve a la colección con el mismo álbum, formato, atributos, nota y audiencia

#### Scenario: Falla al quitar
- **WHEN** la API falla al quitar una copia
- **THEN** la copia vuelve a su lugar y el error aparece junto a ella

#### Scenario: Atributos agrupados en la hoja
- **WHEN** el dueño edita una copia en CD
- **THEN** la hoja muestra los atributos bajo "Edición", "Soporte", "Región y contenido" y
  "Otros", sin las opciones exclusivas de vinilo

### Requirement: Colección ajena en el perfil
El sistema SHALL exponer la lectura paginada de la colección de un usuario por `username`,
filtrando por la matriz de visibilidad existente (bloqueos, perfil privado y relación de
seguimiento) aplicada a la audiencia de cada entrada. La superficie de lectura SHALL
presentarse como la misma estantería que la vista propia —tres tratamientos de ficha y la misma
agrupación—, en **modo lectura**: sin toolbar de búsqueda/orden, sin edición, sin selección en
lote y sin quitar. En el modo Vitrina, el visitante SHALL poder abrir la ficha de una copia, que
SHALL NOT mostrar su audiencia ni acciones de gestión. El visitante SHALL poder cambiar el modo de visualización (su preferencia es
local y global). La respuesta SHALL aceptar `q` y `sort` e incluir `counts`. Si el visitante no
tiene permiso, la respuesta SHALL ser una lista vacía y SHALL NOT revelar si el usuario tiene
colección. Si el `username` no existe, la respuesta SHALL ser `404` con código `USER_NOT_FOUND`.

#### Scenario: Colección visible de un perfil público
- **WHEN** un visitante consulta la colección de un perfil público
- **THEN** recibe únicamente las entradas de audiencia `public`, presentadas como la estantería
  en modo lectura

#### Scenario: Seguidor aprobado de un perfil
- **WHEN** un seguidor aprobado consulta la colección de un perfil
- **THEN** recibe las entradas de audiencia `public` y `followers`

#### Scenario: Perfil privado sin relación aprobada
- **WHEN** un visitante sin relación aprobada consulta la colección de un perfil privado
- **THEN** recibe una lista vacía sin indicar si el usuario tiene colección

#### Scenario: Bloqueo en cualquier dirección
- **WHEN** el visitante bloqueó al dueño o fue bloqueado por él
- **THEN** el visitante no ve ninguna entrada del dueño

#### Scenario: Sin controles de gestión en modo lectura
- **WHEN** un visitante mira la colección de otra persona
- **THEN** no ve la toolbar, ni el modo de selección, ni acciones de editar o quitar sobre
  ninguna entrada

#### Scenario: Usuario inexistente
- **WHEN** se consulta la colección de un `username` que no existe
- **THEN** la API responde `404` con código `USER_NOT_FOUND`

#### Scenario: Ficha en modo lectura
- **WHEN** un visitante activa una copia en la Vitrina de otra persona
- **THEN** ve la ficha con formato, edición, nota, fecha de alta y "Ver álbum", sin audiencia ni
  "Editar copia"

### Requirement: Modos de visualización de la colección
El sistema SHALL presentar la colección —propia y en la vista de perfil— en tres modos de
visualización a elegir por el visitante:

- **Vitrina**: las copias dibujadas como objetos físicos sobre una repisa, donde predomina lo visual,
  con el título, el artista con el año del álbum y el formato al pie de cada una.
- **Lista detallada**: filas compactas separadas por una línea con carátula, título, artista con
  el año, una línea de texto "formato · atributos", nota, audiencia y la fecha de alta rotulada
  como tal ("Añadida el …"). La audiencia Pública o Seguidores SHALL mostrarse solo como un ícono
  discreto (con el nombre en la etiqueta accesible y al pasar el cursor); la Privada SHALL
  conservar su nombre y el color de acento. Cuando la colección se agrupa por artista,
  la fila SHALL NOT repetir el artista del encabezado.
- **Índice**: una tabla con posición, álbum, artista, formato, edición, fecha de alta y las
  acciones de la fila, sin reservar espacio oculto.

La preferencia de modo SHALL guardarse **local por visitante** (no en servidor) y SHALL ser
**global** a la colección (no una preferencia por página ni por usuario mirado). El modo por
defecto SHALL ser **Vitrina**; una preferencia guardada cuando ese modo se llamaba Estantería SHALL
seguir valiendo. Un valor de preferencia inválido o ausente SHALL caer al modo
por defecto sin error. El modo SHALL NOT viajar en la URL ni alterar la consulta de datos.
Hasta leer la preferencia guardada, la superficie SHALL mostrar un marcador neutro en lugar de
pintar un modo y saltar a otro. Cuando una entrada no tiene carátula resuelta, cualquier modo
SHALL usar la silueta de disco del sistema en lugar de un recuadro vacío.

#### Scenario: Elegir un modo de visualización
- **WHEN** el visitante cambia de "Vitrina" a "Índice"
- **THEN** la colección se re-renderiza en ese modo y la preferencia queda guardada localmente

#### Scenario: La preferencia persiste entre páginas y recargas
- **WHEN** el visitante que eligió "Lista detallada" recarga o navega a la colección de otra
  persona
- **THEN** la colección se muestra en "Lista detallada" sin volver a pedirle la elección

#### Scenario: Preferencia inicial o corrupta
- **WHEN** el visitante no tiene preferencia guardada, o el valor guardado no es un modo válido
- **THEN** la colección se muestra en "Vitrina" sin error

#### Scenario: Entrada sin carátula
- **WHEN** una entrada apunta a un álbum sin carátula resuelta
- **THEN** su ficha muestra la silueta de disco del sistema en cualquiera de los tres modos

#### Scenario: Sin salto de modo al cargar
- **WHEN** el visitante que eligió "Índice" abre la colección
- **THEN** ve un marcador neutro hasta que se lee su preferencia y luego el Índice, sin pintar
  antes la Vitrina

#### Scenario: Año del álbum
- **WHEN** una copia es de un álbum publicado en 1987
- **THEN** su ficha dice "Guns N' Roses · 1987" junto al título

#### Scenario: Audiencia en la Lista detallada
- **WHEN** el usuario ve en Lista detallada una copia para Seguidores y otra Privada
- **THEN** la primera muestra solo el ícono de audiencia y la segunda el ícono con "Privado"

### Requirement: Página de la colección propia
La página `/me/collection` SHALL usar un ancho amplio (el mismo que Valoraciones) y el encabezado
alineado a la izquierda de las demás páginas propias de biblioteca, con una línea de descripción y, en la pestaña Tengo, la
acción **"Añadir copia"**, que abre el diálogo de acciones rápidas en la acción Colección. Las
pestañas Tengo y Busco SHALL mostrar el total de cada una y la cifra de la pestaña abierta SHALL
actualizarse al quitar, deshacer o agregar. La barra de herramientas SHALL ocupar una sola fila
en pantallas anchas; en pantallas angostas los filtros de edición, agrupación y orden SHALL
quedar detrás de un botón "Filtros" que indica cuántos hay activos. Los filtros activos de cada
pestaña (pestaña, búsqueda, formato, atributo, orden y agrupación) SHALL escribirse en la URL
cuando difieren del valor por defecto, sin recargar la página, de modo que una recarga o un
enlace copiado muestren la misma selección. Con puntero grueso, los controles de cada entrada,
las pestañas, el conmutador de modo y la barra de selección SHALL medir al menos 44 px de alto.
En modo selección, tocar la ficha de una copia SHALL marcarla o desmarcarla (sin abrir el álbum)
y la copia marcada SHALL distinguirse visualmente.

#### Scenario: Filtros en la URL
- **WHEN** el dueño filtra por `vinyl` y busca "dokken"
- **THEN** la URL pasa a incluir `format=vinyl&q=dokken` y, al recargar, ve la misma selección

#### Scenario: Valores por defecto fuera de la URL
- **WHEN** el dueño limpia los filtros
- **THEN** la URL queda en `/me/collection` sin parámetros

#### Scenario: Marcar tocando la ficha
- **WHEN** el dueño está en modo selección y toca la carátula de una copia
- **THEN** la copia queda marcada y resaltada, y la página no navega al álbum

#### Scenario: Pestañas con total
- **WHEN** el dueño tiene 13 copias y 6 variantes en búsqueda
- **THEN** las pestañas dicen "Tengo 13" y "Busco 6"

#### Scenario: La cifra sigue a los cambios
- **WHEN** el dueño quita una copia en Tengo
- **THEN** la pestaña pasa a "Tengo 12" sin recargar, y vuelve a 13 si deshace

#### Scenario: Añadir una copia desde la página
- **WHEN** el dueño pulsa "Añadir copia" y agrega un álbum en vinilo desde el diálogo
- **THEN** la estantería se recarga y muestra la copia nueva

#### Scenario: Filtros en móvil
- **WHEN** el dueño abre la página en una pantalla angosta con un atributo filtrado
- **THEN** ve el buscador y un botón "Filtros 1" que despliega edición, agrupación y orden
