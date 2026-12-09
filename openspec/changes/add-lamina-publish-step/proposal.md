## Why

Mientras alguien arma una tier list o un Top N, el editor muestra arriba «Ver página» y «Compartir» todo el tiempo y la visibilidad es un
selector suelto («Quién la ve», que empieza en «Solo yo»). No hay un momento de «terminé»: nada dice «Publicar», y compartir aparece antes de
que haya algo que mostrar. Para quien la arma por primera vez es confuso: no sabe si ya está publicada ni qué ve el resto.

## What Changes

- Los editores de tier list y de Top N cierran con un bloque «¿Lista?» al final: quién la ve (Pública, Seguidores, Solo yo) y un botón
  «Publicar» (o «Terminar» si queda en Solo yo).
- Al tocarlo se guarda la audiencia elegida y el bloque pasa a «Publicada» (o «Guardada, solo tú la ves») con «Ver página» y «Compartir», y
  la opción de cambiar quién la ve.
- Arriba quedan solo «← Láminas» y el estado del guardado; «Ver página» y «Compartir» dejan de estar ahí, y el selector de audiencia pasa al
  bloque.
- Sin nada ubicado (tier list) o sin ítems (Top N), el botón se desactiva con un aviso.
- Sin cambios en el modelo, la API ni la audiencia con que nace una Lámina (sigue naciendo privada). Las páginas de discografía y del año, que
  no tienen editor, conservan su «Compartir».

## Capabilities

### New Capabilities

- `lamina-publish-step`: el cierre de los editores de Lámina, con elegir quién la ve, publicar y, después, ver y compartir.

### Modified Capabilities

(ninguna: los editores siguen permitiendo cambiar la audiencia, ahora desde el bloque de cierre)

## Impact

- `src/components/laminas/LaminaEditor.tsx`, `src/components/laminas/TierListEditor.tsx` y un componente nuevo compartido.
- `messages/{es,en}/laminas.json`, `src/i18n/client-messages.json`.
- `docs/05-features/sharing.md`; la Ayuda si describe dónde se comparte una Lámina.
