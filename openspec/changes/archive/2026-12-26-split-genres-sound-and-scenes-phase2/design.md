# Diseño

## D1. Un reparto por eje, no por posición

`splitFamilies` devuelve `{ big, sounds, scenes, moreScenes, other }`. `big` son los seis primeros sonidos con álbumes y `sounds` los demás.
Las escenas ya no rellenan tarjetas: una escena en el bloque «Por sonido» volvería a mezclar lo que este cambio separa. Un bloque sin
familias se omite con su título.

## D2. Cuatro escenas con detalle, las de más artistas

El detalle (artistas y géneros) solo ayuda si son pocas. Se eligen las cuatro con más artistas (`sceneArtists`, que ya decide si la escena
aparece), con el orden de la taxonomía como desempate, y se **muestran** en el orden de la taxonomía. Las demás van en un índice de nombres.
El número de artistas no se muestra, igual que los demás conteos de la portada.

Alternativa descartada: las cuatro primeras por taxonomía. Dejaría Latina, con 123 artistas en la base real, detrás de escenas con cinco.

## D3. Qué artistas y qué géneros se nombran

Servicio `scene-highlights.ts`, una consulta para todas las escenas con 6 horas de caché en memoria, como las carátulas:

- **Artistas** (3): entre los que cuentan para la escena (un género suyo entre sus 3 primeros), primero los que la tienen en su **primer**
  género, luego por seguidores, por discos de estudio propios y por nombre. Lo primero evita que un género secundario o dudoso encabece la
  escena: John Lee Hooker tiene más discos que nadie en Latina, pero ahí es su tercer género. Los números solo ordenan. Quedan fuera los artistas sin
  ficha (`type = 'unknown'`).
- **Géneros** (3): los de la escena que más de esos artistas tienen, con el slug como desempate. Con un solo género no se muestra la línea: bajo
  «K-pop y Corea» diría solo «k-pop».

Si la consulta falla, la escena se muestra solo con su nombre y el error no se guarda en la caché.

## D4. Un solo enlace por escena

El enlace es el nombre y cubre toda la tarjeta; los artistas y géneros son texto fuera del enlace. Así el nombre accesible es «Latina» y no la
tarjeta entera, y no hay enlaces anidados.

## Riesgos

- Los artistas dependen de los datos de cada base y pueden cambiar al entrar música nueva: aceptado, es lo que se muestra.
