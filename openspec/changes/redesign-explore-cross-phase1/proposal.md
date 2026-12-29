## Why

La auditoría de `/explore` del 2026-12-29 (`mockups/explore-reorder-2026-12/`) encontró que la portada cumple a medias su pregunta, «¿qué obras
debería conocer?»: Géneros empieza a 2.394 px en escritorio, detrás de rankings que hoy enseñan los mismos diez discos, y para ver un solo disco
de un género hay que salir de la página. De las tres propuestas se eligió **B · Cruce**: elegir un género y una década y ver los discos ahí mismo.
Esta es la Fase 1 de tres: el cruce.

## What Changes

- **Cruce de género y década:** la portada abre con un selector de sonidos y otro de décadas, y hasta cinco discos del cruce elegido que cambian
  sin salir de la página. El título dice qué se está viendo («Explora Rock de los años 70»).
- **«Sorpréndeme»:** salta a otro cruce al azar, igual para todo el mundo: no hay personalización.
- **Dirección compartible:** `?cruce=rock-1970` abre la portada en ese cruce. Los selectores son enlaces y funcionan sin JavaScript.
- **Listado de familia y década:** `/explore?familia=rock&decada=1970` combina los dos cortes. Hoy ignora la familia. **BREAKING** para esa
  dirección: deja de mostrar la década completa.
- **Orden:** Cruce, Escenas, Colecciones, Popular, Mejor valorados, Lanzamientos, Premios y Salones.
- **Se retiran de la portada** el muro de retratos «Por sonido», la sección «Explorar por década» y la frase de entrada. Sus destinos siguen
  accesibles desde el cruce.

### Non-Goals

- Unir Popular con Mejor valorados, limitar discos por artista en ellos, evitar colecciones repetidas, acortar Lanzamientos y unir Premios con
  Salones: **Fase 2**.
- La página «Todos los géneros, de la A a la Z» y la cabecera de la vista de familia: **Fase 3**. La Fase 1 no enlaza a páginas que no existen.
- Cruzar escenas con décadas: casi ninguna tiene discos suficientes.
- Corregir los géneros de los datos.
- Mostrar cifras de álbumes: se mantiene la decisión de no hacerlo.

## Capabilities

### New Capabilities

- `explore-cross`: el cruce de género y década de la portada de Explorar, con su selección de discos, su dirección, el salto al azar y su API.

### Modified Capabilities

- `album-discovery`: orden y secciones de la portada, navegación rápida, retiro de la sección de décadas y del muro de sonidos, y listado que
  combina familia y década.

## Impact

- **Código:** `explore/page.tsx`; `src/services/discovery/` (servicio nuevo del cruce, `discovery.ts`); `src/components/discovery/` (cruce nuevo,
  `GenreFamilies` reducido a escenas, `DecadeTimeline` retirado); ruta nueva `GET /api/explore/cross` con su esquema y el manifiesto de contratos.
- **Textos:** `messages/{es,en}/catalog.json` y `client-messages.json`.
- **Documentos:** `docs/05-features/explore.md`, `docs/04-api/contracts.md`, `docs/05-features/feature-map.md` si algún flujo cambia, y un ADR nuevo.
- **Sin** migraciones, dependencias, cookies ni datos personales. Páginas informativas: solo se revisa que la Ayuda y Fuentes de datos sigan
  siendo ciertas (los créditos de las fotos cambian de sitio dentro de Explorar).
