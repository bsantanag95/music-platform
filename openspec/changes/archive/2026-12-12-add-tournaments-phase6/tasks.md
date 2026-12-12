## 1. Datos

- [x] 1.1 Migración `0117`: `duel.kind = 'live'`, trigger, `live_tournament`, `live_entry`, `live_match`, moderación y `share_event`
- [x] 1.2 `schema.ts`, `sql-model.md`, ADR 0086

## 2. Reglas puras

- [x] 2.1 `src/lib/live/rules.ts`: ventanas, validación, desempate, con tests
- [x] 2.2 `src/lib/share/video/`: guion y dibujo, con tests

## 3. Servicios y API

- [x] 3.1 `src/services/live/`: crear, cerrar rondas, página, estante, contexto del duelo, señal de voto inflado
- [x] 3.2 Duelos: ventana y votos congelados de `live`
- [x] 3.3 `POST /api/live`; moderación `live`; contratos y errores
- [x] 3.4 Compartir: objetivo `live` y `video` en los datos de la hoja

## 4. Interfaz

- [x] 4.1 `/live/<id>` con voto en la página y refresco; `/live/new`
- [x] 4.2 Duelo en vivo: miga, ronda, quién avanza
- [x] 4.3 Jugar: estante «En vivo» y enlace de alta
- [x] 4.4 Video en la hoja de compartir (pública y propia)
- [x] 4.5 Mensajes es/en, `i18n:client-messages`, `api:contracts`

## 5. Cierre

- [x] 5.1 Smoke `smoke-test-live.ts` y su registro
- [x] 5.2 E2E: crear un torneo en vivo y votar un cruce
- [x] 5.3 Docs, Ayuda y Privacidad es/en; checks completos
