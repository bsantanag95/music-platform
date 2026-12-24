## Context

La tier list (`user_list` con `kind = 'tier'`, migración 0086) guarda un ítem por elemento en `user_list_item`. Cada ítem tiene exactamente un objetivo (`artist_id`, `release_group_id` o `recording_id`), y un trigger exige que coincida con `user_list.entity_type`. Hoy la tier list solo admite `release-group` y `recording` (`TierListEntityType`); sus fuentes son discografía, disco, elegidos y otra lámina (`TierListSource`).

Ya hay piezas que se pueden reutilizar:

- **Cuadros (`kind = 'bracket'`):** ya admiten artistas.
- **Músicos por instrumento (ADR 0090):** viven en `src/services/catalog/musicians.ts`, con `suggestMusicians` y `musicianBands`, sobre `membership_period.instruments`.
- **Seguimiento de artistas:** `artist_follow`.
- **Imágenes propias:** `src/services/storage/image-service.ts` (el avatar, con el preset `avatar` de 256 px).
- **Precedente de contenido de usuario reportable:** los enlaces «Escuchar» (0121, `content_report.listen_link_id`).

## Goals / Non-Goals

**Goals:**

- Tres tipos nuevos de tier list: artistas, músicos (con instrumento) y personalizada.
- Fuentes de prellenado para artistas y músicos:
  - elegidos a mano;
  - integrantes de una banda;
  - por instrumento (solo músicos);
  - artistas que sigo (solo artistas).
- Ítems propios con nombre, texto opcional para la imagen e imagen subida, con moderación.
- La imagen para compartir y la casilla de títulos funcionan igual en todos los tipos.

**Non-Goals:**

- Ítems propios dentro de tier lists de discos o canciones: no se mezclan tipos.
- Ítems propios en cuadros, torneos o Top N: podría venir después, reutilizando la tabla.
- Buscar imágenes por URL o en internet.
- Tier lists de la comunidad (por artista) para músicos o personalizadas: el tier de la comunidad sigue siendo de discos.
- Valorar ítems propios: no tienen nota.

## Decisions

### D1. Los tipos se expresan con `entity_type`, más un instrumento

- **Artistas:** `entity_type = 'artist'`, que ya está en `chk_user_list_entity_type`.
- **Músicos:** `entity_type = 'artist'` con una columna nueva `user_list.tier_instrument` (`NULL` o un valor de `INSTRUMENTS`). Hay un `CHECK` que exige `tier_instrument IS NULL OR (kind = 'tier' AND entity_type = 'artist')`. Es el mismo criterio que `tournament.instrument`: un músico es un artista visto por el instrumento.
- **Personalizada:** `entity_type = 'custom'`. Hay que ampliar `chk_user_list_entity_type`, y un `CHECK` limita `custom` a `kind = 'tier'`, para que ninguna otra lista lo acepte.

Alternativa descartada: una columna `tier_kind` aparte. Duplicaría lo que `entity_type` ya dice y obligaría a mantener las dos en sincronía.

### D2. Tabla `tier_custom_item`, referenciada desde `user_list_item`

Columnas de `tier_custom_item`:

- `id UUID PK`;
- `owner_id` (`app_user`, `ON DELETE CASCADE`);
- `name TEXT NOT NULL` (1–80 caracteres, con `CHECK`);
- `image_title TEXT NULL` (1–40 caracteres; `NULL` = automático, se usa `name`);
- `image_id UUID NULL REFERENCES image ON DELETE SET NULL` (la fila de `image`, como `app_user.avatar_image_id`; la clave en el storage vive en
  `image.storage_key`);
- `hidden_at TIMESTAMPTZ NULL` y `image_hidden_at TIMESTAMPTZ NULL` (la moderación);
- `created_at` y `updated_at`, este último con el trigger habitual.

`user_list_item` gana `custom_item_id UUID NULL REFERENCES tier_custom_item ON DELETE CASCADE`. Hay que ampliar dos cosas:

- el `CHECK (num_nonnulls(...) = 1)` pasa a cuatro columnas;
- el trigger `trg_user_list_item_target_type` admite `custom`.

Cada ítem propio pertenece a una sola lista: índice único parcial `uq_user_list_item_custom_item`. Así, borrar el ítem de la lista borra el ítem propio, con un trigger `AFTER DELETE` sobre `user_list_item` que borra su `tier_custom_item`.

¿Por qué una tabla aparte y no columnas en `user_list_item`? Porque `user_list_item` es de todas las listas, y los textos, la imagen y la moderación son solo de este tipo. Además, el reporte necesita un objetivo con id propio, como `listen_link`.

- **Límites:** a lo sumo 50 ítems, contando la bandeja: el mismo tope de los otros tipos. Se valida en el servicio y lo respalda un trigger, siguiendo «reglas en SQL».
- **Duplicados:** se permiten dos nombres iguales en la misma lista.

### D3. Imagen: nuevo `ImageKind` `tier-item`

El preset es de 256 px, cuadrado, con un mínimo de 64 × 64. Pasa por el mismo pipeline del avatar: valida formato y tamaño, quita metadatos (EXIF) y recorta al centro.

- **Rutas:** los elementos propios tienen su propio recurso, `POST /api/me/cards/[id]/custom-items` (crear, a la bandeja) y
  `PATCH /api/me/cards/[id]/custom-items/[customId]` (nombre y texto para la imagen). La imagen es `PUT` en
  `/api/me/cards/[id]/custom-items/[customId]/image` (multipart con el campo `file`, como el avatar, leído con `readBodyBytes` y el tope de
  `STORAGE_LIMITS`), y `DELETE` en la misma ruta para quitarla. Quitar el elemento de la lista es el `DELETE` de `items/[itemId]` que ya existe.
- **Rate limit:** uno propio, `tier-item-image:user:<id>`, de 60 subidas cada 10 minutos: el del avatar (pocas por hora) no deja armar una tier list
  de 50 elementos en una sesión.
- **Orden de los pasos:** primero se sube y se asocia la imagen nueva; la anterior se borra después (fila y archivo). Si la imagen no es del dueño,
  se borra la recién subida. Al quitar el elemento, borrar la lista o la cuenta, las imágenes se leen antes y se borran después de la cascada. Un fallo
  del storage deja una imagen huérfana, nunca un elemento apuntando a una imagen inexistente; `scripts/sweep-orphan-images.ts` (con `--apply`) barre
  las `tier-item` sin elemento de más de una hora.
- **Cómo se sirve:** con `imageService.resolveUrl`, la URL pública del storage propio, igual que los avatares.
- **En la imagen para compartir:** el cargador de imágenes solo acepta URLs del storage propio (`/uploads/` o `STORAGE_PUBLIC_DOMAIN`) y la URL la
  resuelve el servidor desde `image.storage_key`: nunca es una URL que escribió la persona, así que no hay SSRF. Las imágenes propias no cuentan para el
  tope de 10 carátulas del ADR 0051 (no son del Cover Art Archive) y la atribución dice que las subió quien armó la tier list.

### D4. Títulos en la imagen

La casilla `lamina_show_titles` (0124) vale para todos los tipos. El título de cada elemento es:

- **disco o canción:** el título;
- **artista o músico:** el nombre;
- **personalizado:** `image_title ?? name`.

Un ítem personalizado sin imagen ya se ve como ficha de texto, así que no lleva franja; eso ya lo cumple la regla de `TierFrame`. La etiqueta al pasar el cursor muestra siempre `name`, que es el nombre completo.

### D5. Fuentes y nota

`TierListSource` suma tres fuentes:

- `members` (`artistId`): los integrantes, desde `membership`, por nombre. En una tier list de músicos solo entran los que tocan ese instrumento
  (`bandMusicians`, sobre `membership_period.instruments` y `artist_support.instruments`), integrantes primero.
- `followed`: los seguidos del dueño, a lo sumo 50 (el tope de una tier list), los más recientes primero.
- `instrument`: la primera página de `suggestMusicians` (24 músicos, los de las bandas con más cuentas).
- `empty`: nace vacía. Es la fuente de «elegidos a mano» de artistas y músicos (se agregan en el editor) y la única de una personalizada.

`picked` acepta ids de artista.

- **Artistas:** se ubican por la nota de artista del dueño (`rating.artist_id`), con las mismas bandas que los discos.
- **Músicos:** van todos a la bandeja y no muestran nota (ADR 0090).
- **Personalizada:** se crea vacía y los ítems se añaden en el editor. Van a la bandeja.

Si una fuente queda vacía, por ejemplo una banda sin integrantes cargados, la tier list se crea igual. El editor ofrece añadir elementos a mano y explica por qué está vacía.

### D6. Reporte y moderación

- `content_report` gana `tier_custom_item_id`, con su índice único de reporte pendiente.
- La moderación puede ocultar la imagen (`image_hidden_at`), y entonces el ítem queda como ficha de texto, o el ítem entero (`hidden_at`), que deja de aparecer en la vista pública y en la imagen.
- El dueño ve en su editor que se ocultó, como pasa con los enlaces «Escuchar». Cambiar la imagen o el texto no levanta la ocultación: eso lo decide la moderación.

### D7. «Arma la tuya» y la tier list de la comunidad

- **Artistas y músicos:** «Arma la tuya» copia los elementos y el instrumento.
- **Personalizada:** copia nombres y textos, sin imágenes. El ítem copiado es nuevo y pertenece a quien lo copia. Tampoco se copian los ítems ocultos.
- **Estante de tier lists del artista:** sigue listando solo las de discos. Una de músicos o de artistas no es «de» un artista concreto.

### D8. La imagen de un artista es su carátula representativa

En la tier list, en el editor y en la imagen para compartir, un artista o un músico se ve con la carátula de su disco representativo
(`resolveArtistPortraitCovers`), no con su foto. La foto de Commons exige el crédito de su autor y su licencia por cada foto, y una imagen con 50
fotos no tiene dónde ponerlos; la carátula ya está cubierta por la atribución del Cover Art Archive. Sin disco, el artista va como ficha de texto.

### D9. De un cuadro de artistas o músicos a una tier list

«Ordénalos en una tier list», al completar un cuadro, ya no se oculta en un cuadro de artistas: arma una tier list de artistas, y desde un cuadro de
músicos, una de músicos del mismo instrumento (todos a la bandeja). Era la única razón para ocultarlo.

## Risks / Trade-offs

- **Imágenes subidas con derechos de terceros o contenido inapropiado.** Mitigación:
  - las cubren los Términos y las Directrices;
  - son reportables y se pueden ocultar;
  - solo se guarda una miniatura de 256 px.
  - Queda pendiente decidir un plazo de retirada, que va a «Por definir» en vez de inventarlo.
- **Más superficie de abuso de storage:** hasta 50 imágenes por lista. Se mitiga con el rate limit de subida, el tope de ítems y el barrido de huérfanas.
- **Ampliar el `CHECK` y el trigger de `user_list_item`** toca una tabla central. Se hace en una migración nueva, con un smoke test contra Postgres de los
  objetivos válidos e inválidos (`scripts/smoke-test-tier-list-kinds.ts`, en el CI).
- **Varias formas de crear:** es más complejidad en el formulario de creación. Se mitiga con el tipo primero y luego solo las fuentes de ese tipo.

## Migration Plan

1. Migración `0126_tier_list_kinds.sql`. Antes de crearla hay que revisar el último número libre de `drizzle/`. La migración incluye:
   - `user_list.tier_instrument`;
   - la ampliación de `chk_user_list_entity_type`;
   - la tabla `tier_custom_item`;
   - `user_list_item.custom_item_id` con su `CHECK` y su trigger;
   - `content_report.tier_custom_item_id`, y en `moderation_action` las acciones `hide_image` / `restore_image` con su objetivo.
2. Las filas actuales no cambian, porque todas tienen otro `entity_type`.
3. Para volver atrás, la columna y la tabla nuevas se pueden quitar mientras no haya listas `custom`. Las imágenes `tier-item` quedan huérfanas y las
   borra el barrido.

## Open Questions

- ¿Hace falta un tope de imágenes por usuario, además del de 50 por lista? Se propone no ponerlo por ahora y medirlo.
