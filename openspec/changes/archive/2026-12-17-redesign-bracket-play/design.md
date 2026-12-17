## Context

`BracketEditor` reúne en un componente el juego, la siembra, el cuadro, la publicación y el borrado. Las reglas ya son funciones puras
(`src/lib/brackets/seed.ts` y `groups.ts`) y el guardado es optimista, elección por elección. El cambio es de presentación y flujo; lo único nuevo del
servidor es la imagen de cada participante. Referencia visual: `mockups/bracket-play-2026-12/a-escenario.html`.

## Goals / Non-Goals

**Goals:** jugar como un proceso aparte; el cuadro como antes y después del torneo, y como forma secundaria de resolver cruces; que funcione igual en
teléfono y escritorio, con grupos y con 4 a 64 participantes.

**Non-Goals:** cambiar reglas, votos o el resultado de la comunidad; rediseñar `/tournaments/[id]` y `/live/[id]`, que siguen con `BracketRoundsView`;
tocar la imagen o el video de compartir; arrastrar y soltar.

## Decisions

### D1. El juego es una vista de la misma ruta, en la URL (`?view=play`)

La página y el juego comparten un componente cliente con el estado del cuadro. Entrar hace `history.pushState` a `?view=play`, así que «Atrás» sale
del juego y recargar vuelve a él. Salir con ✕ o Escape hace `replaceState` si se entró por enlace directo, o `history.back()` si se entró desde la página.

*Alternativa:* una ruta `/me/cards/[id]/play`. Se descarta porque al volver con «Atrás» la caché del router de Next mostraría el cuadro de antes de jugar.

La URL solo elige la vista: con el cuadro completo, `?view=play` abre la vista «Cuadro», donde se cambian resultados.

### D2. Pantalla completa dentro de la página, con el resto inerte

El juego es un contenedor `fixed inset-0` renderizado también en el servidor (sin destello al recargar), con `role="dialog"`, `aria-modal` y nombre. La
cabecera, el pie y la página quedan `inert` y sin scroll mientras está abierto. El foco entra al primer lado del duelo y al salir vuelve al botón
que lo abrió.

*Alternativa:* `<dialog>` nativo. `ConfirmDialog` usa un portal en `body` y quedaría debajo de la capa superior e inerte. Con el contenedor propio basta
con que el juego tenga un `z-index` menor que el de `ConfirmDialog`, que no debe quedar dentro de lo inerte, e ignore el teclado mientras haya una
confirmación abierta.

### D3. El siguiente cruce sale de las reglas; «Cruce anterior» solo mueve el cursor

El cruce en pantalla es `nextOpenMatch`, salvo que haya un cursor puesto por «Cruce anterior». Volver **no borra nada**: muestra el cruce con su elección
marcada. Tocar al mismo avanza (y si era automática, la guarda como hecha a mano); tocar al otro cambia la elección, con el aviso de siempre si se
borran posteriores. No hace falta un endpoint para quitar una elección.

*Cambia respecto del mockup:* allí decía «Deshacer». El nombre nuevo describe lo que hace y conserva la tecla `Z`.

### D4. Elegir: animación y guardado en paralelo

Al elegir se aplica la elección optimista y el ganador crece unos 600 ms; se avanza cuando terminaron **la animación y el guardado**. Si el guardado
falla, se vuelve al mismo cruce con el error a la vista. Con `prefers-reduced-motion` no hay animación. Mientras tanto los lados no aceptan otro toque, y
las imágenes del cruce siguiente se precargan. La final espera el guardado antes de mostrar el cierre.

### D5. Entre rondas

Al completarse una ronda de eliminación, o todos los grupos, aparece quiénes pasan con un botón para seguir. Entre un grupo y otro no hay pausa: cambia el
encabezado. Es estado local: al recargar se entra directo al cruce siguiente. Con más de 8 clasificados las caras se achican.

### D6. Un componente de cuadro con dos disposiciones

`BracketBoard` recibe participantes, elecciones, formato y una acción opcional (`pick` o `swap`):

- **Espejo:** eliminación de 4 a 16, desde 1340 px de ancho (medido en el mockup: con 16, por debajo los nombres se cortan).
- **Por rondas:** un selector de ronda y los cruces de esa ronda en columnas. En cualquier otro ancho, y siempre que la eliminación tenga 32 o 64.

Las dos se eligen con CSS cuando el tamaño admite ambas, para que el HTML del servidor no dependa del ancho; la oculta usa `display: none` y no llega al
lector de pantalla. En grupos, las tablas (extraídas de `BracketRoundsView`) van arriba y la eliminación debajo. La ronda inicial es la del próximo cruce,
la primera si no se jugó o la final si está completo. Eliminados, ganadores y clasificados conservan su texto para lector de pantalla.

### D7. Siembra por intercambio, solo antes de jugar

«Cambiar la siembra» vuelve elegibles los cruces de la primera ronda (o los miembros de los grupos): se tocan dos y cambian de lugar. «Guardar siembra»
hace un solo `PUT /seeds`; «Cancelar» descarta. Cualquier orden se alcanza con intercambios, y se ve el efecto en el cuadro al instante.

Con elecciones hechas no se ofrece: primero hay que «Volver a empezar», que ya avisa. El servidor sigue borrando las elecciones si recibe una siembra
nueva, por si hay otra pestaña abierta.

### D8. `face` por participante en la API del cuadro

`BracketItemSchema` suma `face: { imageUrl, imageCredit, initials, color }`, resuelto en lote con `resolveSides` (duelos), que ya aplica las reglas de
licencia: foto solo con autor y licencia y sin retirar; carátula de 250 px sin las retiradas. Una consulta más por cuadro, no una por participante. Si
`duels.ts` y `brackets.ts` quedaran en un ciclo de imports, la función se mueve a un módulo propio.

### D9. Créditos y atribución sin el pie

El juego tapa el pie, que lleva la atribución de datos y carátulas. Por eso la pantalla de juego incluye un acceso «Créditos» con esa atribución corta y,
con artistas, el autor y la licencia de cada foto con sus enlaces; en el duelo, los créditos de las dos fotos se ven directamente. En las páginas del
cuadro va el desplegable «Créditos de las fotos» (`PhotoCredits`). Las carátulas nunca superan los 250 px.

### D10. Cierre y quién lo ve

Al completar, «Compartir» va directo junto al campeón: compartir la imagen no publica nada. «Quién lo ve» muestra la audiencia actual y, al elegir otra,
un botón «Guardar» la aplica: publicar sigue siendo un gesto explícito. «Ver página» aparece junto a eso. `LaminaFinishPanel` queda para el Top N y la tier
list.

Antes de completarse no se ofrece publicar. Si el cuadro ya es visible para otros (por ejemplo, tras volver a empezar), la página lo dice y permite
cambiarlo, para no dejar a nadie sin forma de volverlo privado.

## Risks / Trade-offs

- **64 participantes son 63 duelos, o 127 con grupos** → la vista «Cuadro» permite resolver la ronda o el grupo por notas y elegir en cualquier orden; se
  puede salir y continuar.
- **Fotos de Commons ampliadas en pantallas grandes** → se usa el tamaño que ya sirve `AppImage`, como en los duelos, con degradado; sin foto, iniciales.
- **Dos disposiciones en el HTML con 16 participantes** → duplica unas 30 filas pequeñas; no se duplica desde 32.
- **Los E2E y tests buscan las pestañas y «¡Cuadro completo!»** → se actualizan en el mismo cambio con F7, F8 y F10.
- **Teclado:** las flechas eligen, así que no deben actuar con el foco en el selector, los créditos o una confirmación.

## Migration Plan

Sin migraciones ni cambios de datos: los cuadros existentes se abren en el momento que les corresponde. Volver atrás es revertir el commit.

## Open Questions

Ninguna.
