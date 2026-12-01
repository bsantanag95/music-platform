## Context

`ActivityContextRail` devuelve `null` cuando no hay conversaciones y la persona sigue a 3 o más usuarios. La página ya tiene la lista
completa de seguidos (`listFeedAuthors`: id, username, displayName y avatarUrl, ordenados por username), pero hoy solo la usa para contar.

## Decisions

### «Gente que sigues»
El riel recibe `following: FeedAuthor[] | null` (en lugar de solo la cantidad). Con 3 o más seguidos muestra las primeras 6 personas
(`AuthorAvatar` tamaño `md` y nombre visible, enlace a `/users/<username>`), el total y «Ver su actividad» hacia `/activity?tab=following`
(la pestaña «Siguiendo»). Con 1 o 2 seguidos se queda «Sigue a más gente», como hoy. Sin sesión, nada cambia.
*Alternativa descartada:* ordenar por quién publicó hace poco. Requiere una consulta nueva; para dar contexto basta el orden alfabético.

### Columnas
Feed `max-w-[52rem]`. Rejilla `lg:grid-cols-[minmax(0,1fr)_300px] xl:grid-cols-[minmax(0,1fr)_360px]`, con el mismo hueco. A 1440 px
quedan unos 832 + 48 + 360 px de los 1312: el espacio vacío baja de ~540 px a ~70 px.

### Teléfono
Con sesión el riel siempre tiene un módulo propio del teléfono (seguir a más gente o la gente que sigues), así que su contenedor se muestra
por debajo de `lg` siempre que haya sesión.

## Risks / Trade-offs

- Mostrar a quién sigue la persona es información propia, visible solo para ella: no expone a terceros nada que no se vea ya en su perfil.
