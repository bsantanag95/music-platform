## Why

Desde `add-bracket-default-audience` un cuadro nace con la audiencia por defecto de quien lo arma: con «Todos», es público desde el primer
cruce y la página deja cambiarlo; con «Solo yo», no hay forma de abrirlo a los seguidores hasta terminarlo. La regla de D10 (`redesign-bracket-play`)
«antes de completarse no se ofrece publicar» quedó asimétrica.

## What Changes

- **«Quién lo ve» siempre** en la página de juego de un cuadro propio (no oficial), también privado y sin terminar, con el mismo «Guardar»
  explícito. Decisión del 2026-12-24.
- **Compartir sigue solo al completarlo**: la imagen necesita un campeón y compartir no cambia la audiencia.
- La frase de audiencia de la cabecera (solo para el privado) desaparece: ya la dice «Quién lo ve».

## Capabilities

### New Capabilities

### Modified Capabilities

- `bracket-laminas`: el requisito «Compartir y elegir quién ve el cuadro».

## Impact

- `src/components/laminas/BracketWorkspace.tsx` y su test. Sin cambios de datos ni de API (`PATCH` de audiencia ya existe).
- Ayuda (`messages/{es,en}/info.json`) si describe cuándo se publica un cuadro; `docs/05-features/tournaments.md`.
