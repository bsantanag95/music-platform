## Context

`BracketWorkspace` muestra `BracketAudience` al completar (junto al campeón) y, sin completar, solo si la audiencia no es privada. El
cuadro privado muestra en cambio una frase en la cabecera.

## Decisions

- **D1.** Sin completar, `BracketAudience` se muestra siempre que el cuadro no sea oficial (un oficial tiene sus propios controles). Al
  completar, queda junto al campeón como hasta ahora.
- **D2.** La frase de la cabecera se quita: con el selector siempre visible estaría repetida.
- **D3.** Compartir no cambia: solo con campeón.

## Risks / Trade-offs

- Un cuadro a medias publicado se ve a medias en el perfil: ya pasa con los que nacen públicos, así que no hay vista nueva para quien mira.
