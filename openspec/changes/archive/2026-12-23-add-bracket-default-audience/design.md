## Context

`insertBracket` (`src/services/laminas/brackets.ts`) fija `audience: "private"` para todo cuadro, con el motivo de que una fuente puede traer
favoritos, listas o notas privadas. Lo llaman `createBracket` (cuadro nuevo que crea su torneo, con fuente discografía o elegida a mano) y
`joinTournament` («Arma la tuya» y guardar lo jugado sin cuenta). La audiencia por defecto del contenido nuevo se resuelve en
`resolveNewContentAudience` (`src/services/social/default-audience.ts`): explícita → preferencia del usuario → default del tipo. Las tier lists
y los Tops sin fuente privada ya usan el tipo `list` (`src/services/laminas/laminas.ts`).

## Goals / Non-Goals

**Goals:** que jugar un torneo respete la audiencia por defecto de la persona.

**Non-Goals:** cambiar cómo nace el cuadro que crea un torneo; llevar los cuadros a «Aplicar a lo existente»; un selector de audiencia al
pulsar «Arma la tuya»; cambiar los cuadros ya creados.

## Decisions

- **D1. Solo `joinTournament`.** El cuadro de origen define si el torneo tiene página (`tournament.origin_list_id` público): si naciera
  público por preferencia, crear un torneo lo publicaría sin un gesto. Por eso `createBracket` sigue pasando `private`. En `joinTournament`
  los participantes son los del torneo, que ya es visible para quien lo juega: no hay datos privados que filtrar.
- **D2. Tipo `list`.** Sin preferencia, el cuadro nace `followers`, como las tier lists y los Tops (decisión del 2026-12-23). No se agrega un
  tipo `bracket` a `NewContentType`: tendría el mismo default y obligaría a tocar el texto de «Según el tipo» sin ganar nada.
- **D3. Se resuelve fuera de la transacción.** `resolveNewContentAudience` lee `app_user` antes de abrir la transacción del alta, como en
  las demás altas: no pide una segunda conexión del pool dentro de ella (ADR 0063).
- **D4. Un cuadro existente no se toca.** Si la cuenta ya tenía cuadro en el torneo, `joinTournament` lo devuelve tal cual, con su audiencia.

## Risks / Trade-offs

- Quien no tocó sus ajustes pasa a ver sus cuadros de torneos para seguidores: sus seguidores verán el campeón en «Siguiendo» al terminar
  uno. Es lo que se busca; la pantalla de juego ya muestra la audiencia («Lo ven solo quienes te siguen») y el selector para volverlo
  privado mientras se juega (`BracketWorkspace` lo muestra si el cuadro no es privado).
- Un cuadro recién armado y sin jugar aparece en la sección «Torneos» del perfil para quien puede verlo, igual que un cuadro a medias hoy.
