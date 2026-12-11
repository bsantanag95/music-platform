# ADR 0083 — Torneo como agregado de cuadros personales

## Estado

Aceptado (2026-12-11, `add-tournaments-phase2`).

## Contexto

- La fase 1 (ADR 0082) dejó el cuadro personal como Lámina de autor: cada persona juega sola, y sus elecciones no votan en
  `duel`. Quedó abierto cómo sumar las jugadas de varias personas.
- El bucle viral de `docs/05-features/tournaments.md` (§8) necesita que quien ve un cuadro compartido juegue **el mismo torneo**
  ("Arma la tuya") y que su jugada sume a un resultado de la comunidad (§5.2).
- Cada cuadro personal tiene cruces distintos a partir de la segunda ronda, así que no hay "un voto por cruce": hay
  preferencias por pares.
- "Resolver por mis notas" y "No conozco a ninguno" deciden cruces sin opinión del momento (§5.4: no cuentan como voto).

## Decisión

1. **El torneo es una tabla propia** (`tournament`, `tournament_entry`, migración 0114): un conjunto fijo de participantes con la
   siembra del cuadro que lo originó. Todo cuadro tiene torneo (`user_list.tournament_id`, `CHECK` con `kind = 'bracket'`) y una
   cuenta tiene a lo sumo un cuadro por torneo (`UNIQUE (owner_id, tournament_id)`). El cuadro original solo da el título
   (`origin_list_id`, `ON DELETE SET NULL`) mientras sea público y visible; el torneo no tiene texto propio que moderar.
   - Descartado: identificar el torneo por el conjunto de participantes. Dos personas que arman por separado "los discos de
     Radiohead" quedarían juntas sin elegirlo, y un disco nuevo en la discografía partiría el torneo. Un torneo nace de un
     cuadro y se comparte por invitación.
2. **Qué cuenta como voto**: cada elección hecha a mano (`bracket_pick.automatic = false`) es una preferencia "el ganador le
   ganó al otro participante de ese cruce", con la siembra de ese cuadro. Las automáticas no cuentan; las de la fase 1, de
   origen desconocido, se migran como automáticas (contar de más es peor que empezar en cero). Las preferencias **no se
   guardan**: se derivan de los cuadros al recalcular, así que un cuadro borrado, ocultado por moderación o de una cuenta
   desactivada deja de contar con solo filtrarlo. La audiencia no filtra: el voto es anónimo.
3. **Cuadro de la comunidad** (`src/lib/brackets/community.ts`, puro): con la siembra de origen, ronda por ronda; cada cruce
   lo gana, en orden, quien tiene más votos directos contra el otro, quien tiene más fuerza en un Bradley-Terry ajustado con
   todas las preferencias del torneo (algoritmo MM, con una victoria y una derrota virtuales por participante contra un rival
   de fuerza 1, iteraciones acotadas), quien tiene más nota media de la casa y, al final, la mejor siembra. Cada cruce dice sus
   votos directos y su criterio. Se muestra desde 3 jugadas (un cuadro con al menos una elección que cuenta).
   - Descartado: Elo secuencial. Depende del orden de las jugadas y no es determinista ante el mismo conjunto de preferencias.
4. **Recálculo sin perder cambios**: triggers suben `tournament.change_version` en la misma transacción que cambia lo que
   cuenta (elecciones, cuadro borrado, cambio de `moderation_status`, `deactivated_at` de la cuenta). El recálculo toma un
   bloqueo consultivo por torneo, guarda el resultado (`plays`, `champion_seed`, `finalist_seed`, `result` JSONB) y la versión
   que leyó en `computed_version`. Se programa en segundo plano (ADR 0065) al elegir; como puede descartarse bajo carga, la
   página del torneo recalcula en línea si `change_version > computed_version`. La sección del catálogo lee lo guardado.
   - Los triggers, y no el servicio, marcan el resultado como viejo: el borrado de una cuenta (cascada), la moderación o la
     desactivación no tienen que acordarse de los torneos.
5. **Superficies**: un torneo tiene página mientras al menos uno de sus cuadros es público y visible (perfil público, cuenta
   activa, sin ocultar). Sin página no hay título ni palmarés en el catálogo. "Arma la tuya" se puede desde un cuadro visible
   para quien juega (aunque sea solo para seguidores) o desde la página del torneo.
6. **Ficha del catálogo** (cierra T10 de `tournaments.md`): palmarés de la comunidad y duelos, sin "% de duelos ganados".

## Consecuencias

- El motor de agregación no conoce el catálogo: recibe identificadores y preferencias, y sirve para un torneo genérico fuera
  de esta plataforma (§10).
- Recalcular carga todas las elecciones de un torneo: una consulta por torneo, aceptable hasta decenas de miles. Más allá,
  contadores de victorias materializados.
- Las cuentas con una suspensión social activa siguen contando: la suspensión vence sola y no dispara un recálculo; impide
  publicar, no jugar en privado.
- Las elecciones de un cuadro serializan sobre la fila del torneo mientras dura su transacción (el trigger la actualiza).
  Aceptable con el volumen de la fase 2; si molestara, la marca puede ir a una tabla de pendientes.
- Las FKs `RESTRICT` de `tournament_entry` impiden borrar del catálogo un participante de un torneo, como con los duelos.
- Páginas informativas: la Ayuda describe "Arma la tuya" y el cuadro de la comunidad; Privacidad, que las elecciones hechas a
  mano cuentan de forma anónima.
