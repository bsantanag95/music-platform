## 1. Base y reglas

- [x] 1.1 Migración `0133` (formato, `live_side`, tamaño, cruce sin ganador), espejo en `schema.ts` y `sql-model.md`; aplicada en la base de scratch
- [x] 1.2 `src/lib/live/`: rondas por formato, validación de la forma, resultado del duelo; tests

## 2. Servidor

- [x] 2.1 Alta en `createLive` y `POST /api/live` con `versus`; contrato y tests de la ruta
- [x] 2.2 Cierre del duelo con cruces empatados
- [x] 2.3 `getLivePage`, contexto del duelo y listados (Torneos, Mis juegos, portada, Inicio) con los dos lados
- [x] 2.4 Imagen para compartir

## 3. Pantallas

- [x] 3.1 Alta: «Cómo se juega», duración, inicio, motivo si no se puede; entradas desde `/live/new`
- [x] 3.2 Página «Dos listas» con votos, avance, cierre y resultado
- [x] 3.3 Listas, tarjetas, portada, Inicio y página del cruce

## 4. Textos y documentación

- [x] 4.1 Textos en es y en; Ayuda y su fecha
- [x] 4.2 ADR 0101, reglas de negocio, torneos, contratos, mapa de funciones, compartir y smoke tests

## 5. Verificación

- [x] 5.1 Tests unitarios y smoke test del duelo en vivo
- [x] 5.2 E2E: crear un duelo en vivo y votarlo
- [x] 5.3 `verify` y recorrido en el navegador en escritorio y teléfono
