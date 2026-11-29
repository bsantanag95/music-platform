## Context

Tras la fase 2, la página es una cuadrícula. Desde `lg`, la columna de filtros (`AdvancedFiltersPanel`, que contiene
`<form id="advanced-search-form">`) va a la izquierda. Por debajo de `lg` todo va en una columna: campo principal, barra
(pastillas, «Quitar todo» y «Editar búsqueda»), panel y resultados.

`AdvancedFiltersProvider` guarda `open`. Con una búsqueda en curso empieza cerrado, y con un `searchKey` nuevo vuelve a
cerrarse. Escucha `advanced-search:edit` para abrir el panel, abrir la sección del campo y enfocarlo. El panel cerrado
lleva `hidden lg:block`.

El sitio ya tiene `Dialog` (`src/components/ui/Dialog.tsx`): un portal con foco atrapado, Escape, clic en el fondo y
bloqueo del desplazamiento, y variantes `sheet` y `bottom`. `DiaryFilterBar` usa el rótulo «Filtros · N».

## Goals / Non-Goals

**Goals:** hoja inferior modal para los filtros por debajo de `lg`; «Filtros · N»; atajos de década; que sin JavaScript
siga funcionando.

**Non-Goals:** escritorio; décadas en «Activo entre» y duración; un componente de hoja común para el sitio.

## Decisions

### D1. El panel mismo es la hoja, sin portal

Por debajo de `lg`, `AdvancedFiltersPanel` pasa de estar en el flujo a ser una hoja:

- **Cerrada:** `max-lg:hidden`.
- **Abierta:** `max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:z-50 max-lg:max-h-[85dvh]` con bordes superiores
  redondeados, `role="dialog"`, `aria-modal="true"` y `aria-labelledby` del título.
- **Fondo:** un `<div>` hermano `fixed inset-0 bg-ink/70`, solo abierto y solo por debajo de `lg`. Un clic en él cierra.

Mientras está abierta, el proveedor atrapa el Tab dentro del panel, cierra con Escape, pone `overflow: hidden` en `body` y,
al cerrar, devuelve el foco al botón «Filtros».

No se usa `Dialog` porque monta el contenido en un portal solo mientras está abierto. El formulario tiene que estar siempre
en el DOM: el campo principal se asocia a él con `form=`, hay que contar los criterios y debe funcionar sin JavaScript. Se
copia la mecánica de `Dialog` (la misma lista `FOCUSABLE`) en el proveedor.

*Alternativa descartada:* un `<dialog>` nativo con `showModal()`. Saca el formulario de la cuadrícula de escritorio, y en
`lg` el mismo elemento tendría que ser columna y diálogo a la vez.

### D2. Sin JavaScript: `:target`

El botón «Filtros · N» es un `<a href="#advanced-search-filters">`. Mientras no hay JavaScript, el panel cerrado lleva
`max-lg:target:fixed …` (los mismos estilos que abierto), así que el ancla abre la hoja con CSS. El botón de cerrar es un
`<a href="#">`. Con JavaScript, los dos enlaces hacen `preventDefault` y usan el estado: el `hash` no cambia y Next no
desplaza la página. Si la página carga ya con el ancla en la URL (un enlace copiado sin JavaScript), el proveedor la quita
con `location.replace("#")` y abre la hoja por estado. Así `:target` no la deja abierta al cerrarla. Hoy, sin JavaScript
y con una búsqueda, los filtros del teléfono quedan ocultos sin forma de abrirlos. Esto lo corrige.

*Alternativa descartada:* mostrar los filtros en el flujo hasta hidratar y ocultarlos después. Mueve la página al hidratar.

### D3. Barra del teléfono

Por debajo de `lg`, la barra bajo el campo principal es una fila con «Filtros · N» (pastilla con borde, ícono de filtros
y cifra en ámbar) seguida de las pastillas de criterios y «Quitar todo». Es la misma barra que ya existe: «Editar
búsqueda» se reemplaza por «Filtros». Sin búsqueda, la barra muestra solo «Filtros». Desde `lg` el botón lleva `lg:hidden`
y la barra queda como en la fase 2.

N es la cantidad de criterios de la URL (`criterionChips`), sin contar el campo principal, porque ese ya se ve. La cifra en
vivo de lo que se está editando la da el pie de la hoja.

### D4. Cabecera y pie de la hoja

Dentro del `<form>`, antes de las secciones, una cabecera `lg:hidden` con el título «Filtros» (el `aria-labelledby` del
diálogo) y un botón de cerrar (×). Las secciones se desplazan dentro de la hoja (`max-lg:overflow-y-auto` en el contenedor
que ya existe) y el pie con «Aplicar» queda al final, ya no `sticky`, porque la hoja tiene su propio alto. Al enviar,
`router.push` cambia `searchKey` y la hoja se cierra.

### D5. Al pasar a `lg`

Un `matchMedia("(min-width: 64rem)")` cierra la hoja (y libera el `body`) si la ventana crece con la hoja abierta. Desde
`lg` el panel es la columna, sea cual sea el estado.

### D6. Atajos de década

Bajo el rango de año (`begin` en Artistas, `year` en Álbumes) va una fila de botones `type="button"` en pastillas pequeñas
(mismo `pillClass` con alto de 32 px): 60s, 70s, 80s, 90s, 2000s, 2010s, 2020s. Cada uno lleva `aria-pressed` y una
etiqueta accesible «Década de 1980».

- **Al pulsar:** escriben 1980 y 1989 en desde y hasta, disparan `input` para que el recuento, los errores y la etiqueta
  sigan igual que al escribir, y se marcan.
- **Marca:** una década está marcada si desde y hasta coinciden exactamente con ella. Se recalcula en cada `input` del
  rango.
- **Pulsar la marcada:** vacía los dos campos.

Solo se muestran tras hidratar (`hydrated`): sin JavaScript serían botones que no hacen nada.

## Risks / Trade-offs

- [Dos mecanismos de apertura (estado y `:target`)] → `:target` solo actúa si el `hash` cambia, y con JavaScript se evita
  que cambie. Un test comprueba que con JavaScript el `hash` sigue vacío.
- [Foco atrapado escrito a mano] → Es la misma lógica de `Dialog`. Los tests cubren Tab, Escape y la devolución del foco.
- [`85dvh` con el teclado del teléfono abierto] → `dvh` sigue el alto visible. El campo enfocado se desplaza a la vista,
  como ya lo hace la apertura por sugerencia.
- [Las sugerencias de la búsqueda amplia abren una hoja encima de los resultados] → Es lo esperado: se edita el campo y
  se aplica.

## Migration Plan

Solo interfaz; se revierte con el commit.

## Open Questions

Ninguna.
