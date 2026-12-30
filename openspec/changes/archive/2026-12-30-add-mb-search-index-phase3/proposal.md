## Why

Artistas y Álbumes ya buscan en el índice local (ADR 0106), pero el índice se carga a mano desde una máquina personal. Sin recarga envejece en silencio, y por
eso la fase 2 dejó escrito que no conviene activarlo en producción.

Esta es la Fase 3 de tres: **que el índice se recargue solo cada semana, avise si no lo hace y tenga un costo conocido**.

Medido o consultado el 2026-12-30 antes de proponer:

- **El volcado pesa 7,9 GB, pero las tablas terminadas, solo 692 MB comprimidas.** Conviene armar el índice fuera de la base de producción y enviarle el resultado.
- **El repositorio es público**, así que GitHub Actions no cobra por ejecutarlo.
- **Una búsqueda lee de media unas 1 000 páginas de 8 KB, y hasta 4 800 con palabras comunes.** En memoria son milisegundos. En Neon, con el índice fuera de la
  caché, puede pasar de 1 s y acabar en MusicBrainz.
- **La descarga puede ser lenta:** 0,4 MB/s hoy desde la máquina de desarrollo, que serían más de 5 h. No se sabe a qué velocidad baja un ejecutor de GitHub.

## What Changes

- **Recarga semanal en GitHub Actions:** baja el último volcado sin guardarlo en disco, comprueba su suma, arma el índice en una base temporal y lo evalúa.
- **Solo publica si está bien:** suma correcta, filas esperadas y aciertos mínimos. Si algo falla, producción sigue con el índice anterior.
- **Envío de las tablas terminadas** a la base de producción, que arma los índices y cambia de una vez, como hoy.
- **Modo de prueba** que hace todo menos publicar. Sirve para medir tiempo y disco en GitHub antes de contratar nada.
- **Antigüedad vigilada:** una métrica con la fecha del volcado en servicio y dos alertas, índice viejo y búsquedas que no llegan a tiempo.
- **Plan de despliegue al día:** pasos, permisos mínimos y costo.

### Costo estimado en producción

| Concepto | Al mes |
| --- | --- |
| Almacenamiento en Neon: 3,2 GB a 0,35 USD | 1,1 USD |
| Historial de restauración de cada recarga: unos 4 GB a 0,20 USD | 0,8 USD |
| Cómputo de la recarga: cerca de media hora por semana con 1 CU | 0,2 USD |
| GitHub Actions | 0 USD |
| **Fijo** | **cerca de 2 USD** |

**Lo que puede subirlo es la memoria.** El plan ya prevé que Neon crezca solo de 0,25 a 1 CU. Si las búsquedas lo mantuvieran siempre en 0,5 CU serían unos 19 USD
más; en 1 CU, unos 58. Eso solo se sabrá midiendo en Neon, y por eso activarlo es un paso aparte del primer despliegue, con vuelta atrás quitando una variable.

### Non-Goals

- Contratar o configurar Neon, Railway o los secretos: nada de producción existe todavía. Este cambio deja el trabajo listo y probado.
- Actualizar el índice entre volcados: la replicación horaria de MusicBrainz no permite uso comercial.
- Canciones, y mejorar las erratas.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `musicbrainz-search-index`: recarga programada, comprobación de calidad antes de publicar, publicación en otra base y antigüedad vigilada.

## Impact

- **Código:** `scripts/mb-index/` (lectura directa de la descarga, evaluación previa, publicación en otra base), `src/db/mb-index.ts` o un módulo vecino para la
  antigüedad, `src/lib/metrics`.
- **CI:** un flujo nuevo, `.github/workflows/mb-index.yml`, aparte del de cada push.
- **Datos:** sin migraciones. La base principal no cambia.
- **Documentos:** ADR nuevo, `musicbrainz-local-index.md`, `catalog-scripts.md`, `deployment.md`, `observability.md` y sus alertas.
- **Dependencias:** ninguna nueva.
