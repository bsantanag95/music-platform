# ADR 0103 — Cada regla una vez en la portada de Explorar, y un disco por artista en sus rankings

## Estado

Aceptado (2026-12-30). Matiza el ADR 0038 (una sola sección de colecciones) y el 0041 (popularidad por personas distintas); los dos siguen vigentes.

## Contexto

La portada repetía el mismo contenido por caminos distintos. Popular ahora y Mejor valorados mostraban los mismos diez discos, nueve de ellos de un solo artista, y cinco de
las ocho colecciones vigentes (novedades, próximos, mejor valorados del trimestre, lo más popular del mes y ganadores del Grammy) seguían la regla de otra sección de la misma página.

## Decisión

- **Cada regla aparece una sola vez.** Cada plantilla declara en su registro si su regla ya tiene sección en la portada (`TEMPLATE_HAS_OWN_SECTION`), y la portada la excluye en la
  consulta, antes del tope. El criterio es la **plantilla**, no la familia ni el origen: una colección curada nunca se excluye, así que no se separan las curadas de las
  automáticas (ADR 0038). `/explore/collections`, el archivo e Inicio las conservan.
- **Un disco por artista** en los álbumes populares de «ahora» y en los mejor valorados de `/explore`: el mejor colocado de su primer crédito principal. «Various Artists» y los discos
  sin crédito principal no se agrupan. El mínimo de seis se cuenta **después** de descartar: Popular agranda la ventana y Mejor valorados se oculta.
- **La puntuación del ADR 0041 no cambia.** El orden «Populares», la colección «Lo más popular del mes» y los mejor valorados de Inicio siguen sin límite por artista.
- **Los cuatro rankings son una sección con pestañas**, y premios y salones, otra con dos partes.
- **El tope de la portada es uno**, seis, el mismo que usa la consola; las excluidas tienen allí su estado (`own_section`).

## Alternativas descartadas

- **Quitar de Mejor valorados lo que ya sale en Popular:** «los mejores, salvo los que ya viste» es una regla que nadie puede adivinar.
- **Pausar las cinco plantillas:** desaparecerían también de su página y del archivo, donde sí aportan.
- **Recortar por artista en memoria:** con nueve discos de un artista arriba, la lista quedaría casi vacía habiendo otros detrás.
- **Bajar el mínimo de seis:** un ranking de dos no orienta a nadie.

## Consecuencias

- Con poca actividad, Mejor valorados no aparece en Explorar y Popular dice «desde el principio». Vuelven solos al haber seis artistas.
- Una plantilla nueva tiene que declarar si repite una sección: un test lo exige.
- Sin colecciones curadas, la portada muestra solo tres.
- El límite añade trabajo a la consulta de popularidad: ~100 ms en scratch con todos los gestos, que se guardan 15 minutos.
