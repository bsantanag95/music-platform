## Context

Fases 1–2 (ADR 0082, 0083): `duel` + `duel_vote`, cuadros (`user_list.kind = 'bracket'`) agrupados en `tournament`, página del
torneo con «tiene página» = al menos un cuadro público visible. Compartir: objetivos por `kind` + `ref`, cargados como anónimo;
la hoja diferida (`LazyShareSheet`) pide el objetivo desde un componente cliente.

## Goals / Non-Goals

**Goals:** un lugar para jugar, entrada desde Inicio, la pieza "Mi voto" y cerrar T9.

**Non-Goals:** notificaciones y actividad de torneos (§7), jornadas, grupos, ligas, modo en vivo y video.

## Decisions

### D1. Hub "Jugar" como página servidor, sin API nueva

`/<locale>/play` lee con servicios del servidor (`src/services/play/hub.ts`), como Explorar. Cuatro estantes con tope fijo (12):
torneos con página por `plays` y luego más recientes; duelos por votos de los últimos 7 días, completados con los más votados de
siempre; tier lists y Tops públicos (mismas condiciones que `publicListBaseConditions`, sin bloqueos con quien mira) por
actualización. Cada estante vacío se omite; si todos lo están, un estado vacío con los accesos de creación.

Alternativa descartada: pestañas con API paginada. Con el volumen actual alcanza un estante por tipo; la paginación llega con
ligas y jornadas.

### D2. Duelo destacado sin cuenta = `DuelCard` existente

Inicio sin sesión monta el mismo `DuelCard` del duelo con `authenticated=false`: tocar un lado muestra la invitación con la
intención `duelo=<id>:<lado>` (T5, ADR 0082). El duelo destacado es el más votado de la última semana, si no el más votado de
siempre; sin duelos, sin sección. No se agrega voto anónimo: T5 sigue adoptada.

### D3. "Para jugar" con sesión

Dos columnas: hasta 3 duelos populares sin voto de quien mira (excluye los que votó) y hasta 4 cuadros públicos de cuentas que
sigue (aceptadas), recientes, que no sean de un torneo que ya jugó. Una consulta por columna.

### D4. "Mi voto" como variante del objetivo `duel`

`ref = <duelId>.<a|b>`. El cargador del duelo acepta el sufijo: marca ese lado como elegido, cambia el título ("Mi voto: X")
y suma el formato Publicación. La imagen no lleva quién vota ni el reparto, así que sigue en la caché inmutable del duelo y
no revela nada: cualquiera puede generar la de cualquier lado, como una frase. El enlace canónico es la página del duelo. El
evento de compartir guarda `kind = 'duel'` con esa referencia (ya cabe: texto 1–200).

Alternativa descartada: imagen personal (`personal=1`, `OWN_SHARE_KINDS`). Obliga a sesión para ver la imagen y no aporta nada
que proteger.

### D4b. "Enfrenta dos" lleva a la búsqueda

`/duels/new` exige un lado fijo (`?a=<tipo>:<id>`, fase 1): el duelo nace desde «Enfrentar con…» en una entidad. El hub no
duplica ese selector; su acceso lleva a la búsqueda con la indicación.

### D5. Navegación

"Jugar" entra en la barra general entre Listas y Comunidad; no reemplaza nada. T9 queda resuelta como hub.

## Risks / Trade-offs

- [Duelos populares con un conteo por consulta] → `duel_vote` tiene PK `(duel_id, user_id)`; se agrupa por `duel_id` con filtro
  de fecha. Tabla chica hoy; si crece, un índice por `created_at` en una migración aparte.
- [Una imagen "Mi voto" falsa de otro lado] → no dice quién vota; es lo mismo que escribir "voto por X".
