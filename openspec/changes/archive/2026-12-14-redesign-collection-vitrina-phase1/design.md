## Context

`CollectionShelf` (cliente) sirve a la colección propia y a la ajena (`readOnly`), y elige entre `ShelfGrid` (Estantería),
`EntriesDetailed` (Lista detallada) y `EntriesIndex` (Índice). `ShelfGrid` es una grilla de `CoverThumb` cuadradas con el
menú `⋯` encima. La edición ya se abre en una hoja lateral (`CollectionEditSheet`, `Dialog size="sheet"`). Auditoría y
mockups: `mockups/me-collection-2026-12/` (dirección elegida: `b-vitrina.html`).

## Plan por fases

| Fase | Cambio | Contenido |
|---|---|---|
| 1 | `redesign-collection-vitrina-phase1` (este) | Objetos sobre la repisa, pegatina de edición, ficha de la copia, "Revisar edición", ancho; también en la colección ajena |
| 2 | `redesign-collection-vitrina-phase2` | Tengo y Busco en una sola página: buscados como siluetas, buscador común "¿Ya lo tengo?", barra en dos filas y filtros recogidos |
| 3 | `redesign-collection-vitrina-phase3` | Vista Lomos (color calculado de la carátula y guardado, con migración) y Lista única que funde Detallada e Índice |

Cada fase se publica sola y deja la página coherente.

## Goals / Non-Goals

**Goals:**
- Reconocer el formato de una copia por su forma, sin leer.
- Dar protagonismo a la edición y un lugar donde ver la copia completa.
- Mantener todas las funciones actuales (menú, selección, deshacer, agrupar, teclado, 44 px táctiles).

**Non-Goals:**
- Unir Tengo y Busco, rehacer la barra de herramientas o el buscador (Fase 2).
- Lomos, color por carátula y fusión de vistas de lista (Fase 3).
- Guardar el color del vinilo, el estado de la copia o la edición exacta del catálogo.
- Cambiar el bloque de colección del perfil (`CollectionPreview`).

## Decisions

**D1 · Un componente presentacional `CollectionObject`.** Recibe `format`, `attributes`, `cover`, `size` y `priority`; es
decorativo (`aria-hidden`), sin estado. Dibuja con HTML y CSS (no SVG ni imágenes nuevas) y reutiliza `CoverThumb`, que ya
resuelve la carátula ausente o rota con la silueta de disco. Lo usan la Vitrina y la ficha; la Fase 2 lo usará en Busco.
Alternativa descartada: una variante de `CoverThumb`, que es común a todo el catálogo.

**D2 · Proporciones suavizadas.** Vinilo 1, CD 0,79 y casete 0,54 del ancho de la funda, no la escala real (un CD mide
menos de la mitad que un vinilo y su carátula sería ilegible). "Otro" es una funda sin disco, del tamaño del CD.

**D3 · El color del disco no se inventa.** `colored-vinyl` solo dice que el vinilo es de color, no cuál. En vez de tomarlo
de la carátula, como en el mockup, el disco usa un tono fijo del sistema (petróleo) distinto del disco común. `picture-disc`
sí muestra la carátula en el disco, porque describe justamente eso. Si algún día se guarda el color, entra aquí.

**D4 · Repisa con flex, no con grilla.** Las celdas tienen anchos distintos, así que cada una aporta un tramo del borde
inferior (`flex: 1 1 auto`, sin separación horizontal) y un relleno decorativo completa la última fila. Las copias se
alinean por la base. El orden del DOM es el orden elegido: nada se reacomoda para llenar huecos.

**D5 · El objeto abre la ficha; el título, el álbum.** El objeto pasa a ser un botón con nombre "Ver copia: {título},
{formato}", y el título conserva el enlace (clic central y abrir en pestaña siguen funcionando). En modo selección el
objeto marca la copia, como hoy. Alternativa descartada: todo el bloque como enlace al álbum, que deja la copia sin vista.

**D6 · Una hoja a la vez.** `CollectionCopySheet` usa `Dialog size="sheet"`. "Editar copia" cierra la ficha y abre
`CollectionEditSheet`; al cerrar cualquiera, el foco vuelve al objeto que la abrió. La ficha lee la copia de la lista por
su id, de modo que refleja cambios optimistas y se cierra si la copia desaparece. No viaja en la URL.

**D7 · Pegatina = primer atributo compatible + "+N".** El orden es el que ya usa `EditionSummary`. Un atributo incompatible
con el formato (`incompatibleAttributes`) no va en la pegatina: genera "Revisar edición". Solo lo ve el dueño; en modo
lectura se omiten tanto el atributo incoherente como el aviso. La pegatina es texto visible, en una línea, con elipsis.

**D8 · El valor guardado del modo no cambia.** Sigue siendo `shelf`; cambia el nombre visible ("Vitrina" / "Display
shelf"). No hay migración de `localStorage`.

**D9 · Movimiento mínimo.** En dispositivos con hover, el disco asoma un poco más al pasar el cursor o con foco. Con
`prefers-reduced-motion` no hay transición.

**D10 · Excepción en `DESIGN.md`.** Los surcos (degradado radial) y la repisa se permiten solo en `CollectionObject` y la
Vitrina. Sigue sin haber sombras. Los colores nuevos (madera de la repisa, surco, plástico de la caja) van como tokens.

## Risks / Trade-offs

- [Caben menos copias por fila que hoy] → la página crece a `max-w-6xl`; medir que a 1440 px entren unas cinco y a 375 px, dos.
- [La pegatina tapa parte de la carátula] → una sola, pequeña y abajo; la ficha muestra la edición completa.
- [El gesto habitual de tocar la carátula para ir al álbum cambia] → el título enlaza y la ficha ofrece "Ver álbum".
- [Más nodos y degradados por copia] → 20 por página; comprobar que el desplazamiento con 100 copias sigue fluido.
- [Carátulas de terceros dentro de una caja dibujada] → la imagen no se recorta ni altera más que hoy (cuadrada, `object-cover`,
  250 px); en el CD el lomo va al lado, no encima.

## Migration Plan

Solo presentación: se despliega sin pasos previos y se revierte con el commit.
