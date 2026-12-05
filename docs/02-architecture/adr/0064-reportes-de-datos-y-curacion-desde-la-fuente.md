# ADR 0064: Reportes de datos y curación desde la fuente

**Estado:** Aceptada (2026-12-01, `add-catalog-data-reports`). Amplía el ADR 0012 sin reescribirlo: el catálogo sigue
siendo de solo lectura para la comunidad.

## Contexto

El catálogo se cachea desde MusicBrainz y Wikimedia y nadie lo edita. Quien ve un dato mal o un disco que falta no
tenía cómo avisarlo, y arreglarlo en la fuente no bastaba: la lista de canciones guardada nunca se reemplazaba, los
créditos de un disco solo se agregaban y el nombre de un artista no se renovaba con su ficha.

## Decisión

1. **Primero la fuente.** Un reporte se resuelve corrigiendo en MusicBrainz (o en Wikimedia) y volviendo a leerla. No hay
   edición manual ni entidades locales; es un trabajo por fases (carga manual de discos, fotos y correcciones locales
   quedan para después).
2. **Tabla propia** `catalog_report`, separada de `content_report`: otro ciclo (pendiente, en espera, resuelto,
   rechazado, duplicado), otros objetivos y otro permiso. Las reglas por tipo y la unicidad de los abiertos viven en la
   base (migración 0101).
3. **Permiso `catalog.curate`**, hoy solo de `admin`. Corregir el catálogo no es moderar personas. Toda acción queda en
   `catalog_curation_action`.
4. **La actualización forzada reemplaza.** A diferencia de las sincronizaciones normales, quita las pistas y los créditos
   que la fuente ya no devuelve. Pide todo antes de escribir y escribe en una transacción corta con candado (ADR 0063).
   Las grabaciones y los álbumes nunca se borran, así que lo social se conserva. Una entidad fusionada en la fuente no se
   toca.
5. **Géneros fuera:** ya se corrigen con sus votos (ADR 0025).
6. **Enlaces de fuente:** solo `http`/`https`, se guardan y el servidor nunca los visita.

## Alternativas descartadas

- Editar las filas del catálogo a mano: las sincronizaciones las pisarían (discografía cada 7 días, ficha cada 30).
- Reutilizar `content_report` o `moderation_action`: sus restricciones y avisos son de contenido social.
- Cola en segundo plano para actualizar: no existe en el proyecto y es una acción puntual de una persona con permiso.

## Consecuencias

- Lo que no se puede arreglar en la fuente queda «en espera» hasta las fases siguientes.
- Actualizar un artista con mucha discografía puede tardar decenas de segundos (una request por segundo). El hosting no
  está elegido: revisar su tiempo máximo al desplegar.
- Los reportes referencian el catálogo con `RESTRICT`: borrar una entidad con reportes falla en vez de borrarlos.
