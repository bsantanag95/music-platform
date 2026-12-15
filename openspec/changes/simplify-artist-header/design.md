## Context

Propuesta B de `mockups/artist-header-2026-12/`, elegida entre tres (A: cifras apiladas; C: ficha lateral).

## Decisions

- **Menú «⋯» como desplegable, no `role="menu"`.** Sus entradas son los botones que ya abren cada diálogo. El panel se oculta
  con `hidden` en vez de desmontarse, así los diálogos (que van en un portal) sobreviven al cierre; antes de cerrar, el foco
  vuelve al botón «⋯» para que el diálogo lo restaure ahí.
- **El error de «Volver a la foto automática» se muestra en un diálogo**, porque el panel ya está cerrado cuando llega.
- **La nota pública de correcciones (ADR 0072) no entra en el menú:** es información visible con su fuente. Solo el acceso
  para corregir va en el menú. `correctionNotice` se reutiliza con `canCurate: false`; álbum y canción no cambian.
- **El nombre sigue primero en el DOM** y la línea de tipo, origen y periodo se sube con `order-first`.
- **Iconos solo donde se pidió:** `ShareButton` suma la variante `icon`; el resto de páginas conserva el texto.

## Risks / Trade-offs

- Un icono dice menos que un texto → cada uno lleva nombre accesible y `title`.
- Integrantes y premios quedan a un clic más → sus pestañas siguen visibles bajo la portada.
