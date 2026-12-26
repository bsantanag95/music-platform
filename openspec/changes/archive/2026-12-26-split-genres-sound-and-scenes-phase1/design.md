## Context

Las familias viven en cuatro sitios que deben coincidir: `GENRE_FAMILIES` (`src/services/genres/families.ts`), la tabla `genre_family`
(migración 0056), los nombres en `messages/*/catalog.json` y los títulos de colecciones (`collections/titles.ts`). La pertenencia se calcula
fuera de línea con `data/genres/curation.ts`, se versiona en `taxonomy.json` y se carga en `genre_family_member` (N:M).

Hoy hay 2.200 géneros de estilo y 20 familias. La lista aprobada está en `mockups/genres-2026-12/escenas.md` (para leer) y en
`scenes.json`, junto a este documento, con los nombres de MusicBrainz (para copiar a la curaduría y a los tests): 976 géneros con escena, 3 de
ellos en dos escenas, y 30 en Reggae, ska y dub.

### Plan de tres fases

| Fase | Qué entrega | Se puede publicar sola |
|---|---|---|
| **1 (este cambio)** | Ejes, familias nuevas, curaduría, carga y consumidores revisados | Sí: el índice actual ya muestra K-pop y J-pop, y Del mundo desaparece |
| **2** | `/explore` con «Por sonido», «Por escena» y «Otras formas»; vista de familia con «Escenas donde suena»; selector de otras familias agrupado por eje | Sí |
| **3** | Página de género con «Suena a» y «Escena», migas por eje; `/caminos`, Torneos, coronados y huella de gusto con sonido y escena separados | Sí |

Las fases 2 y 3 llevan su propio cambio de OpenSpec, que se escribe al cerrar la anterior.

## Goals / Non-Goals

**Goals:**
- Una sola fuente para el eje de cada familia, en código y en base.
- Que recalcular familias sea barato y revisable en el diff.
- Que ningún consumidor quede roto entre fases.

**Non-Goals:**
- Rediseñar pantallas.
- Deducir la escena del país del artista: un artista coreano de jazz no es K-pop.

## Decisions

### D1. El eje es una columna de `genre_family`, no una tabla nueva

`genre_family.axis` ∈ `sound` | `scene` | `other`, y `genre_family_member` no cambia. La relación ya es N:M y ocho servicios leen esa tabla: con
una tabla `genre_scene` aparte habría que duplicar cada consulta. `tier` se retira porque el eje dice lo mismo con más precisión y dos
columnas podrían contradecirse. Las posiciones quedan: sonidos 1–15, escenas 16–28, otras 29–30. Ese orden hace que la «primera
familia» de un género (migas, calendario) siga siendo su sonido.

### D2. Claves

Se conservan todas las claves vivas (`latin`, `brazilian`, `caribbean`, `religious`, `spoken` y las 14 de sonido). Nuevas: `reggae`,
`korean`, `japanese`, `chinese`, `african`, `middle-eastern`, `south-asian`, `southeast-asian`, `iberian`, `european`, `pacific`. La clave
nombra la cultura y no el género estrella (`korean`, no `k-pop`), porque la escena incluye trot y pansori. El nombre visible sí empieza por
lo que la gente busca.

### D3. Sin cajón: un género puede no tener familia

`DEFAULT_FAMILY` desaparece y la última regla devuelve una lista vacía. Los consumidores ya toleran géneros sin familia (las migas omiten el
tramo y los chips de década los ponen al final). La alternativa, una familia «Otros», repetiría el problema de Del mundo con otro nombre. El
build lista los géneros sin familia para que ninguno quede así sin que alguien lo vea.

### D4. Las escenas se calculan aparte del sonido

La curaduría gana `scenes: Record<clave, { include: string[]; except?: string[] }>`. Un género tiene la escena si él o un ancestro está en
`include` y ni él ni un ancestro más cercano está en `except`. Se suma **después** de resolver el sonido, también cuando el sonido viene de
`overrides`.

Hoy `cultural` solo se aplica dentro de la regla del árbol, y por eso una asignación explícita pierde la escena. `latin` y `brazilian` pasan de
`roots` y `cultural` a `scenes`, y `cultural` se retira. Heredar por subgénero evita curar uno por uno los que MusicBrainz agregue bajo «cumbia»
o «samba». Un test compara el resultado con la lista aprobada, así que la herencia no puede agregar géneros en silencio.

Se simuló la herencia sobre la lista aprobada: agrega solo 12 géneros que no corresponden y que van en `except`:

| Escena | `except` |
|---|---|
| `latin` | rhumba, finnish tango, nueva canción española |
| `korean` | oriental ballad |
| `japanese` | hard renaissance |
| `chinese` | korean revolutionary opera |
| `south-asian` | klasik |
| `iberian` | fandango caiçara |
| `european` | chanson québécoise, cape breton fiddling, eastern-style polka, chicago polka |

### D5. Recalcular familias sin el dump

`taxonomy.json` ya guarda las relaciones «subgénero de» y «fusión de». `build-genre-taxonomy.ts --families-only` lee ese archivo, recalcula
`families` y lo reescribe sin tocar nombres, slugs ni relaciones, y sin red. Regenerar desde el dump solo hace falta para traer géneros nuevos.

### D6. Mínimo de 5 artistas para mostrar una escena

Una escena entra en `/explore` si al menos 5 artistas tienen un género suyo entre sus **3 primeros géneros de estilo**. Es el mismo corte que ya
usa la herencia de géneros. Sin él, Sting y Snoop Dogg contaban como reggae. Los sonidos y las otras formas mantienen la regla actual: aparecen
si tienen álbumes. El corte es solo de portada y del selector de otras familias; el listado de cualquier escena abre por su dirección.

Con la base local se verían K-pop (8), J-pop (15), Latina (11) y Europa (6). El conteo se guarda en la misma caché de 6 horas que los álbumes
por familia.

### D7. Los demás consumidores no cambian de reglas en esta fase

Un álbum de K-pop contará en Pop y en K-pop en la huella, y un cuadro de K-pop aparecerá en los dos filtros de Torneos. Ya ocurre hoy con «trap
latino» (Hip hop y Latina). Separar los ejes en esas pantallas es de la Fase 3; aquí se comprueba que ninguna se rompa ni pierda sentido.

### D8. Sonidos que se agregan a géneros con escena

De los 976 géneros con escena, 616 no tienen sonido. En la música tradicional es correcto. Se agregan los que la gente también busca por cómo
suenan: reguetón, dembow, neoperreo y funk carioca (Hip hop); k-pop (Hip hop, R&B y Electrónica, además de Pop); afrobeats (Pop y R&B);
bossa nova (Jazz); MPB y bolero (Pop). Al heredarse por el árbol, los subgéneros de reguetón, bolero y afrobeats también los reciben. Al
salir de Del mundo y de Latina, tres géneros toman el sonido de su fusión: bhangra y chalga (Pop y Folk) y boogaloo (R&B y Jazz).

Axé, gommance, spouge y zess llevan una asignación vacía: MusicBrainz los deriva del reggae o del ska y la lista aprobada los trata solo como
escena.

### D9. Destino de lo que sale de Del mundo sin escena

| Destino | Géneros |
|---|---|
| `religious` | gospel hymn, sacred harp, ring shout, chöd |
| `spoken` | audio documentary, coon song |
| `pop` | worldbeat, toypop, parlour music |
| `jazz` | cakewalk |
| `hip-hop` | beatboxing |
| `electronic` | slowed & reverb |
| `classical` | change ringing, contenance angloise |
| Sin familia | rhumba, football chant, whistling, west coast swing, shanto, mataali, puxa, pala, hopepunk, demostyle, folkhop |

Los siete últimos quedan sin familia porque no se pudo confirmar qué son. Son los nombres de MusicBrainz, comprobados contra
`taxonomy.json`.

## Risks / Trade-offs

- **[El reparto se hizo a mano y puede tener errores]** → la lista está versionada y con test; corregir un género es una línea de curaduría y
  un `--families-only`. Latina y Brasileña ya las revisó el usuario (2026-12-26).
- **[Entre la migración y la carga, las familias nuevas están vacías]** → la migración no mueve géneros; el paso siguiente es la carga, y una
  familia vacía no se muestra. No hay producción desplegada.
- **[La migración borra las filas de `world`]** → se regeneran desde `taxonomy.json`. No es un dato de usuarios.
- **[Ganar familias afloja el tope de 3 por familia en los chips de década]** → comparar la fila de cada década antes y después (tarea 5.3).
- **[Enlaces guardados a `?familia=caribbean` esperando reggae]** → cambia el contenido, no la dirección. Se acepta: el sitio no es público aún.
- **[Colecciones «Para entrar a Del mundo» archivadas]** → su presentador ya se abstiene ante una familia desconocida.
- **[El mínimo de 5 oculta Brasileña, que hoy sí se ve]** → tiene un solo artista. Vuelve sola al crecer el catálogo.

## Migration Plan

1. `pnpm run db:migrate` aplica `0130`.
2. `scripts/load-genre-taxonomy.ts` recarga la pertenencia (idempotente).
3. Reiniciar la aplicación: las cachés de familias viven en memoria.

**Vuelta atrás:** una migración nueva que restaure `tier` y la fila `world`, el código anterior y su `taxonomy.json`, y otra carga.

## Decisiones tomadas

- Reggae es un sonido; Caribe, una escena.
- Latina suma tribal guarachero, guaracha EDM y villancico (que sigue también en España). Rock urbano pasa a España: el mexicano es otro género.
- Chicano rap y freestyle quedan sin escena.
- No se agrega «Indie y alternativo»: quedan 15 familias de sonido.

## Open Questions

- Los nombres largos de algunas escenas («Canción y folclore de Europa», «Medio Oriente y norte de África») se parten en dos líneas en
  tarjeta. Se pueden acortar en la Fase 2 sin tocar claves.
- Asia central va dentro de Medio Oriente y norte de África, aunque el nombre no lo diga.
