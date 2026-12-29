# ADR 0102 — La portada de Explorar cruza género y década con una matriz en memoria

## Estado

Aceptado (2026-12-29). Cambia cómo la portada usa los ejes del ADR 0097; la taxonomía no cambia.

## Contexto

Los géneros y las décadas eran dos índices separados, a mitad de la portada. Para llegar a «rock de los setenta» había que elegir uno, salir a un listado y
refinar allí. Cruzarlos en la propia portada son 120 combinaciones (15 sonidos por siete décadas, más «todas»), y cambiar de una a otra tiene que ser inmediato.

## Decisión

- **Todos los cruces salen de una consulta** y quedan seis horas en memoria, por instancia. Se guardan ids, no discos: al servir un cruce se leen sus
  cinco discos, y uno cuya carátula se retiró no se muestra.
- **`GET /api/explore/cross` es la primera API de Explorar.** Pública y de solo lectura. La página trae el primer cruce y qué cruces se ofrecen; el cliente
  pide los demás de uno en uno.
- **El cruce vive en la dirección** (`?cruce=rock-1970`) y sus opciones son enlaces: la API mejora la página, no la sostiene.
- **La década admite familia** (`?decada=1970&familia=rock`), que antes se ignoraba: «Ver todos» necesita un listado que sea ese mismo cruce.

## Alternativas descartadas

- **Una consulta por cruce:** recorre la vista de géneros en cada clic.
- **Una tabla materializada:** migración y refresco para algo que cabe en memoria.
- **Enviar toda la matriz con la página:** unos quinientos discos que casi nadie verá.
- **Navegar con el router:** vuelve a pintar todas las secciones por un clic.

## Consecuencias

- Un disco nuevo, un premio o una valoración tardan hasta seis horas en cambiar un cruce, y dos instancias pueden diferir en ese plazo.
- La primera visita de cada instancia paga la consulta (0,6–1,6 s en scratch). Si el catálogo crece mucho, se revisa la tabla materializada.
- Un cruce se ofrece según lo que la base ha guardado: una década apagada no dice que no haya discos, y la portada no da cifras que lo sugieran.
