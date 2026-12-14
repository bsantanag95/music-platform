## Context

Maqueta aprobada el 2026-12-12 (lámina "Inicio con sesión"). Inicio con sesión ya tiene «Para jugar» (`home-play`): 3 duelos sin votar y 4 cuadros de
quienes sigue. `listCommunityRankings` ya lista tier lists con su visibilidad y el filtro «De quienes sigo»; `createTierList` ya arma desde una
discografía o desde ítems elegidos y ubica cada uno por la nota de su dueño; `findOwnArtistTierList` ya sabe si la persona ordenó a un artista.

## Goals / Non-Goals

**Goals:** que las tier lists se vean sin buscarlas; convertir notas ya puestas en una tier list en un toque; dar un siguiente paso a un cuadro.

**Non-Goals:** rediseñar Inicio; tocar Inicio sin sesión, que ya tiene el duelo del momento; pasar de una tier list a un cuadro; tier lists de
artistas; guardar avisos descartados.

## Decisions

**D1. El estante va en su propia sección, después de «Para jugar».** Votar y ordenar el gusto propio son cosas distintas: es la razón de la fase 1.
«Para jugar» conserva su nombre; la maqueta decía "Para votar", pero la sección incluye cuadros, que se arman y no se votan.

**D2. Primero quienes sigue; si no hay, la comunidad.** Se lee con `following`; solo si vuelve vacío se leen las recientes de la comunidad. No se
mezclan: el título dice cuál de las dos es. Las propias nunca aparecen (en la comunidad hace falta excluirlas). Solo tier lists, no Tops: la tarjeta
con niveles es la que se entiende de un vistazo y el estante es corto.

**D3. "Casi todo" = al menos 5 discos valorados y el 80 % de la discografía principal.** Discos de la sección principal, con la misma regla
(`isMainDisc`) que usa la tier list que se va a armar, y solo de artistas con la discografía ya sincronizada: sin ella no se conoce el total. Se
toman los candidatos de la persona con una consulta y se cuentan sus totales en otra, por lote. Alternativa descartada: calcular el porcentaje de
todos los artistas en SQL, que duplicaría `isMainDisc`.

**D4. El aviso caduca solo.** Aparece si la última nota a un disco de ese artista tiene 30 días o menos, y deja de aparecer cuando la persona arma una
tier list de ese artista (`findOwnArtistTierList`). Con varios candidatos, gana la nota más reciente. Así nadie ve el mismo aviso para siempre y no
hace falta guardar un descarte, que pediría una tabla o `localStorage` y cambiar `/cookies`.

**D5. El botón arma, no pregunta.** Reutiliza `TierFromDiscographyButton`: crea la tier list privada con las notas y abre el editor, igual que desde la
página del artista. Publicarla sigue siendo un gesto aparte.

**D6. En vivo: el torneo que se vota ahora y cierra antes**, con la tarjeta de Torneos (`PlayLiveTile`). Uno solo. No mira si la persona ya votó la
ronda: la tarjeta también sirve para ver cómo va. No cierra rondas al leer.

**D7. De cuadro a tier list con `source: picked`.** El cierre del cuadro manda los ids de sus participantes; el servidor los ubica por la nota de la
persona y deja sin valorar en la bandeja. El resultado del cuadro no decide niveles: `tier-laminas` fija que el nivel sale de la nota, y un finalista
con 3 estrellas en S contradiría lo que la persona ya dijo. El título es el del cuadro. El botón no aparece en cuadros de artistas ni antes del campeón, ni en los de 64: una tier
list admite 50 y elegir cuáles quedan fuera pediría otra pantalla.

**D8. El aviso no depende del estante.** Si no hay ninguna tier list para mostrar, la sección muestra solo el aviso; sin ninguno de los dos, no hay
sección.

## Risks / Trade-offs

- **Inicio ya es larga y suma una sección** → el estante es de 3, sin carrusel, y desaparece sin contenido.
- **Más lecturas en la página más visitada** → van en paralelo y acotadas; criterio de cierre: menos de 50 ms cada una en la BD de scratch con una
  cuenta de 2 000 notas, y sin aumento visible del tiempo de Inicio.
- **80 % puede quedar corto o largo** → es una constante con su test; se ajusta sin cambiar la spec del botón.
- **Tocar dos veces «Ordénalos» crea dos tier lists** → mismo comportamiento que los demás accesos de armado; el botón se desactiva mientras crea.

## Migration Plan

Sin migración. Volver atrás es revertir el cambio.

## Open Questions

Ninguna bloqueante.
