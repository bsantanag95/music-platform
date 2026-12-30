# ADR 0107 — Parche de Next para navegaciones que no terminan

## Estado

Aceptado (2026-12-30). Explica la causa del cuelgue que describe el ADR 0068 y corrige lo que aquel no cerró.

## Contexto

En `/search`, un clic en un filtro rápido («Compilaciones», una década, «Grupo») a menudo no hacía nada: ni la URL ni la lista cambiaban, sin error y sin salida
salvo recargar. En un build de producción fallaban 5 de 12 clics.

La respuesta del servidor llegaba completa en unos 130 ms. Lo que fallaba es React 19.2.0-canary-0bdb9206, el que trae dentro Next 15.5.29:

1. La página llega por partes. Al pintarla, React se detiene en una parte que falta y le pide que avise (`attachPingListener`).
2. Si esa parte llegó justo antes, el aviso ocurre **en el acto**, todavía dentro del render.
3. `pingSuspendedRoot` no puede reiniciar un render en curso, y en ese caso **no anotaba el aviso**. La transición quedaba suspendida sin nadie que la retomara.

Se comprobó con un registro de las esperas de React: en los cuelgues, la última parte ya estaba lista al empezar a esperarla, y la raíz quedaba con carriles
suspendidos, ninguno avisado y nada programado.

El código actual de React lo corrige: en ese caso anota el aviso y reintenta. Next 16.5.3 lo trae; la última 15.5 (15.5.31), no.

## Decisión

- **Parchar `next@15.5.29` con `pnpm patch`** (`patches/next@15.5.29.patch`), con la misma corrección que React, en los dos archivos de `react-dom-client` que usa
  la app: producción y desarrollo. Mismo mecanismo que el ADR 0087.
- Un E2E (`e2e/catalog.e2e.ts`, «los filtros rápidos de la búsqueda responden siempre») repite veinte clics. Sin el parche falla.
- El ADR 0068 sigue vigente: sin `loading.tsx` hay una sola petición y una sola transición.

## Alternativas descartadas

- **Pasar a Next 16:** lo corrige, pero es un cambio de versión mayor que merece su propio trabajo.
- **Enlaces `<a>` que recargan la página, o un reintento por tiempo:** taparían un sitio. El defecto puede afectar a cualquier navegación entre páginas.
- **Un `key` en el `<Suspense>`:** mostraría el esqueleto en cada filtro y no quita la causa.

## Consecuencias

- **Al actualizar Next**, `pnpm install` falla si el parche ya no corresponde a la versión. Con una 16 que traiga la corrección se quita el parche; con otra 15.5
  hay que rehacerlo. En los dos casos el E2E dice si hace falta.
- Las variantes `experimental` y `profiling` de React que trae Next no se parchan: la app no las usa.
