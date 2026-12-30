## Context

Tras la Fase 1 la portada tiene ocho secciones: cruce, escenas, colecciones, Popular ahora, Mejor valorados, Lanzamientos, Premios y Salón de la Fama. La persona
responsable eligió la maqueta **B · Cruce** el 2026-12-29; el plan completo por fases está en
`openspec/changes/archive/2026-12-29-redesign-explore-cross-phase1/design.md`.

### Lo que dicen los datos

Medido el 2026-12-29 en la base de prueba (`music_platform_scratch`), en solo lectura. Es la única base local configurada en este equipo; hay que repetir la
medición cuando haya datos de producción.

| Qué | Hoy | Con un disco por artista |
| --- | --- | --- |
| Popular, 30 días (2 personas o más) | 10 discos | 2 artistas |
| Popular, 90 días (2 personas o más) | 13 discos | 5 artistas |
| Popular, desde siempre (1 persona o más) | 243 discos | 133 artistas |
| Mejor valorados (3 valoraciones o más) | 10 discos | 2 artistas |

Ningún período corto llega hoy a los seis artistas del mínimo. Popular pasa a «de siempre» y Mejor valorados se oculta. El diseño tiene que resolver bien ese
estado (D2), porque será el de los primeros meses.

Colecciones vigentes con álbumes: ocho, todas automáticas. Las curadas a mano están vacías. Quitadas las cinco repetidas quedan **tres**: «Un disco por década», «Para entrar a
{género}» y «Cumplen años en {mes}».

**Coste del límite por artista** (`EXPLAIN ANALYZE`, 2026-12-30, misma base): popularidad de siempre, de 7 a 100 ms; 30 días, de 0,7 a 1,7 ms. Muy por debajo de los 300 ms acordados, y
el resultado se guarda 15 minutos.

## Goals / Non-Goals

**Goals:** una regla por sección; un artista no llena un ranking; quien edita entiende en la consola qué sale en la portada y por qué.

**Non-Goals:** los de la propuesta. Tampoco cambiar el orden de las secciones que fijó la Fase 1.

## Decisions

### D1. Una sección de la comunidad con cuatro pestañas

«Lo que mueve a la comunidad» (ancla `comunidad`) reúne Álbumes, Artistas, Canciones y Mejor valorados. Se reutiliza `PopularTabs`, con los cuatro paneles
ya dibujados en el servidor. Cada pestaña dice su regla debajo: el período, o «Por promedio, entre los discos con al menos 3 valoraciones»; en las dos de discos se añade
«Un disco por artista».

Mejor valorados usa la misma rejilla numerada que Álbumes (`PopularTop`), con la nota en el lugar de «N personas» y el selector Estrellas / 1–100 dentro de
su panel. No aparece en las otras pestañas, donde no hay notas que cambiar.

`PopularTop` gana el menú «…» en sus tarjetas. Las de Mejor valorados ya lo tienen hoy (`AlbumRail`) y `album-quick-actions` lo exige en los discos de Explorar;
llevarlo a un componente sin menú sería perderlo. De paso lo recibe Álbumes, que no lo tenía. El menú va fuera del enlace de la tarjeta.

*Alternativa descartada:* dejar las dos secciones y quitar de una los discos de la otra. Mejor valorados mostraría «los mejores salvo los que ya viste», una
regla que nadie puede adivinar. En pestañas, un mismo disco puede estar en dos rankings sin que se vea dos veces.

### D2. Un disco por artista, contado antes que el mínimo

Cada artista entra con su disco mejor colocado y los siguientes se descartan. El artista es el del **primer crédito principal**, igual que en el cruce.
Los discos de «Various Artists» y los que no tienen crédito principal no se agrupan: no comparten autor.

El mínimo de seis se comprueba **después** de descartar. Así Popular amplía el período hasta reunir seis artistas y Mejor valorados se oculta si no los hay.

Se hace en SQL, con `row_number()` por artista sobre la puntuación ya calculada, y no recortando en memoria los doce primeros: con nueve discos de un artista
arriba, el recorte dejaría la pestaña casi vacía aunque hubiera otros detrás. En `popularity.ts` se aplica solo a «ahora»; el orden «Populares» y la colección
«Lo más popular del mes» usan la misma puntuación sin este límite. En `listTopRated` es una opción que solo pide Explorar: Inicio y el onboarding no cambian.

*Alternativas descartadas:* el primer disco de cada artista y luego los segundos, como en el cruce, porque una lista numerada dejaría de seguir el orden que declara;
y bajar el mínimo a menos de seis, porque un ranking de dos no orienta a nadie.

### D3. La plantilla declara si su regla ya tiene sección

Las plantillas `new-releases`, `upcoming`, `top-rated-quarter`, `popular-month` y `grammy-winners` quedan marcadas en su registro como «con sección propia en
la portada». La condición se aplica en SQL **antes** del tope, así que no ocupan lugar. Un test exige que toda plantilla nueva declare el dato.

El criterio es la **plantilla**, no la familia ni el origen. Una colección curada de la familia Premios («Debuts premiados», por ejemplo) no repite la regla de ninguna
sección y alguien decidió destacarla: sigue saliendo. No contradice el ADR 0038, que pide no separar por origen; lo matiza, y por eso lleva ADR.

Afecta solo a `/explore`. Inicio lee sus colecciones con otra función y no cambia, y `/explore/collections` las muestra todas.

*Alternativa descartada:* pausar esas cinco plantillas. Dejarían de existir también en su página y en el archivo, donde sí aportan.

### D4. La consola dice la verdad

`COLLECTION_RAIL_LIMIT` vale 10, pero el mosaico muestra seis (`MOSAIC_LIMIT`) y la especificación dice seis. Con diez vigentes, la consola marca
hoy «En el riel» cuatro colecciones que nadie ve. Se unifica en seis, con una sola constante.

Las colecciones de D3 reciben el estado `own_section` («Tiene su propia sección en Explorar») en vez de «Fuera del tope», que invitaría a subirlas de puesto sin efecto.
Siguen en la misma secuencia y se pueden ordenar, porque el orden también vale para Inicio y para la página de colecciones.

### D5. Con tres colecciones, una fila de tres

El mosaico ya resuelve de una a cuatro colecciones como una fila de tarjetas medianas. No se rellena con repetidas para llegar a seis. Al publicar colecciones curadas
la sección crece sola hasta el mosaico completo.

### D6. Lanzamientos: cuatro filas y una sola salida

`ReleaseTimetable` recibe cuántas filas mostrar y si ofrece desplegar el resto. Explorar pide cuatro sin despliegue, porque «Ver todo» ya lleva al listado; Inicio
sigue con seis y «Ver N más». La columna de estado solo existe en Próximos: en Novedades se quita, sin dejar el hueco. El mínimo para mostrar cada parte sigue en seis discos.

### D7. Premios y Salones en una sección de dos partes

Una sección con ancla `premios`: a la izquierda los premios, una fila por premio con su año y el ganador como texto; a la derecha los salones, con su tarjeta compacta. Dos
columnas desde `lg`; por debajo, una sobre otra. Cada parte conserva su «Ver todos». Con una sola parte, la sección ocupa todo el ancho y lleva el nombre de esa parte.
La línea de los salones dice en qué se diferencian: no premian el año, preservan grabaciones.

La fila táctil de ceremonias (`CeremonyRow`) no cabe en media página; se sustituye por la lista y se retira, porque solo la usa esta sección.

### D8. Las direcciones antiguas siguen llegando

| Ancla | Lleva a |
| --- | --- |
| `#popular` | La sección, con la pestaña Álbumes |
| `#mejor-valorados` | La sección, con la pestaña Mejor valorados abierta |
| `#salon-de-la-fama` | La parte de los salones, dentro de Premios |
| `#novedades`, `#proximos`, `#lanzamientos`, `#premios` | Igual que hoy |

`PopularTabs` lee el ancla al cargar y cuando cambia. Sin JavaScript, `#mejor-valorados` llega a la sección pero se ve Álbumes: hoy ese ranking se ve sin JavaScript y
dejará de verse, como ya pasa con Artistas y Canciones. Se acepta; el orden «Mejor valorados» de los listados sigue disponible.

### D9. Textos

| Dónde | Hoy | Pasa a |
| --- | --- | --- |
| Título de la sección | Popular ahora / Mejor valorados | Lo que mueve a la comunidad · *What moves the community* |
| Barra | Popular · Mejor valorados · Salones | Comunidad · Premios |
| Ventana de 30 días | …en la comunidad este mes | …en los últimos 30 días |
| Familia `rankings` | Más valorados | Rankings |
| Descripción de Colecciones | efemérides, premios, rankings y hallazgos | efemérides, géneros y hallazgos |
| Pestaña del navegador | Explorar álbumes | Explorar |

La clave `rankings` y la dirección `?familia=rankings` no cambian.

## Risks / Trade-offs

- **Mejor valorados desaparece hoy de la portada** → es el resultado correcto con dos artistas; vuelve solo al llegar a seis. En Inicio sigue sin límite.
- **«De siempre» suena menos vivo que «en los últimos 30 días»** → la interfaz ya dice el período usado, y es preferible a una lista de un solo artista.
- **Solo tres colecciones en la portada** → es el momento de publicar colecciones curadas; no bloquea esta fase.
- **Una pestaña esconde lo que hoy está a la vista** → la portada pierde unas dos pantallas de alto y la barra enlaza a la sección.
- **La ventana de SQL añade trabajo a la popularidad** → se mide en la tarea 1.4; el resultado se guarda 15 minutos, como hoy.

## Migration Plan

Sin migraciones. Se vuelve atrás revirtiendo el commit. Orden sugerido: servicios, consola, interfaz, textos y documentos.

## Open Questions

Ninguna que bloquee. Al revisar el plan conviene confirmar dos decisiones: que Mejor valorados se oculte mientras no haya seis artistas (D2) y que las colecciones curadas de
cualquier familia sigan saliendo (D3).
