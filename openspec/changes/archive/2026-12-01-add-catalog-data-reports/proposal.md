## Why

El catálogo viene de MusicBrainz y a veces está incompleto o equivocado (por ejemplo, un disco que no aparece), y hoy
la persona que lo nota no tiene cómo avisarlo: la Ayuda solo le dice que corrija en MusicBrainz o que escriba un correo.
Además, aunque el dato se arregle en la fuente, nadie puede forzar que la aplicación lo vuelva a leer, y algunas partes
(la lista de canciones, los créditos del disco) no se vuelven a leer nunca.

Esta es la **Fase 1** de un trabajo por fases: recibir los reportes y poder resolverlos **desde la fuente**, sin editar
datos a mano todavía. Además mide qué se reporta antes de decidir cuánto vale la carga manual.

## Goals

- Una persona con sesión puede reportar, desde la propia ficha, un dato equivocado, un dato que falta, un disco o un
  artista que falta, o un duplicado o una atribución errónea.
- Quien cura el catálogo ve una cola, puede actualizar un artista o un álbum desde su fuente y cierra cada reporte con
  un resultado.
- Quien reportó recibe un aviso con el resultado.

## Non-Goals

- Editar datos del catálogo a mano, o crear discos, canciones o artistas locales (Fases 2 y 4; artistas fuera de
  MusicBrainz quedan pendientes).
- Sugerir o subir fotos de artista (Fase 3). Una foto equivocada sí se puede reportar.
- Géneros: ya tienen votos de la comunidad y no son un motivo de reporte.
- Moderación de contenido social (ya existe) y retiro de carátulas (sigue por correo).
- Escribir en MusicBrainz desde el servidor.
- Un rol nuevo de curador, una página "Mis reportes", reportes sin sesión y votos o comentarios sobre reportes.

## What Changes

- Botón **"Reportar un dato"** en las páginas de artista, álbum y canción, con un formulario según el tipo de ficha;
  en la discografía del artista, "Falta un disco"; en la búsqueda, "¿No encuentras un artista?", que primero explica
  cómo darlo de alta en MusicBrainz.
- Reportar exige sesión, email verificado y no tener una suspensión social vigente, con un tope diario y sin repetir un
  reporte abierto.
- Nueva página de **curación** (`/curation`) con la cola de reportes, solo para el permiso nuevo `catalog.curate`
  (lo tiene `admin`).
- Acción **"Actualizar desde la fuente"** para un artista (ficha, integrantes, discografía, foto) y para un álbum
  (título, tipo, créditos del disco, ediciones, lista de canciones y créditos de personal y autoría). Es la primera vez
  que la lista de canciones ya guardada puede reemplazarse.
- Estados de un reporte: pendiente, en espera, resuelto, rechazado y duplicado, con nota para quien reportó y registro
  de cada acción del curador.
- Aviso `catalog_report` en la campana ("Para ti") cuando un reporte se cierra.
- Los reportes propios entran en la descarga de datos y se borran al eliminar la cuenta.
- Textos de Ayuda, Fuentes de datos y Privacidad, y la documentación, actualizados en el mismo cambio.

## Capabilities

### New Capabilities

- `catalog-data-reports`: qué se puede reportar, desde dónde, quién puede, límites, formulario y datos que se guardan.
- `catalog-report-review`: permiso de curación, cola, estados, cierre y auditoría.
- `catalog-resync`: actualización forzada de un artista o un álbum desde su fuente.

### Modified Capabilities

- `notifications`: se agrega el aviso de cierre de un reporte de datos (requisito nuevo; no cambia los existentes).

## Impact

- **Base de datos:** una migración nueva con `catalog_report`, `catalog_curation_action` y la extensión de
  `notification`; espejo en `src/db/schema.ts`.
- **API:** rutas nuevas bajo `/api/catalog-reports` y `/api/curation/*`; códigos de error nuevos.
- **Servicios:** nuevo `src/services/catalog-reports/`; funciones de actualización forzada en `src/services/catalog/`;
  un método nuevo en el cliente de MusicBrainz (lookup de release-group); `permissions.ts`; `notifications/`;
  `profiles/data-export.ts`.
- **UI:** formulario de reporte, entradas en artista, álbum, canción y búsqueda, página `/curation`, enlace en el
  header; textos en `messages/{es,en}` y `client-messages.json`.
- **Documentación:** ADR 0064, `05-features/catalog-reports.md`, `business-rules.md`, `domain-model.md`,
  `sql-model.md`, `contracts.md`, `errors.md`, `info.json`, `legal.json`, `src/lib/info-pages.ts`.
- **Dependencias:** ninguna nueva.
