# Reportes de datos del catálogo y curación

Cambio `add-catalog-data-reports` (Fase 1), ADR 0064. Reglas en `../01-domain/business-rules.md`; API en
`../04-api/contracts.md`; tablas en `../03-data/sql-model.md`.

## Para quien reporta (con sesión)

| Dónde | Acción | Qué manda |
|---|---|---|
| Artista, álbum y canción | «Reportar un dato» | Dato equivocado, dato que falta o duplicado / mal atribuido, con el campo y el detalle; fuente opcional |
| Discografía del artista | «Falta un disco» | Título, tipo, año opcional y fuente obligatoria |
| Búsqueda de artistas | «¿No encuentras un artista?» | Primero cómo darlo de alta en MusicBrainz; debajo, nombre y fuente |

Exige email confirmado y no tener una suspensión social. Hasta 10 reportes en 24 horas; uno abierto igual no se repite.
Cuando se cierra, llega un aviso en la campana («Para ti») con el resultado y la nota, sin nombrar a quien lo cerró. No hay
página «Mis reportes»: los reportes propios salen en la descarga de datos.

## Para quien cura (`catalog.curate`)

`/curation` («Reportes de datos» en el menú). Cola filtrable por estado y tipo; los abiertos, del más antiguo al más
nuevo. En cada reporte:

- **Actualizar desde la fuente**: el álbum (título, tipo, fecha, créditos, ediciones, pistas y créditos de cada edición
  guardada) o el artista (nombre, ficha, integrantes, discografía, foto y textos). Muestra qué cambió y no cierra el
  reporte. En un reporte de canción se elige el disco.
- **Cerrar o dejar en espera**, con una nota para quien reportó (obligatoria al rechazar).

### Cómo atender un disco que falta

1. Comprobar si ya está en MusicBrainz. Si está, «Actualizar a {artista}» y cerrar como corregido.
2. Si no está y hay fuente fiable, agregarlo en MusicBrainz y luego actualizar al artista.
3. Si no se puede, «Agregar disco a mano» y cerrar el reporte como agregado a mano.

## Discos cargados a mano (Fase 2, `add-manual-releases`, ADR 0066)

Desde un reporte «Falta un disco» o desde la discografía del artista, quien cura abre el formulario (`/curation/releases/new`):
título, tipo, año o día, fuente y la lista, que se puede pegar una canción por línea. La ficha del disco dice que lo agregó
el equipo y enlaza la fuente; quien cura tiene «Editar o vincular» (`/curation/releases/{id}`): editar, ocultar o borrar, y
vincular con MusicBrainz viendo antes qué canciones se emparejan. `/curation` muestra las posibles coincidencias.

## Correcciones locales (Fase 4, `add-protected-catalog-corrections`, ADR 0072)

| Dónde (quien cura) | Acción |
|---|---|
| Cabecera de álbum o canción; menú «⋯» de la cabecera de artista | «Corregir datos» |
| Reporte «Dato equivocado» o «Dato que falta» sobre un dato corregible | «Corregir aquí» (cierra el reporte al guardar) |
| `/curation`, «Correcciones» | Revisar las vigentes, primero las que piden decisión; mantener, quitar o corregir de nuevo |

En `/curation/corrections/{type}/{id}` cada dato tiene su formulario, con la fuente obligatoria. La ficha pública muestra
«Corregido por el equipo» con el enlace.

### Cuándo corregir aquí

1. Primero «Actualizar desde la fuente»: puede que ya esté arreglado.
2. Si no, corregirlo en MusicBrainz y actualizar. Mejora para todo el mundo.
3. Corregir aquí solo lo que no se pueda o no pueda esperar, con una fuente fiable.

Revisar de vez en cuando las correcciones que piden decisión: «La fuente ya coincide» se puede quitar sin que la ficha
cambie.

### Límites conocidos

- Solo datos de ficha: no listas de canciones, créditos, tipo ni desambiguación de artista.
- Lo visto en la fuente es lo último que se pidió; «Actualizar desde la fuente» lo renueva.
- El calendario de lanzamientos de Inicio y la lista de ediciones muestran sus propios textos.
- Si MusicBrainz fusiona la ficha en otra, la corrección no se traslada.
- Una fecha de disco escrita por la fuente solo como año puede verse en «La fuente dice ahora» mezclada con el día
  anterior; actualizar el álbum la deja completa.

## Sugerencias de foto de artista (Fase 3a, `add-artist-photo-suggestions`, ADR 0070)

| Dónde | Acción |
|---|---|
| Cabecera de un artista sin foto (con sesión) | «Sugerir una foto» |
| Artista con foto, «Reportar un dato», campo «Foto» | «Sugerir otra foto» |
| `/curation` | La propuesta junto a la foto actual; «Publicar foto», o cerrar rechazando con nota |
| Cabecera de un artista con foto elegida (quien cura) | «Volver a la foto automática» |

Quien sugiere pega el enlace del archivo, ve miniatura, autoría y licencia, confirma que muestra al artista y envía. Al
publicar, quien sugirió recibe un aviso que enlaza al artista. Para rechazar una foto de otra persona o un homónimo,
mirar la página del archivo en Commons (enlace en la tarjeta).

## Sugerencias de enlace «Dónde verlo» (Etapa 0, `add-concert-videos-phase1`, ADR 0080)

- Con sesión y email confirmado, «Sugerir un enlace» en un video de concierto (`watch_link_suggestion`). El servidor acepta solo
  proveedores de la lista cerrada y no visita la URL; mismos límites que otros reportes (10 por día, uno abierto por URL).
- Quien cura ve el proveedor deducido del dominio, elige el tipo de oferta y publica (`link_published`) o rechaza
  (`not_an_official_source`, con nota). El enlace publicado no guarda quién lo sugirió; quien sugirió recibe el aviso.

## Foto propia: por Wikimedia Commons (fase 3b, 2026-12-24)

- Una foto propia no se sube a la app: se sube a Wikimedia Commons y se sugiere su enlace, como en la 3a. Decisión del dueño (2026-12-24):
  guardar fotos nuestras exigiría una cláusula de licencia nueva en los Términos con revisión legal, saber quién tiene los derechos de la
  foto y de la persona retratada, y responder a pedidos de retiro; Commons ya verifica la licencia y tiene su propio proceso de retiro, y
  la app vuelve a comprobar el archivo periódicamente (sección de arriba).
- En «Sugerir una foto», junto a «Subir una foto propia a Commons» (el asistente oficial, `Special:UploadWizard`), un «?» explica los
  pasos: solo fotos propias, cuenta de Wikimedia, marcarla como obra propia con una licencia libre y pegar el enlace de la página del
  archivo. Es el `HelpTip` de los formularios de juegos; dentro de un diálogo, Escape cierra la ayuda y no el formulario.
- No cambian los Términos ni la Privacidad: no se guardan archivos ni datos nuevos.

## Pendiente

| Fase | Qué |
|---|---|
| Sin fecha | Artistas que no están en MusicBrainz |
