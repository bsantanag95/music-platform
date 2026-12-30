# music-platform — Documentación

Nombre de trabajo provisional del proyecto: **music-platform** (puede cambiar sin costo estructural — nada del código ni de la arquitectura depende de este nombre).

Este directorio es la fuente de verdad técnica y de producto del proyecto. Se prioriza mantenerlo corto y actualizado por encima de tenerlo completo — un documento desactualizado es peor que no tenerlo.

## Índice y fuente de verdad

| Documento | Responde a | Estado |
|---|---|---|
| `00-product/product-overview.md` | Qué es la plataforma y todo lo que hace hoy, en una sola lectura, con enlaces al detalle | ✅ |
| `00-product/vision.md` | Filosofía, público objetivo, diferenciación, qué NO hará el producto | ✅ |
| `00-product/product_philosophy.md` | Tesis central (el rating como identidad, no veredicto), pilares y principios de diseño, decisiones de UX resueltas | ✅ |
| `00-product/content-hierarchy.md` | El álbum como unidad cultural central: Modelo C (el rol se asigna a la acción, no a la entidad), modelo de cuatro capas, separación obra ↔ consumo, decisiones Q1–Q7 | ✅ Implementada (dirección `redefine-content-hierarchy`) |
| `00-product/prd.md` | Problema, propuesta de valor, MVP, métricas de éxito | ✅ |
| `00-product/roadmap.md` | Fases de construcción, de la 0 a la 6, más el replanteo transversal `redefine-content-hierarchy` (Fase 5.5) | ✅ |
| `01-domain/domain-model.md` | Entidades del negocio y sus relaciones (sin SQL) | ✅ |
| `01-domain/business-rules.md` | Reglas de negocio explícitas (remaster, rating dual, etc.) | ✅ |
| `02-architecture/architecture.md` | Frontend → API → servicios → base de datos → servicios externos | ✅ |
| `02-architecture/conventions.md` | Convenciones de nombres, formatos, estilo | ✅ |
| `02-architecture/auth.md` | Diseño operativo de autenticación local, sesiones e identidades externas | ✅ Autenticación local, Google OAuth, recuperación de contraseña y verificación de email implementados |
| `02-architecture/adr/` | Registro de decisiones de arquitectura, una por archivo (0001-pwa-vs-nativa, 0002-postgresql-vs-nosql, 0003-uuid-vs-autoincremental, 0004-modelo-credit-colaboraciones, 0005-orm-drizzle-migraciones-sql, 0006-rest-vs-trpc, 0007-i18n-next-intl, 0008-auth-sesiones-y-hash-contrasena, 0009-borrado-fisico-rating-comment, 0010-identidades-externas-y-proveedores-oauth, 0011-idempotencia-y-concurrencia-en-ingestion-del-catalogo, 0012-roles-moderacion-y-suspension-social, 0013-rol-editorial-y-autoria-de-listas, 0014-recuperacion-contrasena-y-transporte-email, 0015-verificacion-de-email, 0016-vinculacion-explicita-de-google-y-autenticacion-reciente, 0017-imagenes-propias-y-storage, 0045-notificaciones-in-app-materializadas, 0046-avisos-de-lanzamientos-e-hitos, 0047-resumen-semanal-por-email, 0048-textos-del-cliente-por-ruta, 0049-imagenes-para-compartir-y-mosaicos-de-caratulas, 0050-valoracion-compartida-e-imagen-privada, 0051-caratulas-en-laminas-de-autor, 0064-reportes-de-datos-y-curacion-desde-la-fuente, 0065-backpressure-en-las-colas-salientes, 0066-discos-cargados-a-mano, 0067-limites-compartidos-entre-instancias, 0068-busqueda-sin-loading-de-ruta, 0069-drenaje-ante-sigterm, 0070-foto-de-artista-elegida-desde-commons, 0071-observabilidad-sin-proveedor, 0072-correcciones-locales-protegidas-en-la-base, 0073-contratos-de-api-verificados-en-las-pruebas, 0074-pruebas-de-tolerancia-a-fallos, 0075-turbopack-en-desarrollo-y-fuentes-de-tailwind, 0076-intencion-de-comentar-al-autenticarse, 0077-respuestas-en-comentarios-de-album-y-cancion, 0078-esquemas-de-respuesta-cargados-al-llamar, 0079-intencion-de-tier-de-artista-al-autenticarse, 0080-videos-de-concierto-como-discos-y-enlaces-de-donde-verlo, 0081-bandas-no-lineales-del-puntaje-detallado) | ✅ |
| `02-architecture/data-classification.md` | Clasificación de los datos por perdibilidad/reconstruibilidad: fuente de verdad propia, espejo de MusicBrainz, derivada, efímera | ✅ |
| `02-architecture/i18n.md` | Arquitectura de internacionalización: next-intl, segmento `[locale]`, catálogos de mensajes, reglas de traducción | ✅ Implementada |
| `02-architecture/code-walkthrough.md` | Explicación archivo por archivo del código de las Fases 1 y 2, y el flujo de una búsqueda | ✅ |
| `02-architecture/frontend-plan/` | Plan de implementación del frontend (Fase 3): análisis de backend, arquitectura de frontend, etapas, buenas prácticas y riesgos — ver su propio índice en `frontend-plan/README.md` | 🟢 Fase 3 completa, lista para revisión con usuarios |
| `03-data/sql-model.md` | Esquema SQL narrado: propósito y relaciones de cada tabla | ✅ |
| `03-data/data-licensing.md` | Licencias de MusicBrainz y Cover Art Archive, y sus implicancias | ✅ |
| `03-data/musicbrainz-local-index.md` | Índice local de artistas y discos desde el volcado CC0 de MusicBrainz (ADR 0105 y 0106): qué hay, aciertos y tiempos medidos, y el estudio previo | 🟡 Fase 2 de 3: Artistas y Álbumes lo usan si está configurado; falta la recarga programada |
| `04-api/contracts.md` | Contrato real de los endpoints REST de catálogo, auth y funciones sociales | ✅ |
| `04-api/errors.md` | Convención de errores de la API — código `code` machine-readable | ✅ Implementada |
| `05-features/` | Especificaciones de producto por feature (catálogo, valoraciones, diario de escucha, listas, feed, notificaciones) — ver su propio índice en `05-features/README.md` | 🟡 Fases 3 y 4 implementadas; Fase 5: privacidad, seguimiento, diario, favoritos y listas, feed v1 y notificaciones in-app (Fases 1 y 2) implementados; scrobbling pendiente · 🟢 `sharing.md` (Compartir y Láminas): bloque A en curso (`add-share-foundation` implementado) |
| `05-features/info-pages.md` | Páginas informativas y legales (Acerca de, Fuentes de datos, Ayuda, Directrices, Términos, Privacidad, Cookies): estructura, contenido, regla de mantenimiento y puntos pendientes de decisión humana (ADR 0060) | ✅ Implementado; Términos/Privacidad/Cookies pendientes de revisión legal |
| `06-operations/verification.md` | Verificación de cambios: skill `verify`, `pnpm run verify`, hook `Stop`, `REVIEW.md`, sello y gate de commit (ADR 0062) | ✅ Implementado (verify, hook, REVIEW.md, sello, E2E, smoke tests en CI, tests de propiedades); pendiente: reparar o podar 4 smoke tests y pasar el gate a `enforce` |
| `06-operations/testing-strategy.md` | Estrategia de testing: estado por tipo (unit, integración, E2E, contratos, chaos, carga, estrés, pico, resistencia), plan en fases y herramientas (auditoría 2026-12-06) | ✅ Fases 1 (contratos + E2E bloqueante), 2 (tolerancia a fallos) y 3 (carga con k6, línea base 2026-12-24) |
| `06-operations/contract-testing.md` | Pruebas de contrato: manifiesto cliente↔servidor generado de las llamadas `apiFetch`, validación de cada respuesta en tests de rutas y E2E, `sampleOf` para fixtures, contratos de proveedor (MusicBrainz, Wikimedia, ListenBrainz) y comprobación en vivo (ADR 0073) | ✅ Implementado |
| `06-operations/access-matrix.md` | Permisos de la API: las seis clases de acceso, cómo clasificar una ruta nueva y qué comprueban el test estático y el smoke test con dos cuentas | ✅ (2026-12-29) |
| `06-operations/accessibility.md` | Accesibilidad: qué páginas y menús revisa axe, qué no detecta y las reglas de color, nombres, zonas táctiles y encabezados al escribir una pantalla | ✅ (2026-12-30) |
| `06-operations/load-testing.md` | Pruebas de carga con k6: base dedicada `…loadtest…` y catálogo sintético, escenarios smoke/load/stress/spike/soak, qué guarda cada corrida, línea base 2026-12-24 con sus hallazgos, pool de Postgres, tope de espera de la búsqueda (ADR 0096) línea base con pool 20 y `soak`, `stress` y `spike` (qué se agota primero) y umbrales de tiempo por grupo (ADR 0095) | ✅ Implementado |
| `06-operations/maintenance.md` | Job de mantenimiento (`pnpm run db:maintenance`): sesiones, tokens y alias vencidos, retención de notificaciones en todas las bandejas y de la medición de compartir | ✅ Implementado; falta programarlo en un servidor |
| `06-operations/observability.md` | Observabilidad: registro estructurado, `requestId`, captura de errores, métricas Prometheus (`/api/metrics`), reglas de alerta (`observability-alerts.yml`), uptime, base de datos y herramientas recomendadas (ADR 0071) | ✅ Instrumentación implementada; pendiente al desplegar: colector de logs, métricas, alertas, uptime y servicio de errores |
| `06-operations/frontend-performance.md` | Rendimiento del frontend: cómo se miden Core Web Vitals y el JavaScript por ruta, resultados de la auditoría de 2026-12-04, esquemas por dominio y zod fuera del layout (2026-12-05), cambios y decisiones (sin AVIF) | ✅ Auditoría aplicada; pendiente: volver a medir el TBT y el CLS del perfil vacío |
| `06-operations/code-quality.md` | Calidad del código: auditoría de 2026-12-15 (código muerto, duplicación, complejidad, tipado, recursos, errores), qué se corrigió, qué se dejó a propósito y cómo repetir las mediciones | ✅ Auditoría aplicada |
| `06-operations/dev-server.md` | Servidor de desarrollo: por qué navegar en local era lento (Tailwind recorriendo `openspec/` y `docs/`, webpack, rutas sin idioma que renderizaban la app), mediciones y cambios (ADR 0075) | ✅ Implementado; pendiente: respuesta inmediata al hacer clic |
| `06-operations/slow-queries.md` | Límites de tiempo por conexión (`statement_timeout`, `lock_timeout`) y cómo encontrar las consultas lentas (`log_min_duration_statement`, `pg_stat_statements`, `pnpm run db:slow-queries`) | ✅ Límites y script implementados; registro y extensión pendientes de activar en un servidor |
| `06-operations/security.md` | Seguridad de la aplicación: dependencias (`pnpm audit` en CI, Dependabot, overrides), headers de seguridad, tope de tamaño de los cuerpos, y la auditoría de 2026-12-03 con lo pendiente | ✅ Prioridades crítica y alta implementadas; media y baja pendientes |
| `06-operations/deployment.md` | Plan del primer despliegue a producción: Railway (web + cron), Neon (Postgres con PITR), R2 y Resend; costo estimado del primer mes, variables de entorno, pasos, carga inicial, trabajos programados, páginas legales a actualizar y vuelta atrás | 📝 Plan (2026-12-24); nada configurado todavía |
| `06-operations/backup-restore.md` | Operación de backup y restore de la base de datos local, con simulacro de restauración repetible (`pnpm run db:restore-drill`; item A.7 del checklist de infraestructura) | ✅ Backup nocturno + simulacro que compara todo (2026-12-30); PITR diferido |
| `06-operations/migrations.md` | Migraciones sobre una base con datos: simulacro repetible (`pnpm run db:migration-drill`), límite de espera y cómo escribir las que tocan filas |

## Regla de mantenimiento

- No se modifica un documento importante sin revisar el impacto en los demás.
- Las decisiones de arquitectura relevantes se registran como ADR individual en `02-architecture/adr/`, no se sobreescribe el razonamiento anterior.
- Este `README.md` se actualiza cada vez que se agrega o cambia de estado un documento.
