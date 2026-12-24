## 1. Base de datos

- [x] 1.1 Migración `0126_tier_list_kinds.sql` (confirmar el número libre):
  - `user_list.tier_instrument` con su `CHECK`;
  - ampliar `chk_user_list_entity_type` con `custom`, solo para `kind = 'tier'`;
  - tabla `tier_custom_item`, con `CHECK` de largo y trigger de `updated_at`;
  - `user_list_item.custom_item_id`, con el `CHECK` de un objetivo ampliado a cuatro columnas, `UNIQUE` y el trigger `trg_user_list_item_target_type` ampliado;
  - trigger que borra el ítem propio al borrar su `user_list_item`;
  - trigger del tope de 50 ítems;
  - `content_report.tier_custom_item_id` con su índice de reporte pendiente.
- [x] 1.2 Espejo en `src/db/schema.ts` (tipos `*Row`) y `docs/03-data/sql-model.md`. También `domain-model.md`, si nombra los tipos de tier list.
- [x] 1.3 Test de integración de los `CHECK` y los triggers:
  - objetivos válidos e inválidos;
  - el ítem 51;
  - `custom` fuera de una tier list;
  - instrumento sin `artist`.

## 2. Servicio de tier lists

- [x] 2.1 `TierListEntityType` suma `artist` y `custom`, y `TierListDetail` gana `instrument` y los campos de ítem propio (`name`, `imageTitle`, `imageUrl`, `hidden`).
- [x] 2.2 Fuentes `members`, `followed` e `instrument`, con `picked` para artistas. Ubicación por nota de artista. En músicos todo va a la bandeja y sin nota.
- [x] 2.3 Músicos: las bandas por instrumento (`musicianBands`) en el detalle.
- [x] 2.4 Ítems propios:
  - crear;
  - editar el nombre y el texto para la imagen;
  - borrar;
  - validar el tope y los largos.
- [x] 2.5 «Arma la tuya» para los tipos nuevos (D7).
- [x] 2.6 Tests unitarios de cada fuente, la ubicación, los ítems propios y la copia.

## 3. Imágenes

- [x] 3.1 `ImageKind` `tier-item` (256 px, cuadrado, mínimo 64) en `src/lib/config/storage.ts` e `image-service`.
- [x] 3.2 Ruta `PUT/DELETE /api/me/cards/[id]/custom-items/[customId]/image` (multipart, como el avatar), con `readBodyBytes`, un rate limit propio (60 cada 10 min) y `withErrorHandling` (D3).
- [x] 3.3 Borrar las imágenes al reemplazarlas o al borrar el ítem, la lista o la cuenta (después de soltarlas), y `scripts/sweep-orphan-images.ts` para las huérfanas.
- [x] 3.4 Tests de la ruta: formato, tamaño, otro dueño, reemplazo y borrado.

## 4. API y contratos

- [x] 4.1 Esquemas zod:
  - creación con el tipo, la fuente y el instrumento;
  - detalle con los campos nuevos;
  - ítems propios.
- [x] 4.2 Rutas de ítems propios (`POST /api/me/cards/[id]/custom-items`, `PATCH …/custom-items/[customId]`; quitar es el `DELETE …/items/[itemId]` existente). Luego `pnpm run api:contracts`.
- [x] 4.3 Reporte de ítems propios: el objetivo `tier-item` en la ruta de reportes y las acciones de moderación (ocultar la imagen o el ítem).
- [x] 4.4 `docs/04-api/contracts.md` y `errors.md`.

## 5. Imagen para compartir

- [x] 5.1 `share/targets/tier.ts`:
  - la foto de los artistas (o la carátula que los representa);
  - la imagen propia leída del storage por el driver;
  - el título según el tipo (D4);
  - se omiten los ítems ocultos.
- [x] 5.2 `TierFrame`: ficha de texto para los ítems propios sin imagen o con la imagen ocultada.
- [x] 5.3 Tests de render y muestras PNG de una tier list de artistas, de músicos y personalizada.

## 6. Interfaz

- [x] 6.1 Formulario de creación: primero el tipo (discos, canciones, artistas, músicos, personalizada), luego las fuentes de ese tipo; el instrumento en músicos.
- [x] 6.2 Editor:
  - añadir artistas o músicos a mano;
  - en la personalizada, añadir, renombrar y borrar ítems;
  - subir o quitar la imagen;
  - el texto para la imagen;
  - el aviso de ocultado por moderación.
- [x] 6.3 Vista pública y etiqueta al pasar el cursor para los tipos nuevos: el nombre completo; en músicos, las bandas.
- [x] 6.4 «Reportar» en los ítems propios de la vista pública.
- [x] 6.5 Textos en `messages/{es,en}/laminas.json`. Luego `pnpm run i18n:client-messages`.
- [x] 6.6 Tests de componentes: el formulario por tipo y el editor de ítems propios.

## 7. Documentación y páginas legales

- [x] 7.1 Documentación:
  - `docs/05-features/sharing.md`, en la sección de tier lists;
  - un ADR nuevo sobre imágenes subidas en contenido de juegos (miniatura de 256 px, propiedad, borrado, moderación).
- [x] 7.2 Páginas legales en ambos idiomas:
  - Términos (contenido subido por el usuario);
  - Directrices (qué imágenes se permiten);
  - Privacidad (imágenes guardadas y su borrado);
  - Ayuda (tipos de tier list).
- [x] 7.3 Fechas en `src/lib/info-pages.ts`. El plazo de retirada, si no está definido, va a «Por definir».
- [x] 7.4 Feature map y su E2E, si cambia el flujo de creación de tier lists.

## 8. Verificación

- [x] 8.1 `pnpm run verify`, más `npx vitest run src/test src/i18n`.
- [x] 8.2 Migración aplicada en la BD de scratch. Smoke de tier lists contra la BD de scratch.
- [x] 8.3 Recorrido en el navegador:
  - crear las tres;
  - subir una imagen;
  - títulos automáticos y propios en la imagen;
  - hover;
  - «Arma la tuya».
