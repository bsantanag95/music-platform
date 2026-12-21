## 1. Reglas puras y piezas compartidas

- [x] 1.1 `liveSchedule` en `src/lib/live/rules.ts`, siguiente cruce sin votar y aciertos de quien mira, con tests
- [x] 1.2 Extraer `SideImage` de `DuelCard` con tamaño configurable, sin cambiar los duelos
- [x] 1.3 `BracketChampion` con campeón y rivales ya resueltos y nota por rival; adaptar las dos páginas de cuadros
- [x] 1.4 `BracketBoard` con `results` opcional (porcentajes, cruce en votación, voto propio, nota); tests de que sin `results` no cambia

## 2. La ronda

- [x] 2.1 `LiveMatchCard`: lados con imagen, estados sin votar, votado, por abrir y cerrado, señal para quien modera, invitación y error
- [x] 2.2 «Escuchar» en la esquina sin recorte ni voto accidental; menú por encima de los otros cruces
- [x] 2.3 `LiveRound`: grilla, encabezado fijo con avance, «Siguiente sin votar», todos votados con compartir y aviso de cambio de ronda
- [x] 2.4 Voto local frente a un refresco anterior al voto; `DUEL_CLOSED` trae la ronda siguiente

## 3. La página

- [x] 3.1 Encabezado con reloj a la derecha y barra de rondas con sus cierres
- [x] 3.2 «Enlaces para escuchar» en un diálogo junto a «Compartir», solo para quien creó el torneo; cuadro y liga siguen con el plegable
- [x] 3.3 Cuadro con `BracketBoard`, desempate en `HelpTip` y `BoardCredits`
- [x] 3.4 Terminado: campeón, rivales con resultado, compartir y aciertos
- [x] 3.5 Textos es/en, quitar los que queden sin uso y `pnpm run i18n:client-messages`

## 4. Pruebas y documentación

- [x] 4.1 Tests de componente: votar, cambiar, error, sin sesión, por abrir, avance, siguiente sin votar, cambio de ronda, refresco viejo y diálogo de enlaces
- [x] 4.2 E2E F12 con la página nueva y `feature-map.md`; revisar F7, F8 y F10 por los componentes compartidos
- [x] 4.3 `tournaments.md`, `data-licensing.md`; revisar la Ayuda es/en y su fecha si cambia
- [x] 4.4 `openspec validate --strict`, `pnpm run verify`, `npx vitest run src/test src/i18n`, smoke `live` en scratch y build
- [x] 4.5 Recorrido en el navegador a 1440, 1024, 820 y 390 px: 4, 8, 16 y 64 (32 usa la misma disposición que 64, sin recorrer); artistas, discos y canciones; por empezar, en juego, votado, cambio de ronda,
  empate y terminado; con y sin sesión, y como creador. Medir el alto y el peso con 64 en el teléfono y decidir si basta con D5
