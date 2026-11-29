## Context

Después de la fase 1, `/search/advanced` tiene el marco de 88rem, pestañas en pastillas y un formulario GET en una tarjeta
de ~64rem (`max-w-5xl`). El formulario está agrupado en fieldsets: Identidad · Origen · Época · Del catálogo en Artistas;
Identidad · Lanzamiento · Del catálogo en Álbumes; Identidad · Lanzamiento en Canciones. Con una búsqueda en curso,
`AdvancedSearchDisclosure` lo recoge tras la barra de criterios (`CriteriaChips` y «Editar búsqueda»). Las sugerencias de
la búsqueda amplia (`EditFieldButton`, en `SearchChrome`) lo abren con un evento de ventana y enfocan el campo.

Los campos no son controlados. Con JavaScript, `formParams` navega solo con lo que tiene valor y `countCriteria` cuenta los
criterios. Sin JavaScript, el navegador envía todo y el servidor ignora los vacíos. Las secciones de resultados con
`advanced` ya ocupan todo su contenedor: `Layout` no usa las 12 columnas de la búsqueda rápida.

Diseño elegido: `mockups/advanced-search-2026-11/c-facetas.html` (capturas `shots/c-form.png` y `c-results.png`).

## Goals / Non-Goals

**Goals:**

- Desde `lg`: columna fija de filtros a la izquierda; a la derecha, el campo principal con Buscar, los criterios aplicados y
  los resultados o la introducción.
- Un solo formulario, con la misma URL y el mismo comportamiento sin JavaScript.
- Desde `lg` el formulario no se recoge.

**Non-Goals:** la hoja del teléfono y los atajos de década (fase 3); recuentos por faceta; cambios de URL, criterios o
servicio.

## Decisions

### D1. Un `<form>` en la columna y el campo principal asociado con `form=`

El `<form id>` vive en la columna de filtros. El campo principal (Nombre o Título), su casilla «¿Coincidencia exacta?» y el
botón Buscar están en la columna derecha, fuera del elemento, con `form={formId}`. Así se envían con el mismo formulario.
`new FormData(form)` y `form.elements` incluyen los controles asociados, de modo que `formParams`, `countCriteria` y la
validación siguen sin cambios. Los eventos de esos controles no burbujean hasta el `<form>`, así que el recuento también
escucha `input` y `change` en el bloque del campo principal.

*Alternativa descartada:* envolver toda la cuadrícula (filtros y resultados) en el `<form>`. Los resultados traen sus
propios botones («Cargar más», acciones rápidas), algunos con formularios. Un formulario anidado no es válido y un botón
sin `type` enviaría la búsqueda.

### D2. Distribución

Desde `lg`, la página usa una cuadrícula `lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] xl:grid-cols-[minmax(0,3fr)_minmax(0,9fr)]`,
con un hueco de 32 a 48 px. Las pestañas, el título y las migas van arriba, a todo el ancho. Con 4/12, la columna mide unos
300 px a 1024 px, suficiente para un rango desde–hasta y el selector de países. Con 3/12 a 1440 px mide unos 330 px.

La columna es `sticky` bajo la cabecera del sitio (`top-[calc(var(--site-header-h)+1rem)]`) y su alto máximo es la ventana
menos la cabecera. Las secciones se desplazan por dentro y el pie (D4) queda siempre visible.

Por debajo de `lg` hay una sola columna, en este orden: pestañas, campo principal, barra de criterios con «Editar
búsqueda», filtros recogidos y resultados. Es lo de hoy sin el campo principal dentro de los filtros. La fase 3 reemplaza
la barra y los filtros por «Filtros · N» y la hoja.

### D3. Secciones plegables por grupo

Cada grupo es un `<details>` con su `<summary>`: el nombre del grupo, a la derecha la cifra de sus criterios activos en
ámbar si hay alguno, y un chevrón. Dentro, el `<fieldset>` conserva su `<legend>` en `sr-only`, para que los lectores de
pantalla mantengan el nombre del grupo. Los campos van uno por fila en la columna. Por debajo de `lg` siguen en la
cuadrícula de dos columnas de hoy.

Grupos, sin el campo principal:

- **Artistas:** Tipo de artista (Tipo y Rol), Origen, Época y Del catálogo. Identidad pasa a llamarse **Tipo de artista**, porque el nombre se
  fue al campo principal. No se llama «Tipo» a secas porque el grupo y su campo Tipo tendrían el mismo nombre accesible.
- **Álbumes:** Artista, Lanzamiento y Del catálogo.
- **Canciones:** Artista y álbum, y Lanzamiento.

El mockup usa una sección por campo. Se mantienen los grupos porque ya los nombra el requisito, porque Del catálogo
necesita juntar sus campos bajo una sola etiqueta y porque así hay menos secciones que abrir.

Una sección se abre sola si alguno de sus campos tiene valor en la URL. Sin búsqueda, se abren las dos primeras. La
etiqueta «solo lo ya cargado» de Del catálogo va en su `<summary>`, y la ayuda, al abrirla.

Para no perder campos ocultos:

- `openAdvancedSearchForm(field)` abre el `<details>` que contiene el campo antes de enfocarlo.
- Al enviar con un error de validación, se abre la sección del primer campo inválido.

Un `<details>` cerrado sigue enviando sus campos, igual que un elemento oculto.

### D4. Pie de la columna

El pie va fijo al final de la columna, sobre el fondo de la tarjeta. Muestra la cifra de criterios («3 criterios», visible
solo si hay alguno), «Quitar todo» (enlace a la pestaña sin campos, el «Limpiar» de hoy) y «Aplicar» (`type="submit"`,
ámbar). Buscar, junto al campo principal, envía el mismo formulario. Por debajo de `lg`, el pie conserva el comportamiento
del requisito de envío fijo: se pega al pie de la pantalla mientras los filtros están abiertos.

### D5. Criterios aplicados y «Quitar todo»

Desde `lg`, `CriteriaChips` va entre el campo principal y los resultados, sin caja y sin «Editar búsqueda», con «Quitar
todo» al final. Por debajo de `lg` sigue la barra de hoy, con «Editar búsqueda» y «Quitar todo». `AdvancedSearchDisclosure`
deja de ocultar desde `lg`: el contenedor cerrado lleva `hidden lg:block` en lugar del atributo `hidden`, y el botón «Editar
búsqueda» lleva `lg:hidden`. Una búsqueda nueva sigue recogiendo los filtros por debajo de `lg`.

### D6. Sin criterios

La columna derecha muestra el campo principal y debajo una introducción: el título «Elige filtros o escribe un nombre» (o
«…un título»), el texto de introducción del formulario (sale de la tarjeta) y la aclaración de los campos del catálogo.
Debajo, los ejemplos y las recientes (`AdvancedSearchLanding`). Los ejemplos pasan de tres columnas a la cuadrícula que
quepa en 8/12.

### D7. Carga

`loading.tsx` dibuja la misma cuadrícula: un esqueleto de columna con tres secciones y otro de campo principal con filas
de resultados.

## Risks / Trade-offs

- [Soporte de `form=`] → Funciona en todos los navegadores actuales. Un navegador sin soporte enviaría el formulario sin el
  nombre: es un caso aceptable y el filtro sigue en la URL de los otros campos.
- [Un error de validación en una sección cerrada no se ve] → D3 abre la sección del primer campo inválido.
- [La vista Tabla en 8/12 a 1024 px es estrecha] → `ResultsTable` ya tiene `overflow-x-auto`. Se revisa a 1024 px.
- [Dos lugares para enviar (Buscar y Aplicar)] → Envían el mismo formulario, igual que en el mockup elegido.
- [Los tests buscan campos dentro del `<form>` por su rol] → Se ajustan a los controles asociados con `form=`. Siguen
  dentro del formulario accesible porque el formulario es el mismo.

## Migration Plan

Solo interfaz; se revierte con el commit.

## Open Questions

Ninguna.
