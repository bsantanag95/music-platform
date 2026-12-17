## Context

- Cuadro (`tournament`), liga (`league`) y torneo en vivo (`live_tournament`) guardan sus participantes en tablas distintas, siempre con un artista, un disco o
  una canción. Un partido de liga y un cruce en vivo son además filas de `duel`, con su propia página.
- Un `duel` directo es único por pareja: quien lo crea primero no es su dueño.
- El lado entero es el botón de votar en `DuelCard`, `BracketPlay` y `LiveMatchCard`. En las dos primeras, las flechas también votan.
- La CSP tiene `frame-src 'none'` y la Ayuda promete que los videos no se reproducen en la app. Abrir otra pestaña no cambia ninguna de las dos cosas.
- `watch_link` (dónde ver un concierto) es del catálogo, lo cura el equipo y cuenta clics. Esto es contenido de quien crea un torneo: no comparten tabla.
- `add-musician-tournaments` está propuesto en paralelo y también toca `brackets.ts` y `BracketPlay`.

## Goals / Non-Goals

**Goals:** que todo participante se pueda escuchar en dos toques sin perder el cruce; que el creador elija qué se escucha; que un enlace malo se pueda quitar.

**Non-Goals:** comprobar que alguien escuchó, garantizar que no haya votos al azar, reproducir dentro de la app.

## Decisions

### 1. El enlace es del participante dentro de su torneo

Se guarda una vez y sirve en todas las rondas. Por cruce habría que repetirlo cada vez que alguien avanza, y en un cuadro personal los cruces de las rondas
siguientes cambian según quién juega. En una liga cuelga de la liga y no de la temporada, para que no se pierda al empezar otra.

### 2. Un menú, no un enlace directo

«Escuchar» abre un menú con el enlace del creador (si hay), «Buscar en YouTube» y «Buscar en Spotify». Cuesta un toque más, a cambio de:

- los dos lados se ven iguales, tenga o no enlace cada uno;
- un enlace caído siempre tiene alternativa al lado;
- se ve a qué servicio se va antes de salir, y «Reportar enlace» tiene dónde ir.

Alternativa descartada: abrir directo el enlace o la búsqueda. Es más rápido, pero obliga a elegir un servicio por la persona y deja sin salida un enlace caído.

### 3. Se guarda el identificador, no la dirección

`listen_link` guarda `provider`, `media_type` y `media_id`, y la dirección se construye en el código. Así no hay forma de publicar un destino fuera de los dos
servicios ni de arrastrar parámetros de seguimiento. Un módulo puro (`src/lib/listen-links.ts`) reconoce:

| Servicio | Vale | No vale |
|---|---|---|
| YouTube (`youtube.com`, `music.youtube.com`, `youtu.be`) | video, Short, lista | canal, búsqueda, inicio |
| Spotify (`open.spotify.com`, con o sin `/intl-xx/`) | canción, disco, artista | perfil, lista, pódcast, `spotify.link` |

Para una canción solo vale un video, un Short o una canción. Para un disco, además, una lista de YouTube o un disco de Spotify. Para un artista, todo lo
anterior más su página de Spotify. El servidor no visita la dirección: no comprueba que exista ni que corresponda al participante.

### 4. Una tabla para los tres tipos de torneo

`listen_link` tiene tres claves nulas (`tournament_id`, `league_id`, `live_tournament_id`) y tres de participante, con un `CHECK` de exactamente una de cada
grupo. Tres columnas nuevas en cada tabla de participantes repetirían la validación y la moderación tres veces. Cascada al borrar el torneo. El servicio
comprueba que la entidad participa (en una liga, en cualquiera de sus temporadas).

Un enlace no se edita en el lugar: cambiarlo marca el anterior con `removed_at` y crea otro, para que un reporte siga apuntando a lo que se reportó. Si no
tiene reportes, el anterior se borra. Un índice único parcial deja uno vigente por participante y torneo.

### 5. Quién edita

Quien creó la liga o el torneo en vivo, y en un cuadro quien tiene el cuadro de origen (`tournament.origin_list_id`). Quien usa «Arma la tuya» ve los enlaces
y no los edita. Hace falta no estar suspendido. Si el creador borra su cuenta o su cuadro y el torneo sigue, los enlaces quedan sin editor y moderación los
puede retirar. El menú no dice quién puso el enlace.

### 6. Se ponen después de crear

Las páginas del cuadro, la liga y el torneo en vivo muestran a su creador «Enlaces para escuchar»: la lista de participantes, cuántos tienen enlace y un campo
por fila que se guarda solo con su botón. Los formularios de alta no cambian: ya son largos, y 64 campos opcionales los harían peores.

### 7. Lectura en lote

Los enlaces de un cuadro o una ronda se leen en una consulta y viajan como `listen: { provider, url, id } | null` en cada lado. La búsqueda se arma en el
cliente con los datos que ya tiene: nombre del artista, o título más artista. Para una recopilación de varios artistas, solo el título.

### 8. Escuchar nunca vota

El botón es hermano del botón de votar, no hijo. Con el foco en «Escuchar» o en su menú, las flechas no eligen, y Escape cierra el menú antes que el juego.
En `BracketPlay` hay que excluirlo a mano: hoy las flechas votan con el foco en cualquier parte de `[data-arena]`. Se abre en otra pestaña con
`rel="noopener noreferrer nofollow ugc"`, así el cruce queda donde estaba.

### 9. Moderación

`content_report` gana `listen_link_id` como quinto objetivo. Retirar marca `hidden_at`, restaurar lo quita, y las dos quedan en `moderation_action`. Un
contenido retirado no se puede volver a poner para ese participante en ese torneo; otro sí.

## Risks / Trade-offs

- **La búsqueda puede traer otra cosa** (homónimos, versiones) → se muestra como búsqueda, no como «la canción».
- **El creador pone un enlace que favorece a uno** → los dos lados tienen el mismo botón y las mismas búsquedas; el reporte cubre los engaños.
- **No se sabe si sirve** → no se miden clics, a propósito. Si «No conozco a ninguno» baja en los enfrentamientos, es la señal disponible (`duel_skip`).
- **Más controles en una pantalla pensada para un toque** → un solo botón discreto por lado; se revisa a 390 px, donde menos espacio hay.
- **Choque con `add-musician-tournaments`** en `brackets.ts` y `BracketPlay` → los cambios son aditivos; el segundo en fusionar rebasa.

## Migration Plan

1. Una migración con la tabla, sus `CHECK` e índices y la columna de `content_report`. No hay relleno.
2. El número es el siguiente libre al implementar: `0120` también lo pide `add-musician-tournaments`. Lo mismo para el ADR.
3. Volver atrás: el código anterior ignora la tabla y la columna.

## Open Questions

Ninguna que bloquee.
