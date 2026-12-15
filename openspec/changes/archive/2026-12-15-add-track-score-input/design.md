## Decisions

**D1 · Mismos componentes que el álbum.** Se reutilizan `ScoreInput` (casilla con color de nivel) y `ScoreStrip` (cifras de
la banda). No hay lógica nueva de conversión: `starsFromScore` en el cliente es solo el valor optimista; manda lo que
devuelve el servidor.

**D2 · Solo puntaje.** Guardar desde la casilla envía `{ detailedScore }`; el servidor deriva las estrellas
(`detailed-score`, «El puntaje se puede enviar sin estrellas»). Con un guardado en vuelo se usa el mismo número de
secuencia que las estrellas para descartar respuestas viejas.

**D3 · Puntaje vigente.** La casilla muestra el puntaje solo si es coherente con las estrellas de la pista
(`isScoreCoherent`), como en el álbum.
