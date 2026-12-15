## Decisiones

- **D1 — Un control compartido.** `ScoreInput` (casilla) y `ScoreStrip` (cifras de la banda) son presentacionales:
  cada pantalla guarda con su propio estado, como ya hace con las estrellas.
- **D2 — Guardar solo el puntaje.** Se envía `detailedScore` sin estrellas; el servidor las deriva (contrato
  vigente). Así escribir una cifra de otra banda cambia las estrellas.
- **D3 — La tira solo sin puntaje.** Con puntaje se colapsa; para cambiarlo se usa la casilla. Evita una grilla
  permanente de hasta 20 botones.
- **D4 — Una entrada inválida se descarta.** Vacío, fuera de 1–100 o no entero: vuelve al valor vigente. Borrar el
  puntaje conservando estrellas no se ofrece (tampoco antes).
- **D5 — El diálogo se conserva** para «Mis valoraciones» y como opciones de la nota del menú «…».
