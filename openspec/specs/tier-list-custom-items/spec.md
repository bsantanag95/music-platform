# tier-list-custom-items Specification

## Purpose
Elementos propios de una tier list personalizada: nombre, texto opcional para la imagen e imagen subida, con su ciclo de vida (alta, edición, borrado con su imagen), su tope y su moderación (reporte, ocultar el elemento o solo su imagen). Decisión en ADR 0094.
## Requirements
### Requirement: Tier list personalizada
Una persona con sesión SHALL poder crear una tier list personalizada, cuyos elementos crea ella misma en vez de elegirlos del
catálogo. Nace vacía, con los siete niveles y la bandeja. Cada elemento SHALL tener un nombre de 1 a 80 caracteres y SHALL
pertenecer a una sola tier list. Una tier list personalizada SHALL tener como máximo 50 elementos, contando la bandeja; la base
SHALL rechazar el ítem 51. Los elementos SHALL NOT entrar al catálogo ni a las valoraciones, y SHALL NOT mezclarse con discos,
canciones ni artistas en la misma tier list.

#### Scenario: Añadir un elemento
- **WHEN** el dueño escribe «Gira Dr. Feelgood 1989» y lo añade
- **THEN** el elemento aparece en la bandeja con ese nombre

#### Scenario: Nombre vacío
- **WHEN** el dueño intenta añadir un elemento sin nombre
- **THEN** la API responde `400` con `VALIDATION_ERROR` y la tier list no cambia

#### Scenario: Tope de elementos
- **WHEN** la tier list ya tiene 50 elementos y el dueño añade otro
- **THEN** la API responde `400` y el editor explica que se llegó al máximo

#### Scenario: Borrar un elemento
- **WHEN** el dueño borra un elemento propio
- **THEN** el elemento desaparece de la tier list y su imagen se borra del almacenamiento

### Requirement: Imagen de un elemento propio
El dueño SHALL poder subir una imagen para cada elemento propio, reemplazarla o quitarla. La imagen SHALL guardarse como una
miniatura cuadrada de 256 px, recortada al centro y sin metadatos, en el almacenamiento propio, con los mismos formatos y el
mismo tamaño máximo que el avatar. Sin imagen, el elemento SHALL verse como ficha de texto con su nombre. La imagen para
compartir SHALL leerla del almacenamiento propio, nunca de una URL que dé el usuario.

#### Scenario: Subir una imagen
- **WHEN** el dueño sube una foto de 3000 × 2000 px para un elemento
- **THEN** el elemento muestra una miniatura cuadrada de esa foto en el editor, en la página pública y en la imagen para compartir

#### Scenario: Formato no admitido
- **WHEN** el dueño sube un archivo que no es una imagen admitida
- **THEN** la API responde `400` y el elemento conserva su imagen anterior

#### Scenario: Reemplazar la imagen
- **WHEN** el dueño sube una imagen nueva para un elemento que ya tenía una
- **THEN** se muestra la nueva y la anterior se borra del almacenamiento

### Requirement: Título propio para la imagen
Cada elemento propio SHALL poder tener un texto opcional de 1 a 40 caracteres que solo se usa como título en la imagen para
compartir. Sin ese texto, el título SHALL ser su nombre («automático»). El editor, la página pública y la etiqueta al pasar el
cursor SHALL mostrar siempre el nombre. El texto propio solo SHALL verse cuando la tier list tiene encendida «Títulos en la imagen».

#### Scenario: Título automático
- **WHEN** un elemento llamado «Festival Monsters of Rock 1988» no tiene texto propio y la tier list tiene los títulos encendidos
- **THEN** la imagen muestra «Festival Monsters of Rock 1988» en la franja

#### Scenario: Título propio
- **WHEN** el dueño le pone «MoR '88» como texto para la imagen
- **THEN** la imagen muestra «MoR '88» y la página pública sigue mostrando «Festival Monsters of Rock 1988»

#### Scenario: Volver a automático
- **WHEN** el dueño borra el texto propio
- **THEN** la imagen vuelve a mostrar el nombre

### Requirement: Reporte y moderación de elementos propios
Un elemento propio de una tier list pública SHALL poder reportarse (nombre, texto o imagen). La moderación SHALL poder ocultar
su imagen, y entonces el elemento se ve como ficha de texto, o el elemento entero, que deja de verse en la página pública y en
la imagen para compartir. El dueño SHALL ver en su editor que se ocultó. Cambiar la imagen o el texto SHALL NOT levantar la ocultación.

#### Scenario: Imagen ocultada
- **WHEN** la moderación oculta la imagen de un elemento reportado
- **THEN** el elemento se ve como ficha de texto en la página pública y en la imagen, y el dueño ve el aviso en el editor

#### Scenario: Elemento ocultado
- **WHEN** la moderación oculta un elemento
- **THEN** no aparece en la página pública ni en la imagen para compartir

#### Scenario: Reporte repetido
- **WHEN** la misma persona reporta dos veces el mismo elemento con su reporte aún pendiente
- **THEN** el segundo reporte no se crea

