## Why

La idea a largo plazo es monetizar con un servicio propio de conciertos filmados, pero licenciar contenido hoy es caro y
riesgoso (derechos audiovisuales, sincronización por canción, territorios). Antes de licenciar nada necesitamos **saber
qué conciertos quiere ver la gente, y dónde**, y ofrecer ya algo útil: el catálogo trata los DVD, Blu-ray y VHS de
concierto como un disco en vivo más, sin decir que son video ni dónde se pueden ver legalmente. Esta es la Etapa 0 de
esa estrategia: los conciertos en video pasan a ser algo que se encuentra, se valora y se marca como Pendiente, y cada
uno dice dónde verlo, sin alojar ni licenciar contenido.

## What Changes

- **Videos de concierto en el catálogo:** un disco cuya edición oficial incluye un medio de video (DVD-Video, Blu-ray,
  VHS, etc.) queda marcado como **video**. La marca sale de las ediciones ya sincronizadas y, para la discografía de un
  artista, de una búsqueda de MusicBrainz por formato (una petición por artista, en segundo plano). Los videos se valoran,
  se comentan, entran en listas y en Pendiente igual que cualquier disco: no hay entidad ni tablas sociales nuevas.
- **Marca y filtro "Video" en la discografía del artista:** los videos llevan una marca y la sección En vivo puede
  filtrarse a solo videos.
- **Bloque "Dónde verlo" en la página del disco de video:** enlaces salientes a opciones legales, agrupados por tipo
  (gratis, suscripción, alquiler o compra digital, edición física). Proveedores de una lista cerrada (YouTube, Stingray
  Qello, nugs.net, Veeps, Prime Video, Amazon, Bandcamp, sitio oficial del artista). Fuentes: las relaciones de URL que
  MusicBrainz declara en las ediciones (en la misma petición que ya se hace) y los enlaces que agrega quien cura
  (`catalog.curate`), con registro de la acción. Sin opciones, el bloque lo dice y no inventa ninguna.
- **Sugerir un enlace (comunidad):** quien tiene sesión puede sugerir un enlace de "Dónde verlo" desde el bloque. Es un
  tipo nuevo de reporte de datos (`watch_link_suggestion`) que reutiliza el filtro de cuenta, el tope diario, la cola de
  curación y el aviso de resolución; nada se publica sin que quien cura lo revise y elija el tipo de oferta. Motivo: el
  spike mostró que MusicBrainz casi no trae enlaces de streaming, así que sin la comunidad el bloque arrancaría casi
  vacío.
- **Medición de demanda sin datos personales:** cada salida a un proveedor pasa por una redirección propia que solo
  acepta enlaces guardados y suma un clic agregado por enlace y día, sin usuario, IP ni cookie. Junto con Pendiente y las
  valoraciones, es la señal de demanda que la Fase 2 mostrará a quien cura.
- **ADR nuevo:** "Videos de concierto como discos y enlaces de dónde verlo, sin alojar contenido".

### Fases siguientes (fuera de este cambio, para dar contexto)

- **Fase 2:** "Dónde verlo" en los conciertos compartidos (grabaciones oficiales de un show o festival en YouTube), un índice "Conciertos en video" en
  Explorar y un panel de demanda para quien cura (más pendientes y más clics, por país del perfil, en agregado).
- **Fase 3:** enlaces de afiliado detrás de una configuración apagada por defecto, aviso de afiliación, actualización de
  Términos y Privacidad, y verificación periódica de enlaces caídos.

## Goals

- Que un concierto en video se reconozca como tal en la discografía y en su página.
- Que cada video diga dónde verlo legalmente, con fuente verificable.
- Medir demanda (Pendiente, valoraciones, clics salientes) sin recolectar datos personales nuevos.
- Reutilizar todo lo social existente (valorar, comentar, listas, Pendiente, diario) sin duplicarlo.

## Non-Goals

- Alojar, transmitir o insertar (embed) video; reproducir nada dentro del sitio.
- Licenciar contenido o negociar con titulares.
- Enlaces de afiliado, aviso de afiliación y cambios en páginas legales (Fase 3).
- Enlaces en conciertos compartidos, índice en Explorar y panel de demanda (Fase 2).
- Disponibilidad por país en tiempo real (no hay API pública confiable; se avisa que puede variar por región).
- Videos que no son conciertos (videoclips sueltos, documentales sin actuación): solo se marca lo que MusicBrainz
  clasifica como en vivo.

## Capabilities

### New Capabilities

- `concert-videos`: qué disco es un video de concierto, de dónde sale esa marca (ediciones y búsqueda por formato) y su
  sincronización por artista.
- `watch-links`: el bloque "Dónde verlo", los proveedores permitidos, las fuentes (MusicBrainz, quien cura y
  sugerencias aprobadas), la gestión por quien cura y el conteo agregado de clics salientes.
- `watch-link-suggestions`: sugerir un enlace, su revisión en la cola de curación (publicar o rechazar) y sus límites.

### Modified Capabilities

- `artist-discography-view`: marca "Video" en grilla y tabla y filtro "Solo videos" en En vivo.
- `catalog-data-reports`: nuevo tipo de reporte `watch_link_suggestion` (disco de video, URL de un proveedor permitido).
- `album-page-layout`: la portada de un disco de video incluye el bloque "Dónde verlo" en la zona de la ficha.

## Impact

- **Datos:** migración nueva (número libre al implementar, hoy 0110): `release_group.has_video` (NULL = desconocido),
  `artist.videos_synced_at`, tablas `watch_link` y `watch_link_click_daily`, el tipo y los códigos de resolución nuevos en
  `catalog_report`; espejo en `src/db/schema.ts` y
  `docs/03-data/sql-model.md`.
- **MusicBrainz:** `browseReleasesByReleaseGroup` suma `url-rels` (sin peticiones extra); método nuevo de búsqueda de
  ediciones de video por artista en `src/services/musicbrainz/client.ts`, por la cola con backpressure
  (`scheduleBackground`).
- **API:** `GET /api/out/watch/[id]` (redirección), `POST/DELETE /api/catalog/release-groups/[id]/watch-links` (quien
  cura), y el tipo nuevo en `POST /api/catalog-reports` más la acción de publicar en la cola. Actualizar `docs/04-api/contracts.md`, `errors.md`, el manifiesto de contratos y `client-messages`.
- **UI:** página del disco, discografía del artista, consola de curación.
- **Docs:** `domain-model.md`, `business-rules.md`, `docs/05-features/` (documento nuevo de videos de concierto),
  `data-licensing.md` (enlaces salientes; no se copia contenido), ADR nuevo.
- **Páginas informativas:** la Ayuda describe "Dónde verlo"; Privacidad no cambia (el clic no guarda datos personales),
  se revisa en la tarea correspondiente.
- **Sin dependencias nuevas.**
