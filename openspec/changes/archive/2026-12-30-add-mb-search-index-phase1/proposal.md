## Why

La búsqueda de artistas y discos espera su turno en la cola de MusicBrainz: una petición cada 1,1 s para toda la instalación (ADR 0067). Más
instancias no la aceleran, el tope de 4 s (ADR 0096) solo limita el daño y la API en vivo exige un plan pagado para uso comercial. El estudio del
2026-12-28 (`docs/03-data/musicbrainz-local-index.md`) midió un índice propio desde el volcado CC0: 1,87 GB, p95 de unos 50 ms, empate con
MusicBrainz en artistas y 27 aciertos de 29 en discos, frente a 7 de la API.

Esta es la Fase 1 de tres: **construir el índice y su consulta, y probar su calidad**. La app todavía no lo usa.

## What Changes

- **Base aparte para el índice**, con su propia variable `MB_INDEX_DATABASE_URL`. Sin ella todo sigue como hoy.
- **Script de carga** `scripts/mb-index/`: comprueba el volcado, lee solo las tablas necesarias del `.tar.bz2` sin extraerlo a disco, arma el índice en
  un esquema nuevo y lo pone en servicio de una vez. Si algo falla, sigue el índice anterior.
- **Consulta por etapas** `src/services/musicbrainz-index/`: exacta, contiene y, solo si no hay nada, parecido (erratas). Devuelve artistas y discos con
  la misma forma que hoy entrega la API de MusicBrainz, para que la Fase 2 cambie el origen sin rehacer la búsqueda.
- **Señal de orden corregida**: hoy contar ediciones favorece al K-pop.
- **Evaluación repetible**: las consultas del estudio quedan versionadas con su respuesta esperada, y un script mide aciertos y tiempos.

### Fases siguientes

- **Fase 2 — uso en la búsqueda:** Artistas y Álbumes consultan el índice en vez de la API. MusicBrainz queda para cuando el índice no encuentra nada, no
  está disponible o el filtro pedido no está en él. Se repiten las pruebas de carga.
- **Fase 3 — operación:** recarga semanal, medida de antigüedad con su alerta, y costo y pasos en el plan de despliegue.

### Non-Goals

- Canciones: 41,6 millones de grabaciones multiplicarían el tamaño por diez. Siguen en MusicBrainz.
- Fichas completas (discografía, créditos, ediciones): siguen llegando bajo demanda.
- Usar `mbdump-derived` o la replicación horaria: su licencia no permite uso comercial.
- Cambiar la búsqueda, sus textos o sus contratos en esta fase.

## Capabilities

### New Capabilities

- `musicbrainz-search-index`: índice local de artistas y discos de MusicBrainz: su origen y licencia, carga, consulta, orden y evaluación.

### Modified Capabilities

Ninguna en esta fase. La Fase 2 modificará `catalog-search`.

## Impact

- **Código nuevo:** `scripts/mb-index/`, `src/db/mb-index.ts`, `src/services/musicbrainz-index/`. No se toca `src/services/catalog/search/`.
- **Base principal:** sin migraciones. El esquema del índice vive en su propio SQL y se crea en la base aparte.
- **Dependencias npm:** ninguna. La descompresión usa `tar` y `bzip2` (o `lbzip2`) del sistema.
- **Documentos:** ADR nuevo, `musicbrainz-local-index.md`, `sql-model.md`, `catalog-scripts.md`, `data-licensing.md` y `.env.example`.
- **Descarga:** el volcado pesa 7,9 GB y el del estudio se borró; hay que bajarlo otra vez para la carga real.
