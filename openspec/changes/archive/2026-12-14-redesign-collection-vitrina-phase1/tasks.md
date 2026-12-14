## 1. Objeto físico

- [x] 1.1 Tokens en `src/app/globals.css`: madera de la repisa, surco y borde del disco, plástico de la caja (y sus nombres en `DESIGN.md`)
- [x] 1.2 Función pura en `collection-shared.ts`: pegatina de una copia (`primer atributo compatible`, resto) y si hay que revisar la edición, a partir de `compatibleAttributes`/`incompatibleAttributes`; tests con vinilo, CD coherente, CD con `colored-vinyl` y copia sin atributos
- [x] 1.3 `CollectionObject.tsx`: vinilo (funda y disco; `colored-vinyl` en petróleo, `picture-disc` con la carátula), CD (lomo y carátula), casete y otro; proporciones D2; tamaños `shelf` y `sheet`; `aria-hidden`; carátula con `CoverThumb` y su silueta de respaldo
- [x] 1.4 `CollectionObject.test.tsx`: forma por formato, disco de color, picture disc, sin carátula, pegatina con "+N"

## 2. Vitrina

- [x] 2.1 `ShelfGrid.tsx`: celdas flex sobre la repisa con relleno al final (D4), también por cada grupo; pie con título enlazado, "artista · año" (solo año si agrupa por artista) y formato o "Revisar edición"
- [x] 2.2 El objeto es un botón que abre la ficha; en modo selección marca la copia, con la casilla y el resaltado actuales
- [x] 2.3 Reubicar el menú `⋯`, el candado de privada y el error de quitado sobre el objeto, con 44 px en puntero grueso y sin tapar la pegatina
- [x] 2.4 Hover y foco del disco, anulados con `prefers-reduced-motion`
- [x] 2.5 `CollectionPlaceholder.tsx`: marcador neutro acorde al nuevo alto, sin salto al cargar

## 3. Ficha de la copia

- [x] 3.1 `CollectionCopySheet.tsx` con `Dialog size="sheet"`: objeto grande, título, artista y año, formato, edición completa, nota, "Añadida el …", audiencia, "Editar copia" y "Ver álbum"; en modo lectura, sin audiencia, edición ni avisos
- [x] 3.2 `CollectionShelf.tsx`: estado por id, paso de ficha a edición, cierre si la copia desaparece, foco de vuelta al objeto
- [x] 3.3 Tests en `CollectionShelf.test.tsx`: abrir la ficha, ver la nota, pasar a editar, "Revisar edición" solo para el dueño, modo lectura, selección sin abrir la ficha, título con enlace al álbum

## 4. Páginas y textos

- [x] 4.1 `me/collection/page.tsx` y `users/[username]/collection/page.tsx` a `max-w-6xl`; comprobar la pestaña Busco y las vistas de lista en el ancho nuevo
- [x] 4.2 `messages/{es,en}/collection.json`: "Vitrina", "Ver copia: …", textos de la ficha y "Revisar edición"; `CollectionModeSwitcher` y sus tests
- [x] 4.3 `pnpm run i18n:client-messages` y su test

## 5. Documentación

- [x] 5.1 `docs/05-features/physical-collection.md`: Vitrina, pegatina, ficha, "Revisar edición" y ancho
- [x] 5.2 `DESIGN.md`: excepción acotada para los objetos y la repisa (D10) y tokens nuevos
- [x] 5.3 Revisar la Ayuda (`messages/{es,en}/info.json`): si nombra la Estantería, actualizarla en ambos idiomas con su fecha

## 6. Verificación

- [x] 6.1 `pnpm run verify` y `pnpm run build`
- [x] 6.2 Recorrido con sesión en la BD de scratch (usuario del seed con una copia de cada formato): 1440, 1024 y 375 px; agrupar, seleccionar, editar, quitar y deshacer; teclado y foco; reduced motion; colección ajena; inglés. Borrar los datos creados
