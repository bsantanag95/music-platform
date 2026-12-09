## Context

Los dos editores guardan solos cada cambio (`updateLamina` / `updateTierList`) y no tienen estado de borrador. La audiencia es un campo de la
Lámina (`private`, `followers`, `public`); nace `private`.

## Goals / Non-Goals

**Goals:** un cierre explícito que diga «Publicar», que deje claro quién la ve y que muestre compartir solo al terminar.

**Non-Goals:** un estado de borrador persistido, cambiar la audiencia con que nace, o tocar las páginas de discografía y del año.

## Decisions

- **D1. Publicar = guardar la audiencia elegida.** No hay campo nuevo: «Publicar» escribe la audiencia (si cambió) con el mismo `save` del
  editor. Alternativa descartada: un `published_at`; agrega una migración y un estado más sin que la persona gane nada, porque la audiencia ya
  decide quién la ve.
- **D2. El estado «terminada» es local al editor.** Al abrir el editor siempre se ve el bloque «¿Lista?» con la audiencia actual elegida; tras
  publicar pasa a «Publicada» con Ver página y Compartir, y «Cambiar quién la ve» vuelve atrás. Abrir de nuevo una Lámina ya publicada muestra
  el bloque con su audiencia, listo para volver a publicar o compartir: no hace falta recordar nada.
- **D3. La opción elegida por defecto es la audiencia actual.** No se preselecciona «Pública»: la Lámina nace privada a propósito
  (top-laminas, «Audiencia al armar desde una fuente») y publicarla para todos tiene que ser una elección.
- **D4. Un componente compartido** (`LaminaFinishPanel`) para los dos editores, con el tipo de Lámina para `OwnShareButton`.
- **D5. Sin ítems no se publica.** El botón se desactiva con un aviso cuando la tier list no tiene nada ubicado en un nivel o el Top N está
  vacío; así no se publica una lámina vacía.

## Risks / Trade-offs

- Quien quería compartir rápido ahora baja hasta el final del editor → el bloque es lo último antes de «Eliminar», y en la tier list va justo
  después de la bandeja.
