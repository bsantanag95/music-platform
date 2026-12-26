## 1. Familias y curaduría

- [x] 1.1 `families.ts`: 30 familias con `axis` (`sound` | `scene` | `other`) en el orden de `design.md` D1; retirar `tier`, `FamilyTier`, `world` y `DEFAULT_FAMILY`
- [x] 1.2 `GenreCuration.scenes` (`include` / `except`) y `assignFamilies`: escenas sumadas después del sonido, también con `overrides`; regla final sin familia; retirar `cultural`
- [x] 1.3 `validateCuration`: nombres de `scenes`, claves que sean del eje `scene` y ninguna escena dentro de `roots` u `overrides`; `emptyMainFamilies` pasa a ser `emptyRequiredFamilies` y cubre sonidos y escenas
- [x] 1.4 `curation.ts`: pasar `scenes.json` a `scenes`, con las exclusiones de D4; separar `reggae` de `caribbean`; sonidos agregados (D8); destinos de lo que sale de Del mundo (D9); quitar todas las menciones a `world`
- [x] 1.5 Tests de `families.test.ts`: escena heredada por subgénero, `except`, escena con `overrides`, género sin familia y curaduría inválida

## 2. Generación

- [x] 2.1 `build-genre-taxonomy.ts --families-only`: lee `taxonomy.json`, recalcula las familias y lo reescribe sin dump ni red; compatible con `--dry-run`
- [x] 2.2 El informe del build lista los géneros de estilo sin familia y cuántos hay por familia
- [x] 2.3 Regenerar `taxonomy.json` y revisar el diff: solo cambian las `families`
- [x] 2.4 Copiar `scenes.json` a `src/services/genres/` como referencia de test; `taxonomy-file.test.ts`: las escenas y `reggae` coinciden con ella, los 11 géneros sin familia son exactamente los de D9 y se actualizan los casos de ejemplo

## 3. Base de datos

- [x] 3.1 `drizzle/0130_genre_family_axis.sql`: columna `axis` con `CHECK`, familias nuevas, posiciones 1–30 sin violar la unicidad, borrado de los miembros y la fila de `world`, retiro de `tier`
- [x] 3.2 `src/db/schema.ts` en espejo
- [x] 3.3 Test: las filas de `genre_family` (clave, eje y posición) coinciden con `GENRE_FAMILIES`
- [x] 3.4 Migrar y cargar en la BD de scratch; segunda carga sin cambios; `scripts/smoke-test-genres.ts` actualizado y en verde

## 4. Explorar y nombres

- [x] 4.1 Nombres de las 30 familias en `messages/{es,en}/catalog.json` y en `collections/titles.ts`; retirar `world`; test de que cada familia tiene nombre en los dos idiomas
- [x] 4.2 `listGenreFamilies`: `axis` en vez de `tier`, y artistas por escena entre sus 3 primeros géneros de estilo, en la misma caché; escena omitida con menos de 5 (`MIN_ARTISTS_FOR_SCENE`)
- [x] 4.3 `splitFamilies` / `GenreFamilies`: seis primeras de sonido en grande; en el índice, el resto de sonido, las escenas y las otras formas
- [x] 4.4 Vista `?familia=`: una escena bajo el mínimo abre por su dirección y no entra en el selector
- [x] 4.5 Tests: orden del índice, mínimo de 5, género en quinto lugar que no cuenta, `?familia=world` con estado vacío
- [x] 4.6 `pnpm run i18n:client-messages`

## 5. Consumidores sin cambio de reglas

- [x] 5.1 Huella de gusto: revisar la cresta y las familias declaradas de un perfil con K-pop y otro con reguetón. Resultado: no se rompe; un perfil solo de k-pop muestra cinco barras iguales (Pop, Electrónica, Hip hop, R&B y K-pop) y uno de reguetón, dos. Separar los ejes es de la Fase 3
- [x] 5.2 `/caminos`, Torneos y «Los más coronados»: filtros con las familias nuevas; `?genre=world` ignorado y referencia de compartir `artist.world` sin error 500
- [x] 5.3 Chips de década: comparar cada década antes y después, y anotar aquí los cambios. Resultado en scratch: los mismos géneros en todas las décadas; solo en los 70 «blues rock» pasa de abrir junto a Rock a ir junto a Blues (empate entre sus dos familias, que ya se resolvía sin orden fijo)
- [x] 5.4 Calendario de Inicio y «Para entrar a…»: la familia de un artista de K-pop sigue siendo Pop; una colección archivada de Del mundo abre sin error
- [x] 5.5 Correr los smoke tests `smoke-test-play.ts` y `smoke-test-tournaments.ts` contra la BD de scratch

## 6. Documentación y cierre

- [x] 6.1 ADR `0097`: ejes de familias; amplía la decisión 4 del ADR 0023
- [x] 6.2 `docs/05-features/{genres,explore}.md`, `docs/03-data/sql-model.md` y `docs/01-domain/{domain-model,business-rules}.md` (regla de familias de los torneos)
- [x] 6.3 Revisar si Ayuda o Acerca de nombran familias de géneros; si lo hacen, actualizar los dos idiomas y la fecha. Resultado: ninguna las nombra
- [x] 6.4 Verificación: `pnpm run verify` (review, tipos, lint y los 708 archivos de test relacionados), `pnpm run build` aparte y `npx vitest run src/test src/i18n`
- [x] 6.5 Verificación en el navegador a 1440 y 390 px: `/explore`, `?familia=korean`, `?familia=reggae`, `?familia=african`, `/genre/k-pop` y `/genre/reggae`
- [ ] 6.6 Migrar y cargar en la BD real, con la confirmación del usuario (pendiente al archivar: se hace después de publicar en `main`)
