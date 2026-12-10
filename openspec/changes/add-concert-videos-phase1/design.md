## Context

- El catálogo modela el disco como `release_group` y sus ediciones como `release_edition`, con `formats text[]` por
  edición (migración 0048). Las ediciones se sincronizan bajo demanda al abrir el disco (`editions_synced_at`) con
  `browseReleasesByReleaseGroup` (`inc=labels+media+release-groups`).
- La discografía clasifica por tipos de MusicBrainz (`discography-sections.ts`): un DVD de concierto cae en "En vivo"
  junto a los discos de audio, sin distinción. `edition-formats.ts` solo conoce familias de audio (vinilo, CD, digital,
  casete, otro): DVD y Blu-ray caen en "otro".
- Valorar, comentar, listas, Pendiente (`want_to_listen_entry`) y diario ya apuntan a `release_group`.
- Ya existen: rol y permiso `catalog.curate` con consola `/curation` y registro `catalog_curation_action`;
  `artist_link` para enlaces de artista desde `url-rels`; métrica agregada sin usuario en `share_event`.
- Reglas de la casa que aplican: único punto de salida a MusicBrainz (`client.ts`), trabajo en segundo plano con
  `scheduleBackground`, NULL = desconocido (nunca rellenar con valores inventados), lo seguro por defecto se impone en
  código.

## Goals / Non-Goals

**Goals:**
- Saber qué discos son videos de concierto, también en la discografía antes de abrir cada disco.
- Mostrar "Dónde verlo" con fuente verificable y medir los clics salientes sin datos personales.
- No crear una entidad ni una capa social paralela.

**Non-Goals:**
- Embeds, alojamiento o reproducción; afiliados; enlaces en conciertos compartidos;
  índice en Explorar; panel de demanda (ver proposal, Fases 2 y 3).

## Decisions

### D1. Un video de concierto es un `release_group`, no una entidad nueva

Un video de concierto = disco con `has_video = true` y sección de discografía En vivo (tipo secundario `Live`).
- **Por qué:** MusicBrainz ya modela así los DVD/Blu-ray de concierto; valorar, comentar, listas, Pendiente, diario,
  comunidad y búsqueda funcionan sin tocar nada. Una entidad `concert_film` duplicaría toda la capa social.
- **Alternativa descartada:** tabla `concert_film` con su propio ciclo social. Más control, pero meses de trabajo y
  conteos fragmentados entre el audio y el video del mismo show.
- **Disco mixto** (álbum en vivo cuya edición de lujo trae DVD): cuenta como video. El concierto existe en video y
  "Dónde verlo" sigue siendo útil.
- **Pendiente** conserva su nombre ("Pendiente" ya es neutro entre escuchar y ver); es la señal de demanda.

### D2. `has_video` con tres estados y dos fuentes

`release_group.has_video boolean NULL`: NULL = no sabemos, nunca se rellena por migración.
1. **Ediciones sincronizadas:** al sincronizar ediciones, `has_video = true` si alguna edición oficial (o la
   representativa) tiene un medio de video; `false` si ninguna lo tiene. Función pura `isVideoFormat(format)` sobre la
   lista de formatos de video de MusicBrainz (DVD-Video, Blu-ray, VHS, VCD, SVCD, LaserDisc, VHD, HD-DVD, UMD,
   Betamax, CED, DualDisc DVD side y similares; un test fija la lista). `edition-formats.ts` gana la familia `video`.
2. **Discografía del artista:** una búsqueda de MusicBrainz por artista y formato
   (`/release?query=arid:<mbid> AND (format:"DVD-Video" OR format:"Blu-ray" OR format:"VHS" …)`, `inc` no aplica a la
   búsqueda; trae el `release-group` de cada edición). Solo marca `true` en los discos del artista que ya están en la
   base; no ingiere discos nuevos. Se pagina de a 100 con tope de 5 páginas. `artist.videos_synced_at` guarda la
   vigencia (30 días). Se programa con `scheduleBackground` al servir la discografía cuando la vigencia venció; bajo
   carga se descarta y se reintenta en otra visita.
- **Por qué la búsqueda:** el browse de discografía no trae formatos, y pedir las ediciones de cada disco en vivo
  costaría decenas de peticiones por artista. La búsqueda es una petición (unas pocas para artistas enormes).
- **Por qué no marca `false`:** la búsqueda puede omitir ediciones (índice de búsqueda atrasado); solo la sincronización
  de ediciones, que es exhaustiva, puede decir que no.
- **Spike hecho (2026-12-09, MusicBrainz, 10 artistas):** la búsqueda funciona con
  `/release?query=arid:<mbid> AND (format:"DVD-Video" OR format:"DVD" OR format:"Blu-ray" OR format:"VHS" OR format:"VCD" OR format:"LaserDisc" OR format:"HD DVD")`,
  sin `inc`. Cada resultado trae `media[].format`, `status` y el `release-group` con `primary-type` y `secondary-types`
  (se puede filtrar por `Live` sin pedir más). Hay que incluir el formato genérico `DVD` (además de `DVD-Video`).
  Cobertura (ediciones de video → discos de video → en vivo con edición oficial): Pink Floyd 75→36→3, Iron Maiden
  47→37→11, Soda Stereo 7→4→3, Rush 54→23→11, Metallica 62→31→11, Opeth 46→14→4, Charly García 5→4→4, Nirvana
  29→13→6, Depeche Mode 79→30→9, Los Prisioneros 0 (45 ediciones, ninguna en video: coherente con la realidad). Todo
  cabe en una página de 100, salvo artistas enormes (tope de 5 páginas). Los discos de video que no son En vivo
  (películas, videoclips) quedan marcados pero no son "video de concierto".
  Conclusión: la búsqueda sirve. La cobertura latina existe pero es chica (3–4 videos por artista).

### D3. `watch_link`: enlaces con proveedor de lista cerrada y fuente

```
watch_link
  id uuid PK
  release_group_id uuid NOT NULL → release_group (cascade)
  provider text NOT NULL   CHECK IN ('youtube','stingray_qello','nugs','veeps','prime_video','amazon','bandcamp','official')
  offer_kind text NOT NULL CHECK IN ('free','subscription','transactional','physical')
  url text NOT NULL        (https, ≤ 500)
  source text NOT NULL     CHECK IN ('musicbrainz','curator','community')  -- community = sugerencia aprobada
  release_edition_id uuid NULL → release_edition (set null)   -- edición de la que salió (MusicBrainz)
  hidden_at timestamptz NULL                                   -- quien cura retiró uno de MusicBrainz
  created_by uuid NULL → app_user (set null)
  created_at, updated_at
  UNIQUE (release_group_id, url)
```
- **Proveedor por dominio, impuesto en código:** `watchProviderFor(url)` (pura) mapea el host a un proveedor
  (`youtube.com`, `youtu.be`, `qello.com`/`stingray.com`, `nugs.net`, `veeps.com`, `primevideo.com`,
  `amazon.<tld>`, `*.bandcamp.com`); un host fuera de la lista se rechaza, salvo `official` = el host coincide con el
  `artist_link` de tipo `official` del artista del disco. El esquema Zod de entrada y la sincronización usan la misma
  función: no hay otro camino para guardar un enlace.
- **Tipo de oferta:** por defecto según proveedor (YouTube y sitio oficial `free`; Qello, nugs, Veeps `subscription`;
  Prime Video `transactional`; Amazon y Bandcamp `physical`), editable por quien cura.
- **Desde MusicBrainz:** se suma `url-rels` al browse de ediciones (misma petición). Se toman las relaciones `free
  streaming`, `streaming`, `purchase for download`, `purchase for mail-order` y `amazon asin` de ediciones oficiales
  con medio de video, y solo si su host es de la lista. La sincronización reemplaza los `source = 'musicbrainz'` del
  disco (los que MusicBrainz ya no declara se borran) y respeta `hidden_at` por URL. Nunca toca los de quien cura.
  **Lo que el spike mostró** (34 discos de video en vivo de 9 artistas, ediciones oficiales con video): 0 relaciones de
  streaming; 34 `amazon asin` (18 amazon.com y el resto en .co.uk, .co.jp, .fr, .it, .ca, .de, con el mismo ASIN en
  varios dominios) y 6 `purchase for mail-order` (tiendas de la banda o de sellos); el resto son Discogs, allmusic y
  similares, que no entran. Consecuencia: **lo que sale de MusicBrainz es casi solo "Edición física"**. Un mismo ASIN
  en varios dominios Amazon se guarda como **un solo enlace** por disco (preferencia amazon.com). El sitio oficial se
  reconoce también por subdominio (`shop.pinkfloyd.com` frente a `pinkfloyd.com`). "Gratis", "Suscripción" y "Alquiler o
  compra" dependerán al principio de quien cura (y de la comunidad en la Fase 2).
- **Sugerencias aprobadas** (D8) entran con `source = 'community'` y sin guardar quién sugirió (los reportes se borran con
  la cuenta; el enlace publicado es del catálogo). Un enlace `community` se puede borrar o editar como uno de quien cura.
- **Por qué no un JSON en `release_group`:** necesitamos id estable para la redirección y el conteo, unicidad y
  ocultar uno solo.

### D4. Redirección propia y conteo agregado sin datos personales

`GET /api/out/watch/[id]` → `302` a la URL guardada del enlace (solo ids de `watch_link` visibles; nunca una URL del
query string, así no es un redirector abierto). Suma 1 en `watch_link_click_daily (watch_link_id, day, clicks)` con
`INSERT … ON CONFLICT DO UPDATE`. No guarda usuario, IP, user agent ni cookie; la respuesta lleva
`Cache-Control: no-store`. Se excluyen del conteo los agentes que se declaran bot (función pura con una lista corta) y
las peticiones `HEAD`; el resto se acepta como ruido.
- **Sin rate limiting propio:** el peor abuso posible es inflar un contador interno que solo se lee en agregado; no
  justifica sumar escrituras a `shared-limits`. Si el panel de demanda (Fase 2) lo necesita, se agrega ahí.
- **Por qué no un beacon de cliente:** depende de JS y de bloqueadores; la redirección cuenta siempre y deja el enlace
  funcionando sin JS.
- **Enlace en la UI:** `href="/api/out/watch/<id>"`, `target="_blank"`, `rel="noopener noreferrer nofollow"`, y el
  dominio del proveedor visible en el texto para que la persona sepa adónde va.

### D5. Bloque "Dónde verlo"

En la portada de un disco con `has_video = true` y sección En vivo, dentro de la zona de la ficha, debajo de ella:
- Agrupado por tipo de oferta en el orden Gratis, Suscripción, Alquiler o compra, Edición física; cada fila con el
  nombre del proveedor y "↗". Máximo 8 enlaces visibles y "Ver N más".
- Nota fija: "La disponibilidad puede variar según tu país."
- Sin enlaces: "Todavía no sabemos dónde verlo." y, con sesión y sin el disco en Pendiente, el atajo "Agregar a
  Pendiente" (el mismo conmutador del panel). Sin promesas sobre conseguirlo.
- Server Component; los datos vienen con la página del disco (una consulta por lote, sin N+1).
- La identidad del disco dice "Video en vivo" en vez de "En vivo", para que se reconozca sin leer la ficha.

### D6. Gestión por quien cura

En la página del disco, con `catalog.curate`, un control "Gestionar enlaces" en el bloque: agregar (URL, tipo de
oferta), ocultar uno de MusicBrainz, borrar uno propio. API `POST /api/catalog/release-groups/[id]/watch-links` y
`DELETE …/watch-links/[linkId]` (borra si es de quien cura, oculta si es de MusicBrainz). Cada acción en
`catalog_curation_action` con tipos nuevos `add_watch_link`, `hide_watch_link`, `remove_watch_link`. Errores:
`400 WATCH_LINK_PROVIDER_NOT_ALLOWED`, `409 WATCH_LINK_DUPLICATE`, `409 WATCH_LINK_NOT_VIDEO` (el disco no es video).
- **Agregar a un disco que aún no es video:** se rechaza; quien cura primero sincroniza ediciones (botón existente de
  refrescar). Así `has_video` sigue saliendo solo de datos de la fuente.

### D7. Discografía

`has_video` viaja en el modelo de la discografía. En grilla y tabla, marca "Video" (ícono + texto accesible). En la
sección En vivo, un conmutador "Solo videos" con conteo, en la URL como `video=1`, que se combina con el filtro
personal existente. Sin videos conocidos en la sección, el conmutador no aparece.

### D8. Sugerencias de la comunidad como reporte de datos

Un nuevo `catalog_report.kind = 'watch_link_suggestion'` (precedente: `photo_suggestion`, ADR 0070): `release_group_id` del
video, `source_url` con el enlace sugerido, `details` opcional (≤ 1000). Sin columnas nuevas: el tipo de oferta lo elige
quien cura al publicar (por defecto el del proveedor).
- **Reutiliza todo lo que ya existe:** sesión, email verificado, sin suspensión social, tope de 10 reportes por día, no
  repetir uno abierto de la misma persona (clave: la URL normalizada, mediante el índice parcial de abiertos ampliado),
  cola en `/curation` con filtro por tipo, y el aviso a la persona cuando se resuelve. Se suma la validación propia al
  crear: `watchProviderFor(url)` (mismo módulo puro que D3) → `400 WATCH_LINK_PROVIDER_NOT_ALLOWED`; el disco debe ser
  video de concierto → `409 WATCH_LINK_NOT_VIDEO`; la URL ya publicada y visible en el disco → `409 WATCH_LINK_DUPLICATE`.
  El servidor no visita la URL.
- **Publicar** (con `catalog.curate`, acción nueva en la cola de ese tipo): elige el tipo de oferta, crea el `watch_link`
  (`source = 'community'`), cierra el reporte como `resolved` con código `link_published` y registra `add_watch_link` en
  `catalog_curation_action`. **Rechazar** usa los códigos existentes (`no_evidence`, `not_supported`) más
  `not_an_official_source` ("no es una fuente oficial o legal"). Una URL que ya apareció por otro camino entre el envío y
  la revisión se cierra como `already_available`.
- **Entrada:** botón "Sugerir un enlace" en el bloque "Dónde verlo" (con y sin enlaces) para quien tiene sesión. El
  diálogo explica que solo se aceptan fuentes oficiales y legales (canal oficial del artista o del sello, plataformas
  autorizadas, tiendas) y que se revisa antes de publicar, sin prometer plazo.
- **Por qué no publicar directo y moderar después:** un enlace pirata en un catálogo que dirige tráfico es un riesgo
  legal y de confianza; la cola de curación ya existe y el volumen inicial es de decenas de enlaces, no miles.
- **Alternativa descartada:** voto de la comunidad para auto-publicar (Fase posterior si la cola se satura).

## Risks / Trade-offs

- [La búsqueda por formato no cubre todo] → la marca es aditiva y se completa al abrir discos; NULL nunca se muestra
  como "no es video".
- [MusicBrainz casi no trae enlaces de streaming (0 de 34 en el spike)] → el bloque arranca con ediciones físicas
  (Amazon, tiendas); quien cura agrega los enlaces de YouTube, Qello o nugs de los videos más pendientes; las sugerencias de la comunidad (D8, ya en esta fase)
  y, en la Fase 2, las grabaciones oficiales de conciertos compartidos. El spike confirma que esta
  fase por sí sola prueba la demanda (Pendiente, valoraciones, clics) pero ofrece poco "ver ahora".
- [Enlaces de YouTube no oficiales o piratas] → todo enlace pasa por revisión de quien cura antes de publicarse (D8) o
  viene de MusicBrainz; nada de la comunidad se muestra sin aprobar.
- [La cola de curación se llena de sugerencias] → mismo tope diario por persona que el resto de reportes; si no
  alcanza, el voto de la comunidad queda como mejora.
- [Enlaces caídos] → quien cura los oculta; la verificación periódica queda para la Fase 3.
- [Contador inflado por bots] → solo se usa en agregado y para ordenar demanda; excluye bots declarados.
- [Disco mixto CD+DVD marcado como video] → aceptado (D1); la marca dice "Video", no "solo video".
- [Cola de MusicBrainz] → una petición por artista cada 30 días, descartable bajo carga (ADR 0065).

## Migration Plan

1. Migración nueva: columnas `release_group.has_video`, `artist.videos_synced_at`, tablas `watch_link` y
   `watch_link_click_daily`, CHECK de `catalog_curation_action` ampliado, y los CHECK de `catalog_report` (tipo,
   códigos de resolución, exigencias por tipo) más el índice parcial de abiertos con la URL normalizada. Todo NULL o vacío: sin backfill.
2. Desplegar código; los discos se marcan al sincronizar ediciones y las discografías al visitarse.
3. Opcional: `scripts/backfill-concert-videos.ts` que re-sincroniza ediciones de los discos En vivo más valorados (con la
   cola, en lotes), para arrancar con datos.
4. Rollback: revertir el código; las columnas y tablas quedan sin uso (no rompen nada).

## Open Questions

- ¿La lista de proveedores es la correcta para empezar? (Propuesta: la de D3; agregar uno es un cambio de CHECK.)
- ¿"Solo videos" también en las otras secciones (p. ej. Otros, para videos que MusicBrainz no marca Live)? Propuesta:
  no en esta fase.
- ¿Alcanza una Fase 1 cuyo "Dónde verlo" sale casi solo de ediciones físicas y de quien cura? (Propuesta: sí, es la prueba
  de demanda; decidir si se adelanta algo de Fase 2, p. ej. sugerencias de enlaces, si la cobertura inicial desilusiona.)
