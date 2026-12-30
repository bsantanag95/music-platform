## Why

La Fase 1 puso el catálogo primero en `/explore`, pero debajo la portada se sigue repitiendo. Medido el 2026-12-29 en la base de prueba:

- Los **diez** discos de «Mejor valorados» son los mismos diez de «Popular ahora», y nueve son de Mötley Crüe.
- **Cinco de las ocho** colecciones automáticas vigentes repiten una sección de la misma página: novedades, próximos, mejor valorados, popular y premios.
- Las novedades llevan todas el sello «Publicado», que no distingue nada, y cada columna ofrece a la vez «Ver N más» y «Ver todo».

Esta es la Fase 2 de tres de la propuesta **B · Cruce** (`mockups/explore-reorder-2026-12/b-cruce.html`): que cada sección diga algo que las otras no dicen.

## What Changes

- **Una sección de la comunidad:** «Popular ahora» y «Mejor valorados» pasan a ser «Lo que mueve a la comunidad», con cuatro pestañas: Álbumes, Artistas,
  Canciones y Mejor valorados.
- **Un disco por artista** en las pestañas Álbumes y Mejor valorados. Con pocos datos, Álbumes amplía su período y Mejor valorados se oculta.
- **Colecciones sin repeticiones:** la portada deja fuera las cinco plantillas cuya regla ya tiene sección propia. Siguen en `/explore/collections` y en
  Inicio, y la consola dice por qué no salen en la portada.
- **Lanzamientos más corto:** cuatro filas por parte, con «Ver todo» como única salida y sin el sello «Publicado».
- **Premios y Salones de la Fama en una sección** de dos partes.
- **Textos:** la familia de colecciones «Más valorados» pasa a «Rankings», porque incluye lo popular; «este mes» pasa a «los últimos 30 días», que es lo que
  se mide; la pestaña del navegador dice «Explorar».
- La portada queda en **seis secciones**, y la barra «En esta página», en seis entradas. Las direcciones guardadas a las secciones anteriores siguen funcionando.

## Goals

- Que ningún ranking de la portada muestre dos discos del mismo artista.
- Que ninguna colección de la portada tenga la misma regla que otra sección.
- Que no se pierda ningún destino: todo lo que sale de la portada sigue a un enlace.

## Non-Goals

- La página «Todos los géneros, de la A a la Z» y la cabecera de la vista de familia: **Fase 3**.
- Limitar artistas en el orden «Populares» de los listados, en las colecciones generadas, en Inicio o en el onboarding: son otras superficies.
- Limitar a una canción por artista.
- Crear colecciones nuevas para llenar el mosaico, o cambiar cuándo y cómo se generan las actuales.
- Cambiar los pesos y las ventanas de la popularidad (ADR 0041).

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `album-discovery`: seis secciones, sección de la comunidad con cuatro pestañas, colecciones que no se repiten, Lanzamientos corto, Premios con Salones y barra de secciones.
- `popularity`: un disco por artista en los álbumes de «ahora» y nombre de la ventana de 30 días.
- `explore-featured-management`: estado propio para las colecciones que no salen en la portada por tener su sección, y tope real de seis.
- `explore-day-zero-templates`: cuántas de las seis colecciones del día 0 muestra la portada.
- `community-rating-format`: el selector Estrellas / 1–100 vive en la pestaña Mejor valorados.
- `album-quick-actions`: el menú «…» en las pestañas de álbumes de la sección de la comunidad.

## Impact

- **Código:** `explore/page.tsx`; `src/services/discovery/` (`popularity.ts`, `discovery.ts`, `featured.ts`, `constants.ts`, registro de plantillas);
  `src/components/discovery/` (`PopularNow`, `PopularTabs`, `PopularTop`, `ReleaseTimetable`); `src/components/awards/` (una sección en lugar de dos);
  `src/components/admin/FeaturedPanel.tsx` y su esquema en `src/lib/api/schemas/editorial.ts`.
- **API:** el estado de una destacada en la consola suma un valor (`own_section`). Es interna de la consola; `docs/04-api/contracts.md` enumera los estados y se actualiza.
- **Textos:** `messages/{es,en}/{catalog,common,awards,info}.json`. **Fuentes de datos** nombra «Popular ahora» como ejemplo de ranking: cambia el nombre
  y la fecha de la página.
- **Documentos:** un ADR nuevo que matiza los ADR 0038 y 0041; `docs/05-features/explore.md`, `docs/01-domain/business-rules.md` y `feature-map.md` si cambia un flujo.
- **Sin** migraciones, dependencias, cookies ni datos personales.
