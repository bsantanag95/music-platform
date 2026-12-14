# Features — índice

Especificaciones de producto por feature: qué hace, en qué estados, qué casos límite
tiene. Distinto de `02-architecture/frontend-plan/`, que documenta *cómo* se construye
un feature concreto (la Fase 3 hoy) — acá vive el *qué*, independiente de la
implementación.

> El modelo conceptual del que derivan varios de estos specs (el álbum como unidad
> cultural, el modelo de cuatro capas, la separación obra ↔ consumo) vive en
> [`../00-product/content-hierarchy.md`](../00-product/content-hierarchy.md).

| Documento | Fase | Estado |
|---|---|---|
| [`phase-5-design.md`](./phase-5-design.md) | 5 | 🟢 Diseño maestro: pasos 1–6 implementados, scrobbling pendiente |
| [`catalog-browsing.md`](./catalog-browsing.md) | 3 | ✅ Especificado, backend listo |
| [`catalog-reports.md`](./catalog-reports.md) | add-catalog-data-reports | 🟢 Fase 1: reportar datos, cola de curación y actualización desde la fuente (ADR 0064); Fase 2: discos cargados a mano y vinculación con MusicBrainz (ADR 0066); Fase 3a: sugerencias de foto por enlace a Commons (ADR 0070); fotos propias y correcciones locales pendientes |
| [`concert-videos.md`](./concert-videos.md) | add-concert-videos-phase1 | 🟢 Etapa 0: discos que son videos de concierto, marca en la discografía y «Dónde verlo» con enlaces oficiales y sugerencias por la comunidad (ADR 0080); alojamiento de contenido fuera de alcance |
| [`error-reporting.md`](./error-reporting.md) | add-error-report-link | 🟢 Fase 1: la pantalla de error muestra el código de referencia y permite copiar el aviso o enviarlo por correo; captura automática pendiente |
| [`ratings-and-reviews.md`](./ratings-and-reviews.md) | 4 | ✅ Implementado y validado |
| [`listening-diary-and-ratings.md`](./listening-diary-and-ratings.md) | 4-5 (redefine-content-hierarchy Fase 3) | ✅ Implementado (`deepen-listening-diary`: audiencia por intención, "Registrar escucha", cronología por mes) |
| [`genres.md`](./genres.md) | add-genre-taxonomy + show-genres | ✅ Implementado (chips en artista/álbum/canción, página `/genre/<slug>`, selector de géneros del perfil, declarado frente a real) |
| [`explore.md`](./explore.md) | redefine-content-hierarchy Fase 1 | ✅ Implementado (`add-album-discovery`: `/explore` con colecciones editoriales, novedades, décadas, géneros, mejor valorados, más reseñados; feature flag `EXPLORE_ENABLED`) |
| [`lists-and-favorites.md`](./lists-and-favorites.md) | 5 | ✅ Implementado (`add-favorites-and-lists`; sección `/me/lists` en `rework-lists-section`; detalle con 3 vistas (Vitrina, Lomos y Lista desde `redesign-collection-vitrina-phase3`) + gestión interna de ítems + vista de lectura ajena en `rework-list-detail`; sección `/me/favorites` como muro por tipo con filtros y gestión de audiencia en lote en `rework-favorites-section`; superficie pública `/lists` con Destacadas/Populares/De seguidos/Recientes + conteo de guardados público en `add-community-lists-surface`) · ⏳ listas seguidas en el feed → `add-followed-lists-to-feed` |
| [`physical-collection.md`](./physical-collection.md) | 5 | ✅ Implementado (`add-physical-collection`; estantería `/me/collection` con 3 modos de vista + toolbar de búsqueda/orden/agrupación + edición en línea + cambio de audiencia en lote + vista de lectura ajena en `rework-collection-section`; wishlist privada paralela — sección "En tu búsqueda" desde `redesign-collection-vitrina-phase2`, bifurcación "La tengo"/"La quiero" en la página de álbum, alta rápida desde `AlbumCard` — en `add-collection-wishlist`) |
| [`my-concerts.md`](./my-concerts.md) | biblioteca personal | ✅ Implementado (`add-my-concerts`: fila En vivo en el panel del artista, `/me/concerts` por año, riel y página en el perfil, audiencia por defecto y exportación; ADR 0056) · 🟢 conciertos compartidos en 3 fases, Fase 1 implementada (`add-shared-concerts-phase1`: pestaña Conciertos del artista con eventos de MusicBrainz, página del concierto, "Estuve ahí"; ADR 0057) · Fase 2 implementada (`add-shared-concerts-phase2`: conciertos de la comunidad por confirmar, confirmación por 3 personas o setlist, duplicados, reportes y fusión; ADR 0058) · Fase 3 implementada (`add-shared-concerts-phase3`: sugerencias de enlace, desvincular, giras y festivales de MusicBrainz, enlace de alta en MusicBrainz; ADR 0059) |
| [`activity-feed.md`](./activity-feed.md) | 5 · redefine-content-hierarchy Fase 2 | ✅ Implementado (12 fuentes —colección, wishlist y Caminos desde `expand-feed-coverage`— + jerarquía de 4 tiers + glifo por tipo + enlace al artista acreditado, puntaje detallado, fila fusionada de opinión, pico de rotación, barrido de álbum, convergencia de red; la franja de eventos ambiente se retiró; superficie pública `/activity` con Recientes / De la gente que seguís / Tu actividad en pestañas, `add-community-activity-surface` + `add-feed-kind-differentiation` + `add-artist-follow-feed-entry` + `add-feed-artist-link` + `add-feed-album-sweep` + `widen-feed-album-grouping`) |
| [`home.md`](./home.md) | 5 · redefine-content-hierarchy | ✅ Implementado (`add-home-page`; reencuadre álbum-forward del landing anónimo en `reframe-anon-landing-album-forward`) |
| [`onboarding.md`](./onboarding.md) | redefine-content-hierarchy Fase 1 | ✅ Implementado (cambio `add-two-door-onboarding`: `/welcome` guiada en cuatro pasos — álbumes favoritos, artistas a seguir, primera escucha y Pendientes, con aviso de audiencia, progreso que sobrevive a recargar y resumen final; `improve-welcome-onboarding`, `redesign-welcome-flow`, `harden-welcome-flow` y `extend-welcome-steps`) |
| [`awards.md`](./awards.md) | actualidad | ✅ Implementado (`add-music-awards`: Grammy 2021–2025, niveles A y B, curaduría en `data/awards/` con resolución asistida y carga idempotente; páginas de ceremonia, historia de categoría e índice; sección en Explorar) · ⏳ insignias en fichas y ganadores históricos |
| [`notifications.md`](./notifications.md) | 5 · `add-notifications-core` | ✅ Fase 1 implementada (bandeja in-app: respuestas, seguidores, solicitudes y moderación; campana, página `/me/notifications`, preferencias y retención). ⏳ Fases 2 (hitos, lanzamientos) y 3 (email, Web Push) |
| [`sharing.md`](./sharing.md) | social · viralización | 🟢 Dirección aprobada (2026-11-04); bloque A en curso (`add-share-foundation` ✅: imagen del enlace, hoja de compartir y medición en catálogo y perfil): compartir acciones a redes (bloque A) y Láminas — gráfica de discografía, Top N, tier list — con un sistema visual común (bloque B); decisiones D1–D14 adoptadas como punto de partida, se repasan en cada cambio |
| [`tournaments.md`](./tournaments.md) | social · viralización | 💡 Propuesta (2026-12-09): torneos de votación (eliminación, grupos, ligas con ascenso y descenso) y enfrentamientos directos, solo con música del catálogo; cada duelo con página propia, comentarios y enlace para compartir, TikTok y X como canal principal. Documento de dirección: decisiones T1–T13, pendientes auditoría y mockups |
| [`feature-map.md`](./feature-map.md) | transversal · verificación | ✅ Flujos críticos (login, buscar y abrir álbum, valorar, añadir a lista, perfil) como rúbrica de `verify` y de los E2E de Playwright (`strengthen-verification-loop`, fase 2); lista los flujos que siguen solo manuales |
| [`info-pages.md`](./info-pages.md) | transversal | ✅ Implementado (`add-info-and-legal-pages`, ADR 0060): Acerca de, Fuentes de datos, Ayuda, Directrices, Términos, Privacidad y Cookies en es/en con una vista común; «Fuentes de datos» sale del pie; **regla de mantenimiento: quien cambie una funcionalidad que afecte estos textos los actualiza en el mismo cambio**; Términos, Privacidad y Cookies pendientes de revisión legal |
| [`user-profile.md`](./user-profile.md) | 5 · redefine-content-hierarchy Fase 1 | ✅ Implementado (identidad extendida, huella de gusto, álbumes favoritos + destacados/himno, "En rotación", "Reseñas", afinidad, exploración, estantes; orden vertical Q7) |

## Regla de esta carpeta

No se escribe un feature spec detallado más de una fase por delante de donde está el
proyecto — `lists-and-favorites.md` y `activity-feed.md` se quedan deliberadamente cortos
hasta que llegue su fase, para no tomar decisiones de diseño que todavía no hace falta
tomar y que podrían quedar obsoletas antes de implementarse.
