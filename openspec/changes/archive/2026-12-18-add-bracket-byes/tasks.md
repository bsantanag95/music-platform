## 1. Reglas puras

- [x] 1.1 `bracketSlots` y pases directos en `knockoutRounds` (`bye` en `BracketMatch`); `livePicks`, `isValidPick`, preferencias de la comunidad sin pases directos
- [x] 1.2 `view.ts`: momento, progreso, camino del campeón y cruce anterior sin pases directos
- [x] 1.3 Tests unitarios y de propiedades (cada pase directo frente a una de las mejores siembras; nunca dos juntos)

## 2. Servidor y API

- [x] 2.1 `createBracket` sin tamaño pedido (D1, D3); `size` opcional e ignorado en el pedido
- [x] 2.2 `setBracketPicks` acepta cuadros con pases directos
- [x] 2.3 `setBracketParticipants` + `PUT /api/me/cards/[id]/participants` + esquema + cliente + `editsParticipants` en el detalle
- [x] 2.4 Tests de servicio y de ruta; contratos (`api:contracts`)

## 3. Interfaz

- [x] 3.1 Formulario de alta sin «Tamaño», con contador del cuadro, de los que faltan y tope de 64
- [x] 3.2 Pases directos en el cuadro, la vista por rondas y el juego
- [x] 3.3 «Editar participantes» en «Así quedará el cuadro»
- [x] 3.4 Textos es/en, `i18n:client-messages`, tests de componentes

## 4. Docs y verificación

- [x] 4.1 `docs/05-features/tournaments.md`, `docs/04-api/contracts.md`, Ayuda (`messages/{es,en}/info.json` + fecha)
- [x] 4.2 `pnpm run verify` con smoke de cuadros, navegador a 390 y 1280 px
