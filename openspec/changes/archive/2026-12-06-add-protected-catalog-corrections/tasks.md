## 1. Base de datos y reglas

- [x] 1.1 Módulo puro `src/lib/catalog-corrections.ts`: fichas, campos, columnas, validación y normalización de cada valor, y estado de revisión (vigente, coincide, cambió), con tests unitarios y de propiedades
- [x] 1.2 Migración nueva (comprobar el número libre): tabla `catalog_correction`, `corrected_fields` en artista, disco y canción, función y triggers de protección, trigger que mantiene la marca, `corrected_here` en los reportes y acciones nuevas en el registro (con `recording_id`)
- [x] 1.3 Espejo en `src/db/schema.ts`, `docs/03-data/sql-model.md` y un test que compare los campos del módulo puro con la migración
- [x] 1.4 Aplicar la migración solo a un clon desechable y apuntar allí el `.env` del worktree

## 2. Servicio

- [x] 2.1 Aplicar una corrección en una transacción corta con el candado de la entidad (primera vez y recorrección), con su registro
- [x] 2.2 Quitar y mantener una corrección, y listar con el estado de revisión (sin N+1)
- [x] 2.3 Cierre del reporte como `corrected_here` al aplicar con `reportId`, con su aviso; el cierre genérico no lo admite
- [x] 2.4 Rechazar fichas no corregibles (sin MBID, disco manual, "Various Artists") y valores sin cambios
- [x] 2.5 Smoke test `scripts/smoke-test-catalog-corrections.ts` con `runSmoke`, agregado a la lista del CI: discografía, ficha, upsert de artista, ingesta de edición, fecha canónica y actualización forzada no pisan una corrección; quitar y mantener

## 3. Sincronización y búsqueda

- [x] 3.1 El resumen de la actualización forzada compara lo guardado antes y después
- [x] 3.2 Revisar búsquedas y sugerencias (canciones, álbumes y artistas) para que usen el valor guardado cuando la ficha existe, con tests

## 4. API

- [x] 4.1 Esquemas Zod en `src/lib/api/schemas/` y funciones cliente
- [x] 4.2 Rutas de `/api/curation/corrections` con `catalog.curate`, `readJsonBody` y tests
- [x] 4.3 Códigos de error nuevos; `docs/04-api/contracts.md` y `errors.md`

## 5. Interfaz

- [x] 5.1 Página `/curation/corrections/{type}/{id}`: valores, lo visto en la fuente, formulario por campo, aviso de "primero la fuente" y actualizar
- [x] 5.2 Sección de correcciones en `/curation` con las que requieren atención primero, quitar y mantener
- [x] 5.3 Entradas desde la ficha (artista, álbum y canción) y desde un reporte con dato corregible
- [x] 5.4 `CorrectionNotice` en las cabeceras de artista, álbum y canción, sin consultas extra cuando no hay correcciones
- [x] 5.5 Textos es/en, resultado `corrected_here` en reportes y avisos, y `pnpm run i18n:client-messages`

## 6. Documentación

- [x] 6.1 ADR nuevo (correcciones locales protegidas en la base), reglas de negocio y modelo de dominio
- [x] 6.2 `docs/05-features/catalog-reports.md` (cuándo corregir aquí, límites conocidos) y smoke tests en `docs/06-operations/smoke-tests.md`
- [x] 6.3 Ayuda y Fuentes de datos en es/en con su fecha en `src/lib/info-pages.ts`; revisar si Privacidad o Términos afirman algo afectado

## 7. Verificación

- [x] 7.1 Smoke tests contra un clon desechable: el nuevo, más `routes`, `discography-cache` y `community-concerts` si aplica
- [x] 7.2 Recorrido en el navegador contra el clon: corregir cada tipo de ficha, línea pública, reporte, revisión y quitar; es/en y móvil
- [x] 7.3 `pnpm run verify -- --full` sobre el árbol final
