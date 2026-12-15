## Why

La portada del artista apila seis líneas de datos (géneros, tipo, origen, actividad, integrantes, premios, comunidad, enlaces,
En vivo y «Corregir datos») y dos botones con texto. Repite información que ya tiene pestaña propia y cuesta leerla.

## What Changes

- Tipo, origen y periodo pasan a una línea pequeña sobre el nombre; debajo quedan nombre, descripción y géneros.
- Las cifras de la comunidad (oyentes, seguidores, listas) y los enlaces pasan a una columna a la derecha.
- Los enlaces externos se muestran como iconos; setlist.fm conserva el texto.
- Se quitan de la portada los integrantes o bandas y los premios: tienen su pestaña.
- «Enfrentar con…» y «Compartir» quedan como botones de icono en las cabeceras de artista, disco y canción.
- En el artista, «Corregir datos», «Sugerir una foto» / «Volver a la foto automática» y «Reportar un dato» pasan a un menú
  «⋯» junto a esos botones. La nota pública de correcciones va al pie, antes de los comentarios.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `artist-header`: línea sobre el nombre, columna de cifras y enlaces, menú de acciones.
- `artist-community-stats`: la comunidad se muestra como cifras a un lado.
- `artist-awards-tab`: la portada deja de resumir los premios.
- `artist-page-layout`: orden de las zonas.
- `duel-page`: la entrada «Enfrentar con…» es un botón «VS».

## Impact

Solo interfaz: `src/components/artist/`, el layout de artista, `DuelAction`, `ShareButton`. Sin cambios de esquema ni de API.
