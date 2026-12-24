## Decisions

- **D1 — Guardada en la tier list, no al compartir.** Como las notas (`lamina_show_scores`): la imagen pública y la vista
  previa del enlace en otras redes se arman sin quien comparte presente, así que la elección tiene que vivir en la tier
  list. Nace apagada: no cambia ninguna imagen existente.
- **D2 — Franja sobre la carátula.** Fondo casi negro semitransparente abajo de la carátula, título en blanco, dos líneas
  como máximo con «…». No cambia `tierTileSize`: la tier list entra igual con o sin títulos. Bajo 56 px de ficha la franja
  no se lee y se omite (las fichas siguen). Si la nota también va, la nota sigue arriba a la derecha y la franja abajo.
- **D3 — Etiqueta propia al pasar el cursor.** Un globo encima de la carátula con título y artista (el tier de la
  comunidad, que es de un solo artista, lleva solo el título), visible al pasar el cursor o con foco de teclado, sin
  demora. Es decorativo (`aria-hidden`): el nombre ya está en la etiqueta accesible del enlace. Se quita el `title` para
  no superponer el tooltip del navegador. En pantallas táctiles no hay hover: tocar abre el disco, como hasta ahora.
- **D4 — Versión de la imagen.** `showTitles` entra en `card.tier`, así cambia el hash de versión y la caché de 5 minutos
  de las tier lists no sirve una imagen vieja más allá de ese plazo.
