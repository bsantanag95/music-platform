# Videos de concierto y «Dónde verlo»

Etapa 0 (`add-concert-videos-phase1`, ADR 0080): saber qué discos son videos de concierto y ofrecer enlaces a proveedores
oficiales, midiendo la demanda sin alojar contenido.

## Qué ve cada persona

- **Discografía del artista**: los videos llevan la marca «Video»; «Solo videos» atenúa lo demás (también con `?video=1`).
- **Página del disco** (solo un video de concierto): bloque «Dónde verlo» con los enlaces agrupados por oferta (gratis, con
  suscripción, alquiler o compra digital, edición física), hasta 8 y «Ver N más», con la nota de que la disponibilidad depende
  del país. Sin enlaces: estado vacío y sugerencia de guardarlo en Pendiente.
- Cada enlace sale por `/api/out/watch/<id>` (se abre en otra pestaña) y suma un clic agregado.
- **Con sesión y email confirmado**: «Sugerir un enlace». **Quien cura** (`catalog.curate`): «Gestionar enlaces» (agregar con
  oferta, quitar u ocultar) y la cola de sugerencias (publicar o rechazar por `not_an_official_source`).

## Reglas

- Es video de concierto el disco con `has_video = true` y tipo secundario `Live`; `NULL` es desconocido.
- Proveedores permitidos: YouTube, Stingray Qello, nugs.tv, Veeps, Prime Video, Amazon, Bandcamp y el sitio oficial del artista.
- Los enlaces de MusicBrainz se retiran si dejan de declararse; los ocultados por quien cura no reaparecen.
- Sin reproductor, descarga ni afiliados. El conteo de clics no guarda datos personales.

## Pendiente (Etapas siguientes)

Enlaces en conciertos compartidos, índice en Explorar, panel de demanda y cualquier alojamiento de contenido.
