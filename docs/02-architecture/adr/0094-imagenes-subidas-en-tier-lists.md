# ADR 0094 — Imágenes subidas por las personas en los elementos de una tier list personalizada

## Estado

Aceptado (2026-12-24, `add-tier-list-kinds`).

## Contexto

- Hasta ahora la única imagen que sube una persona es su avatar (ADR de `add-image-storage`, tabla `image`). Todo lo demás que se ve en un juego sale
  del catálogo: carátulas del Cover Art Archive (ADR 0049, 0051) o fotos de Commons con su crédito.
- Una tier list personalizada ordena cualquier cosa que la persona elija (comidas, series, momentos), así que su imagen no puede venir del catálogo.
- Una imagen subida puede tener derechos de terceros o ser inapropiada, y aparece en una página pública y en una imagen para compartir.
- Una tier list llega a 50 elementos: 50 imágenes por lista multiplican el storage y la superficie de abuso frente al avatar.

## Decisión

1. **La misma tubería del avatar, con un preset propio.** `image.kind = 'tier-item'`: formato por magic bytes (JPG, PNG o WebP), hasta 10 MB, se quitan
   los metadatos y se guarda solo una miniatura cuadrada de 256 px (mínimo 64 × 64). No se conserva el original.
2. **La imagen es de un elemento y el elemento es de una tier list.** `tier_custom_item.image_id → image` (`ON DELETE SET NULL`); quitar el elemento, borrar
   la lista o la cuenta lo borra (trigger y cascadas). El servicio borra la fila de `image` y el archivo **después** de soltarla: un fallo del storage deja
   una imagen huérfana, nunca un elemento que apunta a una imagen inexistente. `scripts/sweep-orphan-images.ts` barre las `tier-item` sin elemento de más de
   una hora.
3. **Reportable y moderable por separado.** Cualquiera con sesión reporta un elemento de una tier list que no es privada ni está oculta. La moderación
   oculta el elemento entero o solo su imagen (`hidden_at`, `image_hidden_at`, acciones `hide_image` / `restore_image`); lo oculto deja de salir en la
   página y en la imagen para compartir, y su dueño lo ve marcado. Subir otra imagen no levanta una retirada.
4. **Un tope de subidas propio:** 60 cada 10 minutos por persona. El del avatar no deja armar una lista de 50 en una sesión; sin tope, el storage queda
   abierto.
5. **En la imagen para compartir, la URL la resuelve el servidor** desde `image.storage_key` (el cargador solo acepta el storage propio): nunca una URL
   escrita por la persona, así que no hay SSRF. Las imágenes propias no cuentan para el tope de 10 carátulas del ADR 0051 (no son del Cover Art Archive)
   y el pie dice que las subió quien armó la tier list.
6. **«Arma la tuya» no copia imágenes:** copia nombres y textos. La imagen de otra persona no pasa a ser de quien la copia.

## Alternativas descartadas

- **Pegar una URL de imagen:** el servidor tendría que visitarla (SSRF) o mostrar contenido de terceros que puede cambiar después del reporte.
- **Buscar imágenes en internet:** una API externa más, con cuotas, y una elección que nadie revisó.
- **Guardar el original:** más storage y más datos de la persona (metadatos, ubicación) sin uso: la imagen nunca se muestra a más de 256 px.
- **Borrar el archivo con la cascada de la base:** la base no puede borrar del storage; un trigger que llamara al storage acoplaría la transacción a un
  servicio externo.

## Consecuencias

- Las páginas legales cubren contenido subido por las personas (Términos), qué imágenes se permiten (Directrices) y que se guardan y se borran
  (Privacidad). El plazo de retirada tras un reporte queda en «Por definir».
- Una imagen huérfana puede quedar en el storage hasta el próximo barrido, que hoy se corre a mano.
- Si otro juego necesita elementos propios (cuadros, Top N), puede reutilizar la tabla y este preset.
