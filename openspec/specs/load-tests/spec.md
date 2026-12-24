# load-tests Specification

## Purpose
Pruebas de carga reproducibles con k6 (ADR 0095): humo, carga, estrés, pico y resistencia sobre un mismo recorrido mixto, contra un
build de producción sin salida a internet y una base dedicada `…loadtest…` con un catálogo sintético determinista. Primero se mide una
línea base que solo falla por errores; los umbrales de tiempo se fijan después con esos números. Se lanzan a mano o por
`workflow_dispatch`, nunca en cada push ni en cada PR.

## Requirements
### Requirement: Entorno aislado de la prueba de carga

La prueba de carga SHALL correr contra un build de producción (`next start`) sobre una base de datos dedicada cuyo nombre contiene
`loadtest`, distinta de la BD real y de `music_platform_scratch`. El orquestador SHALL abortar antes de crear o sembrar nada si
`DATABASE_URL` de la prueba no es esa base. El servidor SHALL correr sin salida a internet: los user agents de MusicBrainz, Wikimedia y
ListenBrainz vacíos, como en los E2E, de modo que esos clientes fallen cerrado.

#### Scenario: BD equivocada

- **WHEN** se lanza un escenario con una `DATABASE_URL` cuyo nombre no contiene `loadtest`
- **THEN** el orquestador aborta con un mensaje que nombra la base, sin crearla, migrarla, sembrarla ni levantar el servidor

#### Scenario: Sin salida a internet

- **WHEN** corre cualquier escenario
- **THEN** ninguna petición sale a MusicBrainz, Wikimedia ni ListenBrainz y lo que depende de ellas responde con su comportamiento
  degradado habitual

### Requirement: Catálogo sintético grande y repetible

Un script SHALL crear la base dedicada si no existe, aplicar las migraciones y sembrar un catálogo sintético de tamaño configurable
(artistas, discos con su lista de canciones, personas, valoraciones, listas y torneos), con identificadores propios reconocibles. La
siembra SHALL ser determinista para un mismo tamaño y semilla, y SHALL poder rehacerse desde cero.

#### Scenario: Siembra desde cero

- **WHEN** se corre la siembra con el tamaño por defecto sobre una base dedicada vacía
- **THEN** la base queda con el catálogo, las personas y su actividad, y el resumen dice cuántas filas creó de cada tipo

#### Scenario: Repetir la siembra

- **WHEN** se vuelve a sembrar con el mismo tamaño y semilla tras vaciarla
- **THEN** los mismos nombres e identificadores vuelven a existir, así dos corridas comparan lo mismo

### Requirement: Escenarios de humo, carga, estrés, pico y resistencia

Los escenarios SHALL compartir un recorrido mixto de visitantes sin sesión (Inicio, Explorar, búsqueda y sugerencias, páginas de artista,
disco, canción y torneo, imagen para compartir) y de personas con sesión (iniciar sesión, valorar, añadir a una lista, actividad), y
SHALL diferir solo en el perfil de usuarios virtuales: humo (pocos, breve), carga (sostenida), estrés (escalones crecientes), pico (subida
brusca y bajada) y resistencia (sostenida durante un tiempo largo).

#### Scenario: Humo antes de cualquier otra cosa

- **WHEN** se lanza el escenario de humo
- **THEN** cada paso del recorrido se ejecuta al menos una vez y cada respuesta pasa su check de contenido

#### Scenario: Escenario desconocido

- **WHEN** se pide un escenario que no existe
- **THEN** el orquestador lista los disponibles y sale con error sin levantar nada

### Requirement: Límites de entrada ejercitados

Durante la prueba el servidor SHALL confiar en un único proxy y cada usuario virtual SHALL mandar un `X-Forwarded-For` propio y estable,
de modo que los límites de entrada compartidos se apliquen por IP como en producción. Una respuesta 429 de un límite SHALL contarse aparte
y no como error del servidor.

#### Scenario: Muchas IP, ningún límite compartido

- **WHEN** corre el escenario de carga
- **THEN** cada usuario virtual usa su propia IP y las 429 aparecen solo donde un mismo usuario virtual supera un límite

### Requirement: Línea base antes de umbrales

Mientras el dueño no fije umbrales de tiempo, los escenarios SHALL fallar solo por respuestas 5xx, por errores de red y por checks de
contenido, y SHALL registrar los percentiles (p50, p90, p95, p99) por grupo de rutas sin fallar por ellos.

#### Scenario: Corrida lenta pero correcta

- **WHEN** una corrida termina sin 5xx y con todos los checks bien, aunque sus tiempos sean altos
- **THEN** sale con código 0 y el resumen muestra los percentiles por grupo

#### Scenario: Errores del servidor

- **WHEN** alguna respuesta es 5xx o falla un check
- **THEN** la corrida sale con error y el resumen dice qué grupo de rutas falló y cuántas veces

### Requirement: Resultados y métricas guardados

Cada corrida SHALL guardar en `load/.results/<escenario>-<fecha>/` el resumen de k6 en JSON y una serie de lecturas de `/api/metrics`
tomadas durante la prueba (pool de Postgres, cola de APIs externas, trabajo en segundo plano descartado, latencia por ruta), fuera del
control de versiones.

#### Scenario: Revisar una corrida

- **WHEN** termina una corrida
- **THEN** su carpeta contiene el resumen y las lecturas de métricas con la hora de cada una, y la ruta se imprime al final

### Requirement: Ejecución manual, nunca por PR

Los escenarios SHALL lanzarse a mano (`pnpm run load -- <escenario>`) o desde un workflow de GitHub Actions con `workflow_dispatch`, y
SHALL NOT formar parte de `pnpm test`, del hook `Stop`, de `pnpm run verify` ni de los jobs de CI de cada push o PR.

#### Scenario: Un push no lanza la carga

- **WHEN** se hace push a `main` o se abre un PR
- **THEN** el workflow de carga no corre; solo corre cuando alguien lo lanza a mano eligiendo el escenario

