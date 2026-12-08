## Context

La búsqueda de Canciones sin artista hace una búsqueda de recordings en texto libre. Para títulos
populares MusicBrainz devuelve cientos de coincidencias exactas con score 100 en orden arbitrario.

## Decisions

### D1. Reordenar en MusicBrainz, no solo en la página

Mediciones (2026-12-02, `blinding lights`, limit 25): texto libre → 0 grabaciones de The Weeknd;
frase `"blinding lights"` → a veces 1–2 menores; limit 100 → 4 menores (11 ediciones en total), nunca
la de 115. La original solo llega si MusicBrainz la puntúa más alto, así que la señal tiene que ir
en la consulta.

### D2. `(T) OR ((T) AND B)` y no `(T) AND B` ni `*:*`

`(T) AND B` filtra: las canciones solo digitales desaparecerían (`count` 76.773 → 46.312).
`(T)^4 AND (*:* OR B)` también filtra, porque `*:*` no es un "todo" en la búsqueda de MusicBrainz.
`(T) OR ((T) AND B)` mantiene el `count` exacto (76.773, 212.594, 22.038 medidos) y pone primero a
The Weeknd, Queen (*Bohemian Rhapsody*, 356 ediciones), Led Zeppelin (*Stairway to Heaven*) y Manuel
Turizo (*La bachata*). Ninguna de esas aparecía en la primera página antes.

### D3. Señales de B

Formato físico (CD, vinilo, casete) y país de mercado grande (US, GB, JP, DE, FR, XE = Europa): la
versión de un sello tiene ediciones físicas y por país, y un cover autopublicado suele ser solo
digital y mundial (XW). El índice de recordings no expone un número de ediciones (la `tf` del campo
`status` no lo refleja: `"blinding lights" AND status:official` seguía dando covers).

### D4. Notoriedad de grupo como red de seguridad

Con consultas parciales (`stairway heaven`) el desempate deja a Far Corporation (45 ediciones) antes
que Led Zeppelin (199). `popularity` = ediciones de la grabación más editada del grupo ordena eso en
la aplicación, igual que Álbumes. Va después del nivel, la actividad y lo explorado: nunca sube una
coincidencia parcial por encima de un título exacto.

## Risks

- Un cover con ediciones físicas puede ganar a un original solo digital. Es un desempate, no un
  filtro, y la actividad/lo explorado siguen pesando antes.
- Si MusicBrainz cambia la sintaxis de campos, la consulta seguiría coincidiendo con `T` (rama
  izquierda del OR).
