## 1. Servicio del cruce

- [x] 1.1 `src/services/discovery/cross.ts`: matriz de cruces con las reglas de D1, caché de seis horas y descarte de carátulas retiradas al servir (D2)
- [x] 1.2 Cruces que se ofrecen, cruces llenos, cruce del día y cruce al azar (D3, D5, D6), con constantes en `constants.ts`
- [x] 1.3 Medir la consulta con `EXPLAIN ANALYZE` en la base de prueba y anotar el tiempo en `design.md`. Si supera 1 s, revisarla antes de seguir
- [x] 1.4 `parseCrossParam` / `crossHref`: lectura y escritura de `?cruce=`, puras (D4)
- [x] 1.5 Tests: tercer género dentro y cuarto fuera, máximo dos por artista, futuros y retirados fuera, menos de tres discos, error que no se guarda, `hip-hop-1990`; test de propiedades de ida y vuelta de `?cruce=`

## 2. Listado de familia y década

- [x] 2.1 `page.tsx` y `discovery.ts`: `?familia=&decada=` combinados, con año, tipo y orden (D8)
- [x] 2.2 Título, miga de pan, opción «Todo <familia>» en el selector Género y prioridad de `genero`
- [x] 2.3 Tests de la página: familia con década, con año, con género y familia desconocida

## 3. API

- [x] 3.1 `GET /api/explore/cross` con `withErrorHandling`, esquema zod y validación de parámetros (D7)
- [x] 3.2 Tests de la ruta y `pnpm run api:contracts`

## 4. Interfaz

- [x] 4.1 Componente del cruce: selectores como enlaces, título, discos y «Ver todos», en servidor y sin JavaScript (D4, D10)
- [x] 4.2 Parte cliente: cambio sin recargar, `replaceState`, carga, error con reintento y cruces ya pedidos
- [x] 4.3 «Sorpréndeme» (D6)
- [x] 4.4 Créditos de las fotos del cruce y «Antes de 1950» (D9)
- [x] 4.5 `GenreFamilies` reducido a escenas y otras formas, en su sección `escenas`; retirar `DecadeTimeline`, sus textos y lo que quede sin uso
- [x] 4.6 Portada: orden nuevo, barra de secciones después del cruce, anclas antiguas y sin frase de entrada
- [x] 4.7 Textos en español e inglés, con «Explora Rock de los años 70», «Explora Rock de todas las épocas» y sus equivalentes; `pnpm run i18n:client-messages`
- [x] 4.8 Tests de componente: década apagada, cambio a «Todas», conservar la década, fallo de red, nombres accesibles y teclado

## 5. Documentación

- [x] 5.1 ADR nuevo: matriz en memoria, primera API de Explorar y familia con década
- [x] 5.2 `docs/05-features/explore.md` y `docs/04-api/contracts.md`
- [x] 5.3 Revisar Ayuda, Fuentes de datos y `docs/03-data/data-licensing.md`: dónde aparecen los créditos de las fotos. Actualizar textos y fecha solo si cambian
- [x] 5.4 E2E del cruce y su entrada en `feature-map.md`: elegir, abrir un disco y volver

## 6. Cierre

- [x] 6.1 Navegador a 1440, 1024, 820 y 390 px, en español e inglés, con y sin JavaScript, revisando el encuadre de cada foto
- [x] 6.2 Investigar el error de hidratación visto en el mosaico de Colecciones en `next dev` y corregirlo si se reproduce. No se reprodujo: cinco cargas de `/es/explore` y una por cada ancho en `next dev`, sin errores en la consola
- [x] 6.3 `pnpm run verify` con los smokes `explore-collections` y `genres`, uno después del otro, en la base de prueba; `build`, `src/test` y `src/i18n`
