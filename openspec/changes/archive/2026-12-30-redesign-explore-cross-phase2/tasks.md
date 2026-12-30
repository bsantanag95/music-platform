## 1. Un disco por artista

- [x] 1.1 `popularity.ts`: límite de un disco por artista en los álbumes de «ahora», aplicado antes del mínimo y del tope (D2); el orden «Populares» y «Lo más popular del mes» no cambian
- [x] 1.2 `listTopRated`: opción de un disco por artista, que solo pide Explorar; Inicio y onboarding siguen igual
- [x] 1.3 Tests: artista con nueve discos arriba, «Various Artists» y discos sin crédito sin agrupar, mínimo contado después, salto de 30 a 90 días y a «de siempre», Inicio sin cambios
- [x] 1.4 Medir las dos consultas con `EXPLAIN ANALYZE` en la base de prueba y anotarlo en `design.md`. Si alguna supera 300 ms, revisarla antes de seguir

## 2. Colecciones sin repetir

- [x] 2.1 Registro de plantillas: declarar cuáles tienen sección propia en la portada (D3), con un test que obligue a declararlo en las nuevas
- [x] 2.2 `listCollections` de la portada: excluirlas antes del tope; la página de colecciones, el archivo e Inicio las conservan
- [x] 2.3 Un solo tope de seis para la portada, el mosaico y la consola (D4)
- [x] 2.4 Consola: estado `own_section` en `featured.ts`, el esquema de `editorial.ts` y `FeaturedPanel`, con sus textos; `pnpm run api:contracts`
- [x] 2.5 Tests: plantilla excluida, curada de la familia Premios incluida, tope después de excluir y los estados de la consola

## 3. Sección de la comunidad

- [x] 3.1 `PopularNow` con cuatro pestañas y ancla `comunidad`; Mejor valorados con la rejilla de `PopularTop`, la nota y el selector de formato en su panel (D1)
- [x] 3.2 Menú «…» en las tarjetas de `PopularTop`, fuera del enlace, con sesión y sin ella
- [x] 3.3 `PopularTabs` abre la pestaña que pide el ancla, al cargar y al cambiar; anclas `popular` y `mejor-valorados` (D8)
- [x] 3.4 Tests: cuatro pestañas, sin Mejor valorados, solo Artistas, sin ninguna, teclado, `#mejor-valorados`, cambio de formato y menú

## 4. Lanzamientos y Premios

- [x] 4.1 `ReleaseTimetable`: filas visibles y despliegue configurables, y estado opcional; Explorar con cuatro filas, Inicio igual (D6)
- [x] 4.2 Una sección Premios con las dos partes (D7) y el ancla `salon-de-la-fama`; retirar `CeremonyRow` y lo que quede sin uso
- [x] 4.3 Tests: cuatro filas sin «Ver N más» ni «Publicado», Inicio sin cambios, y Premios con las dos partes y con una sola

## 5. Portada y textos

- [x] 5.1 `page.tsx`: seis secciones y barra de seis entradas
- [x] 5.2 Textos de D9 en español e inglés, retirar los que queden sin uso y correr `pnpm run i18n:client-messages`
- [x] 5.3 Fuentes de datos: cambiar el ejemplo «Popular ahora» en los dos idiomas y la fecha en `INFO_PAGES`

## 6. Documentación

- [x] 6.1 ADR nuevo: cada regla una vez en la portada y un disco por artista en sus rankings; matiza los ADR 0038 y 0041
- [x] 6.2 `docs/05-features/explore.md`, `docs/01-domain/business-rules.md` (Popularidad) y `docs/04-api/contracts.md` (enumera los estados de las destacadas)
- [x] 6.3 `docs/06-operations/smoke-tests.md` y el smoke `explore-collections`: un disco por artista y plantillas fuera de la portada
- [x] 6.4 Revisar si F17 u otro flujo de `feature-map.md` cambia

## 7. Cierre

- [x] 7.1 Navegador a 1440, 1024, 820 y 390 px, en español e inglés, con y sin JavaScript: las cuatro pestañas, los enlaces antiguos y el alto total frente a la portada actual
- [x] 7.2 `pnpm run verify -- --smoke explore-collections,music-awards` en la base de prueba, `build`, `src/test`, `src/i18n` y los E2E
