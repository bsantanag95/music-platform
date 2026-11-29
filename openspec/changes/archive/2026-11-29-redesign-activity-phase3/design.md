## Context

Fase 3 y última del rediseño de `/activity` (dirección «B · Pulso»; plan en
`openspec/changes/archive/2026-11-29-redesign-activity-phase1/design.md`). Hoy, `page.tsx` (server) arma una rejilla de dos columnas: el
feed (`ActivityTabs` o `CommunityActivitySection`, clientes) y `ActivityContextRail` (server, async). Por debajo de `lg` el riel va después
de la lista, con sus dos módulos: «Con más conversación esta semana» (`listTrendingConversations`) y «Únete a la comunidad» / «Sigue a más
gente».

## Goals / Non-Goals

**Goals:** contexto dentro de la lectura en el teléfono, una sola invitación por zona, tarjeta del riel con beneficios.

**Non-Goals:** avatares de quienes conversan, cambios de servicio, otras superficies.

## Decisions

### Bloques intercalados: `interludes` en `FeedActivityList`
`FeedActivityList` gana `interludes?: { after: number; node: ReactNode; key: string }[]`. `after` cuenta filas de la lista (los
encabezados de bloque de fecha no cuentan) y el bloque se dibuja como `<li role="presentation">` después de esa fila. Si la lista tiene
menos filas, el bloque va al final. Cada bloque se dibuja una sola vez, aunque «Cargar más» sume páginas: `after` se mide sobre la lista
completa, así que no se mueve. La clase `lg:hidden` va en el `li`, porque en escritorio esos bloques están en el riel.
*Alternativa descartada:* partir la lista en dos `<ul>` desde `CommunityActivitySection`: rompería los bloques de fecha y el `divide-y`.

### Quién arma los bloques
`page.tsx` (server) renderiza los nodos: `ConversationStrip` (server, mismos datos `conversations` que el riel) y, sin sesión,
`JoinInvite variant="compact"`. Los pasa como `interludes` a `ActivityTabs`, que los reenvía a cada panel, o a `CommunityActivitySection`,
que los reenvía a `FeedActivityList`. Pasar nodos de servidor como props a un componente cliente está permitido y no suma mensajes al
cliente. Si el panel queda vacío (estado vacío o filtro sin resultados), los bloques se dibujan debajo del estado vacío (`lg:hidden`), para
que el contexto no desaparezca en el teléfono.

### El riel por debajo de `lg`
`ActivityContextRail` recibe `inlineBelowLg` (la página lo pasa siempre). El módulo de conversación y la invitación sin sesión llevan
`hidden lg:block` porque en el teléfono ya van dentro del feed. «Sigue a más gente» (con sesión) sigue después de la lista. Si en el teléfono
no queda ningún módulo visible, el `aside` también se oculta por debajo de `lg`, para que no quede un hueco con su separación.

### Tira de conversación
`ConversationStrip`: título «Con más conversación esta semana», lista horizontal con `overflow-x-auto` y `snap-x`, elementos de 128 px
(carátula cuadrada, título y artista truncados, «N personas» solo desde 5: `PEOPLE_COUNT_MIN_SHOWN`), de borde a borde como los chips.
Reutiliza `PEOPLE_COUNT_MIN_SHOWN` y los enlaces de `ActivityContextRail` (`albumHref`, `artistHref`).

### Invitación con beneficios
`JoinInvite` (server) se usa en dos variantes. `rail`: título «Súmate a la conversación», tres beneficios con marca de verificación y
«Crear cuenta» a todo el ancho. `compact`: título, una línea y el botón. Mensajes nuevos: `feed.community.rail.joinBenefits.{rate,review,
follow}`. `joinTitle` cambia a «Súmate a la conversación» («Join the conversation») y `joinDescription` queda para la versión compacta.
Los beneficios describen funciones existentes y documentadas en la Ayuda: valoración con estrellas o puntaje detallado, reseñas de álbum y
comentarios, y seguir personas.

### Sin avatares
La regla de «Conversación de la semana» muestra la cifra solo desde 5 personas para no delatar quiénes son cuando son pocas. Unos avatares
de quienes conversan, como los del mockup, mostrarían exactamente eso, así que se descartan.

## Risks / Trade-offs

- **Interludios en las tres pestañas:** con sesión, la tira aparece también en «Siguiendo» y «Tú». Es contexto de toda la comunidad, no de
  la pestaña; se acepta para que el teléfono no pierda el módulo según la pestaña.
- **Filas, no entradas:** `after` cuenta filas ya agrupadas (una corrida plegada es una fila), que es lo que la persona ve.

## Migration Plan

Sin datos ni API; revertir es revertir el commit.

## Open Questions

_(ninguna)_
