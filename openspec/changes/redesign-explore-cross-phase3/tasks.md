## 1. Lectura de los géneros

- [ ] 1.1 `src/services/genres/`: géneros con música sobre la taxonomía en memoria de `tree.ts`, con sus familias, diez minutos en caché y el error propagado (D1, D5)
- [ ] 1.2 Funciones puras: inicial, orden por idioma, grupos, nombres repetidos, búsqueda en los dos idiomas y filtro por familia (D3, D4); `capitalize` pasa a `names.ts`
- [ ] 1.3 Tests: ancestro sin música propia, ciclo, descriptores y ocultos fuera, «ópera», «ʻōteʻa», cifras, «guaracha», orden de resultados y familia desconocida. Que la regla coincida con `getGenreTree` para los mismos géneros
- [ ] 1.4 Medir en la base de prueba, con los géneros de hoy y con los 2200 como si tuvieran música: tiempo en frío y peso del HTML comprimido. Anotarlo en `design.md`; si supera 500 ms o 100 KB, revisar D3 antes de seguir

## 2. Página `/genres`

- [ ] 2.1 `genres/page.tsx` con migas, título, línea de cantidad, formulario y lista por letras sin precarga (D2–D4)
- [ ] 2.2 Índice de letras fijo, con las vacías apagadas y sin desbordar en el teléfono
- [ ] 2.3 Resultados con el nombre del otro idioma y la marca de los que no tienen música; estado sin resultados
- [ ] 2.4 Tests de la página: lista, `?q=`, `?familia=`, los dos, sin resultados, dirección inválida y error

## 3. Cabecera de familia

- [ ] 3.1 `family-portraits.ts`: hasta tres fotos por familia, primero la del cruce, desde la lectura ya guardada (D6); tests con dos, una y ninguna
- [ ] 3.2 Cabecera en `FilteredAlbumList` con fotos, nombres, créditos y enlace al género en los sonidos; la de década no cambia
- [ ] 3.3 Tests: sonido, escena, sin fotos, y familia con década sin la cabecera nueva

## 4. Entradas y textos

- [ ] 4.1 Enlace bajo los discos del cruce, también cuando el cruce falla (D7)
- [ ] 4.2 Enlace en la vista de familia con más géneros que los de la fila; si la lectura falla, se omite
- [ ] 4.3 Textos en español e inglés y `pnpm run i18n:client-messages`

## 5. Documentación y flujos

- [ ] 5.1 `docs/05-features/genres.md`, `explore.md` y `docs/01-domain/business-rules.md`
- [ ] 5.2 Flujo nuevo en `feature-map.md` y su E2E: del cruce a `/genres`, buscar un género y abrirlo; Atrás conserva la búsqueda
- [ ] 5.3 Sumar `/genres`, `/genres?q=…`, `/genres?familia=…` y `/explore?familia=…` a la auditoría de `e2e/a11y.e2e.ts`

## 6. Cierre

- [ ] 6.1 Navegador a 1440, 1024, 820 y 390 px, en español e inglés, con y sin JavaScript: salto a una letra, búsqueda, filtro y alto de la primera fila de discos frente a la vista de década
- [ ] 6.2 `pnpm run verify -- --smoke genres,explore-collections` en la base de prueba, `build`, `src/test`, `src/i18n` y los E2E, con la auditoría de accesibilidad
- [ ] 6.3 Al archivar, copiar el `Purpose` de `genre-index`: `openspec archive` lo deja como «TBD»
