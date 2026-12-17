## 1. Datos

- [x] 1.1 `face` (imagen, crédito, iniciales, color) por participante en `buildBracketDetail` con `resolveSides`, en lote; revisar ciclo de imports y aviso de N+1
- [x] 1.2 `BracketItemSchema`, fixtures y tests de contrato; `pnpm run api:contracts` si cambia el manifiesto; `docs/04-api/contracts.md`

## 2. El cuadro

- [x] 2.1 Funciones puras con tests: momento del cuadro, ronda inicial, camino del campeón, cruce anterior y mitades del espejo
- [x] 2.2 `BracketBoard`: espejo (4 a 16, desde 1340 px) y por rondas, con caras, conectores, camino del campeón y acciones `pick` y `swap`
- [x] 2.3 Tablas de grupos extraídas de `BracketRoundsView`, sin cambiar `/tournaments/[id]` ni `/live/[id]`

## 3. Página del dueño

- [x] 3.1 Componente con el estado del cuadro y los tres momentos; ancho de página para el cuadro sin afectar al Top N ni a la tier list
- [x] 3.2 Cambiar la siembra por intercambio, con guardar y cancelar, también en grupos
- [x] 3.3 Cierre: campeón, rivales vencidos, «Compartir», quién lo ve con «Guardar», «Ver página» y tier list
- [x] 3.4 Aviso de audiencia en un cuadro sin terminar que ya es visible; «Volver a empezar» y eliminar

## 4. Jugar

- [x] 4.1 Pantalla completa en `?view=play`: historial, recarga, salida, resto inerte, foco y scroll
- [x] 4.2 Duelo con caras, avance, animación y guardado en paralelo, error al guardar, precarga y movimiento reducido
- [x] 4.3 «Cruce anterior», «No conozco a ninguno», «Resolver por mis notas», teclado y anuncios
- [x] 4.4 Entre rondas y fin de los grupos; paso al cierre tras guardar la final
- [x] 4.5 Vista «Cuadro»: elegir en cualquier orden, cambiar con aviso y resolver la ronda o el grupo
- [x] 4.6 Créditos de las fotos y atribución de carátulas dentro del juego

## 5. Página pública y textos

- [x] 5.1 Página pública con `BracketBoard`, título según el momento, campeón y créditos
- [x] 5.2 Quitar `BracketEditor`, la quiniela y los textos sin uso; es/en y `pnpm run i18n:client-messages`

## 6. Pruebas y documentación

- [x] 6.1 Tests de componente: tres momentos, siembra, jugar hasta el campeón, cruce anterior, fallo al guardar, historial, grupos, audiencia y créditos
- [x] 6.2 Smoke test de cuadros con `face` (con foto, sin crédito y retirada), contra la BD de scratch
- [x] 6.3 E2E F7, F8 y F10 con el flujo nuevo, y `feature-map.md`
- [x] 6.4 `tournaments.md`, `data-licensing.md` y revisar la Ayuda (`info.json` es/en y su fecha si cambia)
- [x] 6.5 `openspec validate --strict`, `pnpm run verify` y build
- [x] 6.6 Recorrido en el navegador a 1440, 1280, 820 y 390 px: 4, 8, 16, 32 y 64, grupos, artistas, discos y canciones
