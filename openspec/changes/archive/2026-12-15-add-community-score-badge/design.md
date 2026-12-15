## Context

`rating` guarda `stars` y un `detailed_score` opcional dentro de la banda de esas estrellas (ADR 0081). Hoy el
agregado de comunidad promedia solo los `detailed_score` presentes (`averageDetailedScore`), que está sesgado hacia quien
afinó, y la UI no lo muestra.

## Decisions

**D1 · Cálculo (b).** Cada valoración aporta su `detailed_score` o, sin él, el centro de su banda `(min+max)/2` (10,5 para
½★ … 98 para 5★); la nota es el promedio redondeado a entero. Así una valoración de 4★ sin afinar pesa 88, no cero ni se
descarta. El promedio de estrellas convertido (`scoreForAverageStars`) se descartó: ignora los puntajes finos. El mínimo es
`COMMUNITY_MIN_COUNT` (5), el mismo de la media actual.

**D2 · Dónde se calcula.** En SQL se agrupa por estrellas y se obtienen `count(*)`, `count(detailed_score)` y
`sum(detailed_score)`; la función pura `communityScore(rows)` rellena los centros de banda en TypeScript. No se duplica
la tabla de bandas en SQL y el cálculo se prueba sin base de datos. El histograma del álbum ya agrupa por estrellas: se
amplía esa consulta, sin una nueva.

**D3 · Insignia.** Círculo de ~2,75 rem con borde de 2 px en el color del nivel (`levelForScore`), fondo oscuro translúcido y
el número en papel; sin «/100» ni etiqueta visible. Etiqueta accesible «Nota de la comunidad: 91 sobre 100» y `title` con
la cantidad de valoraciones. Va en la fila del título, a la derecha de la columna de identidad (no en la columna del
panel «Tu relación»), para que el panel no se mueva según haya nota o no.

**D4 · Umbral.** Bajo 5 valoraciones no se renderiza nada (ni «—»): una insignia vacía sería ruido y el umbral protege el
anonimato igual que la media.

**D5 · Contratos.** Sin ruta nueva: el dato viaja en los read-models de las páginas de servidor. `averageDetailedScore`
del resumen del álbum se sustituye por `communityScore`.

## Risks

Mezcla de valoraciones reales y estimadas: con muy pocas afinadas, la nota es casi la de las estrellas. Es aceptable y
coherente con cómo ya se ordena una valoración sin afinar.
