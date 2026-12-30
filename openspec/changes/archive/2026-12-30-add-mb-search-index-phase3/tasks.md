## 1. Carga

- [x] 1.1 Leer el volcado de la red: `LATEST`, reanudar, suma del archivo entero, sin guardarlo (D2)
- [x] 1.2 Dividir `build.sql` en tablas e índices (D4)
- [x] 1.3 Comprobación de aciertos antes de publicar (D3)
- [x] 1.4 Publicar en otra base (`reload.ts`), modo de prueba y precarga (D4, D8)

## 2. Programación

- [x] 2.1 `.github/workflows/mb-index.yml`: horario apagado por defecto, corrida manual de prueba, permisos mínimos (D5)
- [x] 2.2 Test que exija sus disparadores y permisos, como el de las pruebas de carga

## 3. Vigilancia

- [x] 3.1 Métrica de la fecha del volcado, leída con una búsqueda (D7)
- [x] 3.2 Alertas `MbIndexStale` y `MbIndexNotAnswering`

## 4. Comprobación

- [x] 4.1 Tests unitarios y smoke test: descarga cortada, suma mala, aciertos bajos, publicación entre dos bases
- [x] 4.2 Recarga completa con el volcado real ya descargado, servido en local con cortes, que nunca se ha hecho, y publicación en una segunda base local
- [x] 4.3 Medir el pico de disco y el tiempo de cada paso

## 5. Cierre

- [x] 5.1 ADR, `deployment.md` con pasos, permisos y costo, y el resto de documentos
- [x] 5.2 `pnpm run verify`, build y smoke tests contra scratch
- [ ] 5.3 Tras fusionar: corrida de prueba en GitHub y sus cifras en los documentos (D6)
