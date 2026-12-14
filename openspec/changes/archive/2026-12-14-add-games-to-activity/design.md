## Context

Hay tres lecturas de actividad, todas paginadas con el mismo cursor `(fecha, id)`:

| Lectura | Dónde se ve | Láminas hoy | Torneos en vivo y ligas hoy |
|---|---|---|---|
| `listFeed` | «Siguiendo», `/me/feed`, Inicio | Sí (`kind: "list"`, `lamina: true`) | No |
| `listCommunityActivity` | «Recientes», Inicio | No | No |
| `listMyRecentActivity` | «Tú», «Última vez» de Inicio | No | No |

Las Láminas tienen audiencia (nacen en «Solo yo»). Los torneos en vivo y las ligas no: son siempre públicos.

## Goals / Non-Goals

**Goals:** ver lo propio en «Tú»; que las Láminas públicas se descubran en «Recientes»; que los seguidores se enteren de que hay algo que votar.

**Non-Goals:** Diario, notificaciones, enfrentamientos sueltos, jornadas o resultados («ganó X»), favoritos en «Tú», comentarios
de duelos en la actividad, cambios visuales en Inicio.

## Decisions

### D1. Las Láminas reutilizan `kind: "list"`

`listFeed` ya las publica así. Se agrega `list.laminaKind` (`top | tier | bracket`, opcional) para el texto. `lamina` se conserva,
así que una respuesta vieja sigue validando. *Alternativa:* un `kind` por tipo; rompe el filtro `list` actual y duplica el render.

### D2. Torneos en vivo y ligas: `kind: "game"`

`{ kind: "game", id, createdAt, game: { type: "live" | "league", title, entityType }, author }`, sin `audience`, porque no la
tienen. La fecha es la de creación y hay una sola entrada por torneo o liga: jornadas, rondas y temporadas nuevas no la suben.

### D3. Una sola entrada por lista, fechada en `updated_at`

Igual que en el feed. Así, una tier list armada en privado hace semanas aparece arriba al hacerla pública. El costo es que
editarla la vuelve a subir; como es una única entrada, no inunda la lista. *Alternativa:* guardar la fecha de publicación;
exige migración y se descarta hasta que se vea un abuso real.

### D4. Condiciones de una Lámina, en un solo lugar

La regla «tiene algo que mostrar» (Top con al menos un puesto, tier list con algo en un nivel, cuadro siempre) sale de
`listFeed` a una función compartida por las tres lecturas. «Recientes» exige audiencia `public`, perfil público, cuenta
activa, sin ocultar por moderación y sin bloqueo. «Tú» usa la misma regla de contenido sin filtro de audiencia: un borrador
vacío no aparece; se sigue desde «Mis juegos».

### D5. Inicio pide solo lo que muestra

Es el riesgo principal. «Última vez» busca, entre las 10 entradas propias más recientes, una escucha, valoración, comentario o
reseña; si no la encuentra, **trata la cuenta como nueva**. Con diez Láminas recientes pasaría eso. `listMyRecentActivity` y
`listCommunityActivity` aceptan una lista de tipos, e Inicio pasa los que usa hoy. De paso consulta menos fuentes.

### D6. «Recientes» no suma torneos en vivo ni ligas

Ya tienen sitio en Torneos y en Inicio. Si quien los creó tiene seguidores, el anuncio llega por «Siguiendo».

### D7. Textos

En tercera persona, «Publicó / Actualizó una tier list · un Top · un cuadro», «Abrió un torneo en vivo», «Empezó una liga». En
«Tú», «Armó una tier list», etc.: un borrador privado no se «publicó», y la pestaña ya habla sin sujeto («Creó una lista»),
así que no se usa la segunda persona. La entrada lleva su audiencia.

## Risks / Trade-offs

- [Inicio confunde a alguien activo con una cuenta nueva] → D5, con un test de diez Láminas recientes.
- [Una Lámina privada se filtra a «Recientes»] → condición de audiencia en SQL y smoke test con privada, de seguidores, oculta y bloqueo.
- [Más consultas por página] → dos fuentes en «Siguiendo», tres en «Tú», una en «Recientes», todas con límite y en paralelo; se
  miden con `EXPLAIN` en scratch antes de cerrar.
- [Clientes con `switch` por `kind`] → el tipo discriminado obliga a cubrir `game` en compilación.

## Migration Plan

Solo código: se despliega y se revierte sin tocar datos. Lo ya creado aparece desde el primer día, con su fecha real.

## Open Questions

Ninguna que bloquee.
