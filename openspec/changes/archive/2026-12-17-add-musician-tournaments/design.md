## Context

- `tournament` y `tournament_entry` ya admiten `entity_type = 'artist'`. Cada cuadro (`user_list`, `kind = 'bracket'`) pertenece a un torneo.
- Los instrumentos llegan de MusicBrainz y están en `membership_period.instruments` y `artist_support.instruments` (texto en inglés, sin normalizar) y en
  `personnel_credit.attributes`.

Medido el 2026-12-17 en la base de desarrollo (`.env`), personas distintas por instrumento en formaciones de bandas:

| Instrumento | Músicos | Con foto |
|---|---|---|
| Voz (incluye coros) | 655 | 140 |
| Guitarra | 547 | 103 |
| Bajo | 358 | 43 |
| Batería | 308 | 36 |
| Teclados | 234 | 36 |

- **Huecos:** Jimi Hendrix, Prince y Neil Peart son hoy stubs (`type = 'unknown'`) sin instrumentos. Los solistas no tienen formación.
- **Costo:** filtrar `membership_period` por instrumento recorre 5.873 filas en unos 2 ms. No hace falta un índice nuevo.

## Goals / Non-Goals

**Goals:** armar y jugar un cuadro de músicos en el mismo flujo de hoy; que siempre se sepa de qué instrumento se habla; que un dato incompleto nunca
impida agregar a alguien.

**Non-Goals:** tier lists de músicos; instrumento en ligas, en vivo y duelos directos; corregir datos de MusicBrainz; un ranking global de músicos;
sugerir por género.

## Decisions

**1. El instrumento va en `tournament`, no en un tipo de entidad nuevo.** Un músico es un artista. Con `entity_type = 'musician'` habría que tocar todos
los `CHECK`, uniones y enlaces que ya funcionan. `tournament.instrument` es una columna de texto nula con dos reglas en la base: valor dentro de la lista
y solo con `entity_type = 'artist'`. Los cuadros lo leen por `tournament_id`, sin copiarlo, así que no puede contradecirse.

**2. Cinco instrumentos fijos**, con clave estable `guitar`, `bass`, `drums`, `keyboards` y `vocals`. Una lista corta da torneos comparables y permite
traducir bien cada nombre («guitarristas», «guitarists»). Un sexto instrumento requiere una migración pequeña. Alternativa descartada: usar los nombres
de MusicBrainz, que separan `guitar`, `electric guitar` y `acoustic guitar`.

**3. Equivalencias explícitas, no por coincidencia de texto.** Una tabla en código asigna cada nombre de MusicBrainz a un instrumento. Buscar «bass» dentro
del texto incluiría `bassoon` y `bass trombone`. «Voz» solo toma `lead vocals`: los coros (250 personas) no hacen cantante a un
guitarrista. Un nombre desconocido no pertenece a ninguno.

**4. Las sugerencias salen de formaciones y músicos de apoyo, no de créditos de discos.** Los créditos suben guitarra de 547 a 1.131 personas, pero
incluyen a quien tocó una vez en una canción. Es preferible una lista más corta y creíble; el buscador cubre el resto.

**5. Orden de las sugerencias:** cuántas cuentas valoraron o siguen a las bandas donde toca ese instrumento (o al músico), luego cuántas bandas, luego
nombre. No hay popularidad externa guardada por artista. Solo se usan conteos agregados. Se piden 24 por página y el cliente no recibe el conteo.

**6. Se aceptan personas y artistas sin tipo (`unknown`); se rechazan `group` y `various`.** Rechazar los `unknown` dejaría fuera a Jimi Hendrix. Una vez
creado, el cuadro no se rompe si un stub resulta ser un grupo: los participantes de un torneo son fijos.

**7. Las notas de artista no participan.** En un cuadro de músicos, la siembra es el orden elegido y «Resolver por mis notas» no se ofrece; «No conozco a
ninguno» elige la mejor siembra. El cuadro de la comunidad tampoco
desempata por nota media (visto al implementar): decide la siembra. La API tampoco devuelve `score` para estos cuadros, para que ninguna vista lo use por error.

**8. Bandas visibles:** hasta dos por músico, donde toca ese instrumento, con el mismo orden de la decisión 5. Se leen en un solo lote por cuadro. Son
datos de lectura y no se guardan en el torneo. Sin dato, no se muestra nada.

**9. Fotos en segundo plano** con la sincronización de ficha existente y `scheduleBackground`, solo para participantes sin foto y con la ficha vencida. Se
descarta bajo carga (ADR 0065). No cambia la regla de licencia (ADR 0021).

**10. Filtro «Músicos» en la lista:** `?type=musician` son los torneos con instrumento y `?type=artist` los de artistas sin él. Ligas, en vivo y duelos no
tienen músicos en esta fase.

**11. ADR nuevo** (siguiente número libre) para las decisiones 1, 2 y 7, porque la tier list de la fase 2 las va a reutilizar.

## Risks / Trade-offs

- **Pocas fotos (19 % en guitarra)** → iniciales y color propios, como hoy, más la búsqueda en segundo plano. Muchos cuadros se verán con varias iniciales.
- **Faltan músicos conocidos en las sugerencias** → el texto dice que son sugerencias y el buscador está siempre a la vista.
- **Instrumento secundario** (Dave Grohl figura en guitarra y en batería) → es correcto según el dato; quien arma decide.
- **Alguien agrega a un cantante en un cuadro de guitarra** → se permite. Exigir el dato excluiría a quien no lo tiene.
- **Una edición de MusicBrainz cambia las bandas mostradas** → solo cambia el texto de apoyo, nunca los participantes.

## Migration Plan

1. `0120` agrega una columna nula y dos `CHECK`. No hay relleno: los cuadros actuales de artistas quedan sin instrumento.
2. Se aplica primero en la base de scratch y en la real solo con autorización, antes de desplegar el código.
3. Para volver atrás basta el código anterior: ignora la columna y los cuadros de músicos se ven como cuadros de artistas.

## Open Questions

Ninguna que bloquee. Si otro cambio toma antes el `0120`, se usa el número siguiente.
