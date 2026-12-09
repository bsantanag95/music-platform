# ADR 0080 — Videos de concierto como discos y enlaces de «Dónde verlo», sin alojar contenido

## Estado

Aceptado (2026-12-09, `add-concert-videos-phase1`).

## Contexto

- Se evaluó monetizar con una suscripción a material de conciertos. Alojar o transmitir video exige licencias de sellos y
  artistas que hoy no existen, así que la primera etapa mide interés sin tocar contenido.
- Un DVD, Blu-ray o VHS de concierto ya es un `release_group` de MusicBrainz con el tipo secundario «Live» y ediciones con
  un medio de video. La plataforma ya sabe valorar, comentar, listar y guardar en Pendiente un `release_group`.
- Una prueba contra MusicBrainz mostró que casi no declara enlaces de streaming: solo ASIN de Amazon y alguna tienda.

## Decisión

1. **Un video de concierto es un disco, no una entidad nueva.** `release_group.has_video` es tri-estado (`NULL` = desconocido,
   nunca se rellena sin verificar). Es «video de concierto» el disco con `has_video = true` y tipo secundario `Live`. Los
   formatos de video (DVD, DVD-Video, Blu-ray, VHS, …; no DVD-Audio) viven en `src/lib/video-formats.ts`.
2. **La marca se obtiene de MusicBrainz sin gastar peticiones por disco**: al sincronizar las ediciones de un disco, y por
   artista con una búsqueda de ediciones en video (`videos_synced_at`, vigencia de 30 días, trabajo en segundo plano).
3. **«Dónde verlo» es una lista cerrada de proveedores** (`watch_link`, `src/lib/watch-links.ts`): la regla vive en el código
   (`watchProviderFor`), no en una convención. El sitio oficial cuenta solo si su dominio sale de un enlace `official` del
   artista; los dominios compartidos nunca cuentan como oficiales.
4. **Origen del enlace**: `musicbrainz` (relaciones de ediciones oficiales con video), `curator` y `community`. Las sugerencias
   usan `catalog_report` (tipo `watch_link_suggestion`) y las publica quien cura; el enlace publicado no guarda quién lo sugirió.
5. **La salida pasa por `/api/out/watch/[id]`**, que redirige a la URL guardada (nunca a una del pedido) y cuenta un clic
   agregado por enlace y día (`watch_link_click_daily`), sin usuario, IP, agente ni cookie y sin contar `HEAD` ni bots declarados.
6. **No se aloja, reproduce ni descarga nada**, y no hay afiliados.

## Consecuencias

- La demanda se mide con clics salientes agregados y con los usos que ya existen (valoraciones, Pendiente, listas) sobre esos discos.
- Un disco sin marca de video no ofrece «Dónde verlo» hasta que sus ediciones se sincronicen.
- Un acuerdo para alojar contenido exigirá un ADR nuevo y licencias; este no lo anticipa.
- Páginas informativas: la Ayuda describe la función; Privacidad no cambia (no hay datos personales nuevos).
