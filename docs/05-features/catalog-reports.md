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

## Pendiente

| Fase | Qué |
|---|---|
| 3 | Sugerencia de fotos de artista (archivo de Commons o foto propia con licencia) |
| 4 | Correcciones locales que las sincronizaciones respeten |
| Sin fecha | Artistas que no están en MusicBrainz |

Los textos de las fotos y datos aportados necesitarán una cláusula de licencia propia en los Términos (revisión legal) a
partir de la fase 3 (en los discos manuales escribe el operador).
