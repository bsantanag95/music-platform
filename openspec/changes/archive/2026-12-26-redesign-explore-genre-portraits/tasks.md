## 1. Datos

- [x] 1.1 `portrait-picks.ts`: lista de D1 con los MBID comprobados en MusicBrainz y el punto de encuadre de cada foto
- [x] 1.2 `family-portraits.ts`: elegidos con foto, respaldo automático, sin repetir artista entre sonidos, caché de 1 hora (D1, D2, D3, D5)
- [x] 1.3 `scene-highlights.ts`: los artistas de la escena siguen el orden de sus fotos (D4)
- [x] 1.4 `getExplorePage` devuelve los retratos; retirar `family-covers.ts` y su prueba en el smoke de colecciones
- [x] 1.5 Tests: elegido sin foto, foto bloqueada, sin licencia, sin candidatos, artista en dos sonidos, error que no se guarda

## 2. Carga de artistas

- [x] 2.1 `scripts/load-genre-portraits.ts` con `--dry-run` e informe final (D8)
- [x] 2.2 Correrlo en la base de prueba y anotar qué candidatos quedan sin foto y qué escenas pasan a verse. Resultado: 65 de 66 con foto (falta B.B. King, sin foto libre en Commons); las escenas visibles no cambian

## 3. Interfaz

- [x] 3.1 `GenreFamilies`: filas de retratos por sonido y reparto con cualquier número de familias (D6)
- [x] 3.2 `GenreFamilies`: escenas con hasta tres fotos, e índice para las demás
- [x] 3.3 Créditos plegados al final de la sección (D7)
- [x] 3.4 Textos en español e inglés; retirar los del índice de sonidos
- [x] 3.5 Tests de componente y de la página: tarjeta plana, escena sin fotos, nombre accesible, créditos de todas las fotos

## 4. Documentación

- [x] 4.1 `docs/05-features/explore.md`, `docs/03-data/data-licensing.md` y `docs/06-operations/catalog-scripts.md`
- [x] 4.2 Fuentes de datos (`messages/{es,en}/info.json`): dónde aparece el crédito de las fotos, y su fecha en `INFO_PAGES`

## 5. Cierre

- [x] 5.1 Navegador: `/explore` a 1440, 820 y 390 px, en español e inglés, revisando el encuadre de cada foto
- [x] 5.2 `pnpm run verify` con el smoke `explore-collections` en la base de prueba, `build`, `src/test` y `src/i18n`
- [ ] 5.3 Aplazado por la persona responsable: correr el script en la base real y comprobar la sección. Hasta entonces, el respaldo automático
