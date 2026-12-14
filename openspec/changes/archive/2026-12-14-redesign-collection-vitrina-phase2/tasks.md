## 1. Búsqueda sin tildes ni signos

- [x] 1.1 Condición de `q` compartida por `collection.ts` y `wanted.ts` (D3): palabras de `search_key(q)` contra `search_text` del álbum o del artista principal, con comparación literal escapada cuando la normalización queda vacía
- [x] 1.2 Comprobarla contra Postgres de scratch: "beyonce", "guns n' roses", "dokken tooth", "50%", "!!!" y `counts` coherente con la lista; smoke test con `runSmoke`, añadido a `ci-list.ts` y a `docs/06-operations/smoke-tests.md`
- [x] 1.3 Tests del servicio y descripción de `q` en `docs/04-api/contracts.md`

## 2. Página única

- [x] 2.1 `me/collection/page.tsx`: las dos listas en paralelo, con la búsqueda y el orden de la URL; "Compartir" y "Añadir copia" siempre visibles
- [x] 2.2 `CollectionShelf` como orquestador (D1) y `WantedShelf` como sección sin barra ni URL propias; retirar `CollectionTabs` y su contexto de cifras
- [x] 2.3 Estado de deshacer único (D6)
- [x] 2.4 "Lo conseguí" y su deshacer actualizan la vitrina, los formatos y "Busco N" sin recargar
- [x] 2.5 `?tab=wanted` baja a la sección y se quita de la URL (D10)
- [x] 2.6 Estados vacíos (D9) y sección oculta en modo selección (D8)

## 3. Barra y respuesta

- [x] 3.1 `CollectionFormatSegments`: fila superior con el elegido en ámbar y acceso "Busco N" separado (D7), solo en la página propia
- [x] 3.2 `CollectionToolbar`: "Filtros" en todos los anchos (D11); vista y "Seleccionar" en la misma fila
- [x] 3.3 Función pura que decide la respuesta según textos, filtros, `counts`, primera página de lo buscado y estado de las consultas (D2); tests de cada caso, incluidos en curso, error, filtro de edición activo y "más de 20"
- [x] 3.4 Componente de la respuesta, con `aria-live` y enlaces a quitar filtros o buscar en el catálogo

## 4. Lo que se busca

- [x] 4.1 Variante de silueta en `CollectionObject`, con "cualquier formato"; tests
- [x] 4.2 Cuadrícula de siluetas en la Vitrina: título, artista y año, formato o "Ya tienes: …", "Lo conseguí" y menú `⋯`; filas actuales en las otras dos vistas
- [x] 4.3 Ficha de lo buscado (D5), con elección de formato cuando falta; compartir el marco con `CollectionCopySheet`
- [x] 4.4 Tests: abrir la ficha, conseguir con y sin formato, deshacer, error al quitar, foco de vuelta

## 5. Textos y documentación

- [x] 5.1 `messages/{es,en}/collection.json` (retirar los textos de pestañas), `pnpm run i18n:client-messages`
- [x] 5.2 `docs/05-features/physical-collection.md` (página única, respuesta, siluetas) y la excepción de objetos en `DESIGN.md` si la silueta agrega algo
- [x] 5.3 Revisar Ayuda y Privacidad: no dicen dónde está la búsqueda ni cambian datos personales; sin cambios

## 6. Verificación

- [x] 6.1 `pnpm run verify -- --full` y el smoke test de 1.2 en la BD de scratch
- [x] 6.2 Recorrido con un usuario de prueba: 1440, 1024 y 375 px; buscar con cada respuesta; conseguir, deshacer, editar y quitar; `?tab=wanted`; las tres vistas; selección; teclado, foco y movimiento reducido (esto último, solo por las clases `motion-safe`); inglés; colección ajena sin rastro de la búsqueda
- [x] 6.3 Con unas 100 copias y 30 búsquedas simuladas: desplazamiento, "Cargar más" y consultas por petición. Borrar los datos creados
