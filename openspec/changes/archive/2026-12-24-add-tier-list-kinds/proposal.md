## Why

Hoy una tier list solo ordena discos o canciones. La gente también quiere rankear artistas («mis bandas de thrash»), músicos («los mejores bateristas») y cosas que el catálogo no tiene: giras, portadas de una época, festivales o lo que se le ocurra. El formato ya se comparte bien (imagen, títulos, enlace), así que abrirlo a más tipos de elemento le da mucho más uso sin otro juego nuevo.

## What Changes

- **Tier list de artistas**: los elementos son artistas del catálogo. Se puede prellenar de cuatro formas:
  - elegidos a mano;
  - los integrantes de una banda;
  - los artistas que sigo.

  Igual que con los discos, se prellenan por nivel según la nota que les dio el dueño; los que no tienen nota van a la bandeja.
- **Tier list de músicos**: los elementos son personas, con un instrumento elegido al crearla (como los torneos de músicos, ADR 0090). Se puede prellenar de tres formas:
  - elegidos a mano;
  - los integrantes de una banda que tocan ese instrumento;
  - las sugerencias por instrumento.

  Como en los cuadros de músicos, la nota de artista no los ubica (todos van a la bandeja) ni se muestra, porque no dice cómo toca cada uno. Bajo cada músico se ven hasta dos bandas donde toca el instrumento.
- **Tier list personalizada**: los elementos los crea el usuario.
  - Cada uno tiene un nombre obligatorio y una imagen opcional que sube el usuario. La imagen se recorta a cuadrado y se guarda en nuestro storage, como el avatar.
  - Sin imagen, el elemento se ve como ficha de texto.
  - Los elementos solo existen dentro de esa tier list: no entran al catálogo ni a las valoraciones.
- **Títulos en la imagen**: la casilla «Títulos en la imagen» sirve para los tres tipos nuevos.
  - En artistas y músicos, el título es el nombre.
  - En la personalizada, cada elemento usa su nombre por defecto («automático»). Opcionalmente puede llevar un texto propio que solo se usa en la imagen, por ejemplo uno más corto.
- **Moderación**: un elemento personalizado (su nombre, su texto o su imagen) puede reportarse desde la tier list pública. La moderación puede ocultar la imagen o el elemento, igual que ya se hace con los enlaces «Escuchar».
- **Páginas legales**: Términos, Directrices y Privacidad se amplían para cubrir las imágenes que suben los usuarios a sus tier lists. También Ayuda, que describe los tipos de tier list.
- «Arma la tuya» funciona igual con artistas y músicos. Con una personalizada copia los elementos (nombre y texto), pero no las imágenes, que son de quien las subió.

## Capabilities

### New Capabilities
- `tier-list-custom-items`: elementos propios de una tier list personalizada, con nombre, texto opcional para la imagen e imagen subida. Cubre su ciclo de vida (crear, editar, borrar, límites), cómo se ven y se comparten, y su reporte y moderación.

### Modified Capabilities
- `tier-laminas`: el tipo de elemento pasa de disco o canción a también artista, músico (con instrumento) o personalizado. Se suman fuentes de prellenado nuevas (integrantes, seguidos, por instrumento), reglas de nota y bandeja por tipo, y el título en la imagen por tipo.

## Impact

- **BD**:
  - Nueva tabla `tier_custom_item`: nombre, texto para la imagen, clave de la imagen y estado de moderación.
  - `user_list_item` admite un ítem personalizado como cuarto objetivo.
  - `user_list` gana el instrumento de una tier list de músicos y el tipo `custom`.
  - El reporte (`content_report`) admite un ítem personalizado como objetivo.
- **Storage**: nuevo `ImageKind` `tier-item` en `src/lib/config/storage.ts` y `image-service`. Se borra del storage cuando se borra el ítem o la tier list.
- **Servicios y API**:
  - `src/services/laminas/tiers.ts` con fuentes y tipos nuevos.
  - Rutas nuevas para los ítems personalizados (crear, editar, borrar y subir imagen).
  - `PATCH` para editar sus textos.
  - Esquemas zod, manifiesto de contratos, `docs/04-api/contracts.md` y `errors.md`.
- **Imagen para compartir**: `TierFrame`, `share/targets/tier.ts` y la URL firmada de las imágenes propias dentro de satori.
- **UI**:
  - Formulario de creación con el tipo y la fuente.
  - Editor: alta de ítems propios, imagen y texto para la imagen.
  - Vistas públicas y de la comunidad.
  - Textos en `messages/{es,en}/laminas.json`.
- **Docs**:
  - `docs/05-features/sharing.md`, `docs/03-data/sql-model.md` y `domain-model.md`.
  - Un ADR para las imágenes subidas en contenido de juegos.
  - Las páginas legales, con su fecha en `src/lib/info-pages.ts`.
