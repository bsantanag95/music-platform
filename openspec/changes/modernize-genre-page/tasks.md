## 1. Datos del árbol

- [x] 1.1 `tree.ts`: aristas, discos y artistas por nodo, anidado, dos padres y ciclos, caché acotada (D1, D2)
- [x] 1.2 Relacionados en ambos sentidos: viene de, mezclas e influyó en, con su limpieza (D7)
- [x] 1.3 Artistas y foto por subgénero en una consulta; retratos de la portada con la lista de Explorar (D4, D5)
- [x] 1.4 Tests: solo artistas, orden, disco en dos subgéneros, foto sin licencia o bloqueada, post-punk visible desde punk

## 2. Portada y sección Subgéneros

- [x] 2.1 `GenreHeader`: retratos, frase de Wikipedia, familias y Compartir; versión baja en las otras pestañas (D5, D6)
- [x] 2.2 Sección del Resumen: cuatro con foto, lista, mezclas e «Influyó en» (D3, D7)
- [x] 2.3 «Viene de», «Géneros cercanos» sin subgéneros y créditos plegados (D7, D14)
- [x] 2.4 Retirar `GenreTree` y `GenreStatsLine`, con sus textos

## 3. Pestaña Subgéneros

- [x] 3.1 `page-params.ts`: pestaña `subgenres` con `q`; omitirla sin subgéneros
- [x] 3.2 Vista del árbol, los que no tienen música y los relacionados (D8)
- [x] 3.3 Búsqueda sin acentos en ambos idiomas, resultados planos y estado vacío
- [x] 3.4 Tests de parámetros, de la vista y de accesibilidad de la lista anidada

## 4. Retiro de «Me mueve»

- [x] 4.1 Borrar botón, cifra, ruta, cliente, esquema y código de error; `pnpm run api:contracts`
- [x] 4.2 Comprobar que el editor del perfil sigue agregando y quitando géneros, y que nadie pierde los suyos

## 5. Discos

- [x] 5.1 Disco destacado con la regla nueva, compartida (D10)
- [x] 5.2 «Por dónde empezar» con sus tres niveles y el motivo de cada premio (D9)
- [x] 5.3 Por década con discos de estudio y carátula (D11)
- [x] 5.4 Artista en los discos de la pestaña Álbumes y del Resumen, en lote
- [x] 5.5 Tests: cada nivel y su mínimo, nominación que no cuenta, un disco por artista, Pink Floyd sin valoraciones no da el más nuevo

## 6. Resto del Resumen

- [ ] 6.1 Orden de secciones y artistas del Resumen (D12); retirar Esenciales, Novedades y las barras
- [ ] 6.2 «Tu huella»: invitación a la sección nueva o a Álbumes

## 7. Textos y documentación

Hecho para los grupos 1–4 (2026-12-26); se repite con los grupos 5–6.

- [ ] 7.1 `messages/{es,en}`, retirar los que sobran y `pnpm run i18n:client-messages`
- [ ] 7.2 `docs/05-features/genres.md`, `04-api/contracts.md`, `errors.md`, `data-licensing.md` y `smoke-tests.md`
- [ ] 7.3 Revisar Ayuda y Fuentes de datos: si dicen dónde aparecen las fotos o el texto de Wikipedia, actualizar ambos idiomas y su fecha

## 8. Cierre

Hecho para los grupos 1–4 (2026-12-26), salvo la comparación de tiempos con la versión anterior (8.2); se repite con los grupos 5–6.

- [ ] 8.1 Smoke `genres`: retirar «Me mueve» y cubrir árbol, relacionados y discos, en la base de prueba
- [ ] 8.2 Consultas y tiempo del Resumen y de la pestaña con rock, electrónica y punk, comparados con los de hoy
- [ ] 8.3 Navegador a 1440, 820 y 390 px, en español e inglés, con y sin sesión: rock, punk, k-pop, un género con un solo artista y uno sin música
- [ ] 8.4 Revisar los artistas y discos elegidos en los 15 sonidos, en la base de prueba y en la real (solo lectura)
- [ ] 8.5 `pnpm run verify` con el smoke `genres`, `build`, `src/test` y `src/i18n`
