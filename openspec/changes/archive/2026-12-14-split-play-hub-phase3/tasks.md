## 1. Servicios

- [x] 1.1 Tier lists de Inicio: 3 de quienes sigue o, si no hay, las recientes de la comunidad sin las propias
- [x] 1.2 Discografía casi valorada: candidatos, totales por lote, sin tier list propia, última nota de 30 días o menos
- [x] 1.3 `getHomePlay` suma el torneo en vivo en curso
- [x] 1.4 Tests: respaldo a la comunidad, exclusiones, umbral (4 discos, 79 %, 80 %), caducidad, orden y número de consultas

## 2. Inicio

- [x] 2.1 Sección de tier lists con título según el origen, enlace a la pestaña de Listas y estados sin contenido
- [x] 2.2 Aviso con su botón de armado, también sin estante
- [x] 2.3 Tarjeta en vivo en «Para jugar»

## 3. Cuadros

- [x] 3.1 «Ordénalos en una tier list» en el cierre del cuadro de discos o canciones, con error y estado de espera

## 4. Textos y documentación

- [x] 4.1 Mensajes es/en; `pnpm run i18n:client-messages` y `pnpm run api:contracts`
- [x] 4.2 Ayuda (es/en) y su fecha
- [x] 4.3 `home.md`, `sharing.md`, `tournaments.md`, `feature-map.md`

## 5. Verificación

- [x] 5.1 Tests de componentes y de Inicio
- [x] 5.2 Smoke contra scratch: visibilidad, respaldo, umbral y cuadro a tier list; `smoke-tests.md` y `ci-list.ts`
- [x] 5.3 E2E: estante en Inicio y tier list desde un cuadro completo
- [x] 5.4 Medir las lecturas nuevas con una cuenta de 2 000 notas; sin avisos de N+1
- [x] 5.5 Recorrido en el navegador a 1280, 1024 y 390 px, es/en, comparado con la maqueta
- [x] 5.6 `pnpm run verify -- --full`
