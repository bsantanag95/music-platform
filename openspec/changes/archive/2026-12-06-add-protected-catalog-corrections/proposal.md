## Why

Cuando un dato del catálogo está mal y no se puede arreglar en MusicBrainz (o el arreglo allí no puede esperar), quien
cura no tiene qué hacer: el reporte queda "en espera". Editar la base a mano no sirve, porque las sincronizaciones vuelven
a escribir nombres, títulos, tipos y fechas desde varios caminos (discografía cada 7 días, ficha cada 30, ingesta de
ediciones, búsquedas y actualización forzada). Es la fase 4 pendiente de los reportes de datos (ADR 0064).

## What Changes

- Quien tiene `catalog.curate` puede **corregir un dato** de una ficha que viene de MusicBrainz:
  - artista: nombre, país, lugar de inicio, lugar de fin, fecha de inicio y fecha de fin;
  - disco: título, tipo y fecha de lanzamiento;
  - canción: título y duración.
- Toda corrección exige un **enlace de fuente** y admite una nota interna.
- La corrección queda **protegida en la base**: ningún camino de escritura la pisa. Lo que la fuente dice mientras tanto
  se guarda aparte.
- La ficha pública muestra una línea **"Corregido por el equipo"** con los datos corregidos y su fuente, sin nombrar a la
  persona.
- Si la fuente cambia o pasa a coincidir, **decide un curador**: `/curation` lista esas correcciones para quitarlas o
  mantenerlas. Nada se quita solo.
- Quitar una corrección devuelve el último valor conocido de la fuente.
- Desde un reporte "Dato equivocado" o "Dato que falta" sobre uno de esos campos se puede corregir y cerrar en el mismo
  paso, con un resultado nuevo (`corrected_here`) que se avisa a quien reportó.
- La política sigue siendo **primero la fuente**: la pantalla lo recuerda y ofrece actualizar desde MusicBrainz.

## Goals

- Poder resolver un dato erróneo sin depender de MusicBrainz, con respaldo verificable.
- Que la protección no dependa de que cada sincronización, presente o futura, se acuerde de respetarla.
- Que sea visible para quien lee y reversible para quien cura.

## Non-Goals

- Listas de canciones, créditos, integrantes, enlaces, biografías, ediciones, carátulas, tipo de artista,
  desambiguación y géneros (estos se corrigen con sus votos).
- Que las personas propongan el valor nuevo en un formulario estructurado: siguen reportando como hoy.
- Corregir discos cargados a mano (ya se editan directamente) o artistas sin identificador de MusicBrainz.
- Enviar nada a MusicBrainz, corregir en lote o cambiar el calendario de lanzamientos de Inicio.
- Fotos propias (fase 3b) y artistas que no están en MusicBrainz.

## Capabilities

### New Capabilities

- `catalog-corrections`: corregir un dato del catálogo con su fuente, protegerlo de las sincronizaciones, mostrarlo en la
  ficha, revisar los cambios de la fuente y quitar la corrección.

### Modified Capabilities

- `catalog-report-review`: un reporte puede cerrarse como corregido aquí, solo aplicando la corrección; el registro de
  curación incluye aplicar, mantener y quitar correcciones.
- `catalog-resync`: la actualización forzada respeta los datos corregidos e informa lo que dice la fuente.

## Impact

- **Base de datos:** una migración nueva (tabla de correcciones, columna de campos corregidos en artista, disco y canción,
  triggers de protección, códigos nuevos en reportes y en el registro de curación) y su espejo en `src/db/schema.ts`.
- **Servicios:** nuevo servicio de correcciones; ajuste del resumen de la actualización forzada y de las búsquedas que
  muestren texto de la fuente en lugar del guardado.
- **API:** rutas nuevas bajo `/api/curation/corrections`, códigos de error nuevos.
- **Interfaz:** formulario de corrección, sección en `/curation`, línea pública en artista, álbum y canción.
- **Documentación:** ADR nuevo, reglas de negocio, modelo de dominio, modelo SQL, contratos, errores, guía de reportes y
  las páginas de Ayuda y Fuentes de datos (es/en).
- **Dependencias:** ninguna nueva.
