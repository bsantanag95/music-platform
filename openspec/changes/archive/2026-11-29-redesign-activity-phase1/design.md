## Context

`/activity` (página Comunidad) se rediseñó en octubre (`redesign-activity-page`: pestañas en la URL, chips de tipo, bloques de fecha,
tarjeta de reseña, riel de contexto). La auditoría del 2026-11-28 la miró sin sesión, junto a Inicio y Explorar ya modernizados, y
encontró:

- **Marco:** `max-w-6xl` (1152 px) contra los 88rem (1408 px) de la cabecera, Inicio, Explorar, artista y álbum. A 1440 px el borde
  izquierdo no coincide con el logo.
- **Títulos:** h1 «Comunidad» de 30 px más un h2 «Recientes» de 20 px para la única sección que se ve sin sesión.
- **Invitación:** solo en la tarjeta «Únete a la comunidad» del riel. Por debajo de `lg` el riel va después de la lista: a 390 px
  «Crear cuenta» aparece a 946 px.
- **Filas:** todas pesan igual; las valoraciones agrupadas son texto mono de 12 px sin carátulas (Fase 2).
- **Contexto:** «Con más conversación» casi nunca aparece con poca actividad y, en el teléfono, va al final (Fase 3).

Se eligió **B · Pulso** con la tarjeta de reseña de **A · Tablón**. Decisiones del 2026-11-28: **dos columnas** (feed + riel, sin la
columna izquierda de filtros e índice de fechas del mockup) e invitación en **cabecera + riel**, con una tarjeta dentro del feed en el
teléfono (Fase 3).

## Plan en tres fases

| Fase | Cambio | Alcance |
| --- | --- | --- |
| 1 | `redesign-activity-phase1` (este) | Marco de 88rem, cabecera de página (título a escala de Explorar, frase de entrada) con «Crear cuenta» e «Iniciar sesión» sin sesión, sin el h2 visible «Recientes», riel de 300 px, chips fijos bajo la cabecera y con desvanecido por debajo de `lg`. |
| 2 | `redesign-activity-phase2` | Filas por peso, solo en `/activity` (opt-in en `FeedActivityList`): **valoraciones agrupadas como estante de carátulas** con la nota compacta (`★ 4,5` / `★ 92/100`) bajo cada una; **tarjeta de reseña de A** (carátula de 96 px, titular de 19–22 px, extracto serif de 16 px a 4 líneas); **comentarios en serif de 16 px**; metadato a 13 px y avatar de 22 px. `/me/feed` e Inicio no cambian. |
| 3 | `redesign-activity-phase3` | Contexto: por debajo de `lg`, «Con más conversación esta semana» como **tira horizontal después de la cuarta entrada** (no al final); sin sesión, **una tarjeta de invitación dentro del feed** en el teléfono; tarjeta del riel con tres beneficios (valorar, reseñar, seguir). Se evalúa sumar los avatares de quienes conversan (dato nuevo del servicio, solo perfiles públicos, mismas reglas de bloqueo). |

Cada fase se archiva, se fusiona y se publica antes de abrir la siguiente.

## Goals / Non-Goals

**Goals:** invitación visible en la primera pantalla sin sesión, un solo título visible, mismo marco y escala que Inicio y Explorar,
filtro a mano al recorrer la lista en el teléfono.

**Non-Goals:** anatomía de filas (Fase 2), contexto e invitación dentro del feed (Fase 3), columna izquierda (descartada), `/me/feed` e
Inicio, datos y API.

## Decisions

### Marco y columnas
`main` pasa a `mx-auto w-full max-w-[88rem] px-4 sm:px-8 xl:px-12` (el de Explorar y la búsqueda avanzada). La rejilla se mantiene en
`lg:grid-cols-[minmax(0,1fr)_300px]`. La columna del feed conserva `max-w-3xl`: el espacio extra a 1440 px queda entre el feed y el riel,
no estira la lectura. *Alternativa descartada:* repartir el ancho estirando el feed: líneas de más de 90 caracteres en la tarjeta de reseña.

### Cabecera de página
Miga de pan, h1 en la escala de página de Explorar (`text-[clamp(2.5rem,5vw,4rem)] font-bold leading-[0.95] tracking-[-0.035em]`) y la
frase de entrada (`feed.community.subtitle` reescrita: «Lo que la gente está valorando, comentando y reseñando ahora, en orden de
llegada.»). Sin sesión, a la derecha de la frase desde `sm` y debajo en el teléfono: enlace con forma de botón ámbar «Crear cuenta»
(`/auth/register`) e «Iniciar sesión» (`/auth/login`) como enlace de texto. Mismos destinos y estilo de botón que el Header; los textos son `common.createAccount` y
`common.login`, que la página ya carga para la miga de pan. Es un server component: no suma mensajes al cliente. Con sesión no se muestra nada en ese lugar.

### Un solo título visible
`CommunityActivitySection` ya recibe `headingKey` solo en el caso sin sesión. El h2 pasa a `sr-only` y la sección se etiqueta con él
(`aria-labelledby`), así la estructura de encabezados sigue siendo h1 → h2 para los lectores de pantalla. *Alternativa descartada:* borrar
el h2: la lista quedaría como región sin nombre.

### Chips fijos y con desvanecido, solo en `/activity`
`CommunityActivitySection` envuelve `FeedKindChips` en una franja `sticky` por debajo de `lg`: `top-[4.3125rem]` (la cabecera global mide
69 px por debajo de `lg`, como en la barra de pasillos de Explorar), fondo `ink` translúcido con `backdrop-blur`, borde inferior y
márgenes negativos para ir de borde a borde. Desde `lg` la franja deja de ser fija: el riel ya es `sticky` y la fila entra completa. Como
la franja vive dentro de la sección del panel, deja de estar fija cuando termina la lista. Con sesión, la franja queda dentro del panel
de la pestaña y se comporta igual.

El desvanecido reutiliza la lógica de `ActivityTabs` (`useOverflowFade`), que se extrae a `src/components/ui/use-overflow-fade.ts` y se
comparte. `FeedKindChips` gana una prop opcional `fadeOverflow` (por defecto `false`), así `/me/feed` no cambia.

## Risks / Trade-offs

- **Dos invitaciones sin sesión en escritorio** (cabecera y riel). Es la decisión tomada; la del riel se rediseña con beneficios en la
  Fase 3 para que no repita la de la cabecera.
- **Franja fija + bloques de fecha:** los encabezados de fecha no son fijos, así que no hay dos capas fijas que se tapen. Si la Fase 2 o
  la 3 los vuelven fijos, deberán ir debajo de la franja.
- **`scroll-margin`:** no hay anclas internas en `/activity`, así que la franja no tapa ningún destino de salto.

## Migration Plan

Sin datos ni API. Se despliega como cualquier cambio de interfaz; revertir es revertir el commit.

## Open Questions

_(ninguna para esta fase)_
