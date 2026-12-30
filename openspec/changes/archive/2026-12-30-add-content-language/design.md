## Context

`review.body` (hasta 10000 caracteres) y `comment.body` (hasta 5000) no tienen idioma. Los escriben cinco funciones: `createOrReplaceReview` y `updateReview`
en `src/services/reviews.ts`; `createComment`, `createReply` y `updateComment` en `src/services/social.ts`. Los comentarios de duelos usan las mismas.
El layout pone `<html lang={locale}>`; las biografías de artista y los textos de género ya marcan su idioma con `lang`.

La interfaz tiene dos idiomas, pero el contenido puede estar en cualquiera: `app_user.locale` no sirve como idioma del texto.

## Goals / Non-Goals

**Goals:** un dato fiable o ausente, sin terceros, sin riesgo para la publicación, y reutilizable después por un filtro o un traductor.

**Non-Goals:** filtro, orden, traducción, preferencia de idiomas de lectura, corrección manual en comentarios y otros textos de usuario.

## Decisions

### D1. Detectar con `eld`, modelo `extrasmall`

Medición del 2026-12-29 en Windows y Node local, con textos escritos para la prueba: 12 sin idioma decidible («Temazo!!», «Pink Floyd»), 49 frases de
comentario en 10 idiomas y 8 párrafos en 8 idiomas. «Mal» cuenta las respuestas que el detector dio por fiables y eran erróneas. Para `franc` y `tinyld`,
que no declaran fiabilidad, se exigió una ventaja mínima sobre el segundo idioma (0,1 y 0,2).

| Detector | Frases: acierto | Frases: mal | Párrafos: acierto | Carga | Memoria del proceso |
|---|---|---|---|---|---|
| `franc` 6.2.0 | 31/49 | 5 | 8/8 | 102 ms | 69 MB |
| `tinyld` 1.3.4 | 44/49 | 2 | 6/8 | 357 ms | 107 MB |
| `eld` 2.1.1 `extrasmall` | 48/49 | 0 | 7/8 | 261 ms | 102 MB |
| `eld` 2.1.1 `medium` | 48/49 | 0 | 7/8 | 822 ms | 158 MB |

Node vacío ocupa 45 MB, así que `extrasmall` añade unos 57 MB. Los modelos mayores no aciertan más aquí. Cada texto tarda menos de 1 ms (0,2 ms con 10000
caracteres en `medium`). La muestra es pequeña y propia: sirve para elegir, no para prometer una precisión.

*Alternativas:* un detector propio por palabras frecuentes (sin dependencia, pero habría que construir y mantener los perfiles de cada idioma); la API
`LanguageDetector` del navegador (no está en todos y el dato vendría del cliente); un servicio externo (envía textos de usuarios a un tercero); un selector
obligatorio (fricción en cada comentario).

### D2. Ante la duda, desconocido

Un único módulo, `src/services/content-language.ts`, expone `detectContentLanguage(text): Promise<string | null>` (`eld` solo se
publica como ESM y se carga con `import()`); nadie más importa `eld` (regla de ESLint).

1. Quita URLs y menciones `@usuario`.
2. Exige al menos 20 letras y 4 palabras. Las escrituras sin espacios (japonés, chino, tailandés) no pasan por ese mínimo.
3. Devuelve el idioma solo si `isReliable()` es verdadero y está en la lista de D4.
4. Cualquier excepción del detector se registra sin el texto y devuelve `null`: publicar nunca falla por esto.

Con el mínimo, en la misma muestra, los errores sobre textos sin idioma decidible bajan de 6 a 1 de 12, y 13 de las 49 frases quedan como desconocidas.
Se prefiere esa pérdida: no mostrar etiqueta es inocuo, una etiqueta falsa no.

**Límite conocido: los títulos.** «Me gusta más In Rainbows que The King of Limbs» se detecta como inglés, y una lista de discos en inglés también. Un mínimo
más alto no lo resuelve sin anular casi todas las frases (con 40 letras y 6 palabras quedan 48 de 49 sin idioma).

**Descuento de títulos, adoptado.** Se quitan los tramos de dos o más palabras con mayúscula. Si el resto alcanza el mínimo, se detecta sobre él; si no,
sobre el texto completo, y un resultado `en` se descarta, porque puede venir solo del título. Sobre los casos versionados
(`src/test/content-language-cases.ts`, con alemán), los errores bajan de 4 a 0: 16 de 16 textos indecidibles quedan sin idioma; de 50 frases, 38 aciertan y
12 quedan sin idioma; de 10 con títulos, 9 y 1; de 8 párrafos, 7. El que falla es el gallego, que sale como portugués: límite conocido.

### D3. Columnas

- `comment.language TEXT NULL`.
- `review.language TEXT NULL` y `review.language_source TEXT NOT NULL DEFAULT 'auto'`, `CHECK IN ('auto','author')`.
- `CHECK (language IS NULL OR language ~ '^[a-z]{2,3}$')` en ambas, y en `review`, `CHECK (language_source = 'auto' OR language IS NOT NULL)`.

`NULL` es «desconocido», el mismo valor para lo no detectado y lo anterior a la migración. La lista cerrada vive en la aplicación: ampliar idiomas no exige
migrar. Sin índice: nada filtra por idioma todavía.

*Alternativas:* guardar siempre un valor con su confianza (nadie la usaría); un `enum` de Postgres (cada idioma nuevo sería una migración).

### D4. Lista cerrada de idiomas

`src/lib/content-languages.ts` define los códigos ISO 639-1 admitidos: los que `eld` detecta más los que solo se pueden elegir a mano: indonesio (`id`) y
gallego (`gl`), que hoy se confunde con portugués o español. En el selector, los nombres salen de `Intl.DisplayNames` en el idioma de la
interfaz. En la etiqueta van en el propio idioma («português») y salen de una tabla: los navegadores no traen datos de todos (Edge no tiene gallego) y
responden en otro idioma, lo que en el recorrido dio un error de hidratación. El selector ordena primero español, inglés, portugués, italiano, francés y alemán, y después el resto alfabéticamente.

### D5. Reglas de escritura de una reseña

`language` es opcional en la petición: `"auto"` o un código de la lista.

| Petición | Resultado |
|---|---|
| Código | Se guarda, fuente `author` |
| `"auto"` | Se detecta sobre el cuerpo vigente, fuente `auto` |
| Ausente al crear o reemplazar (`POST`) | Igual que `"auto"` |
| Ausente al editar (`PATCH`) con cuerpo nuevo | Si la fuente es `author`, se conserva; si es `auto`, se vuelve a detectar |
| Ausente al editar sin cuerpo | No cambia |

`language` por sí solo es un campo válido de `PATCH`. En comentarios no se acepta: se detecta al crear y en cada edición. Solo se usa el cuerpo, porque el
título de una reseña suele citar un disco. La detección ocurre antes de abrir la transacción.

### D6. Lectura y presentación

- Toda respuesta con el cuerpo de una reseña o un comentario suma `language: string | null`. En los esquemas del cliente, `.nullable().default(null)`,
  como los demás campos añadidos.
- `userTextProps(language)` (`src/lib/user-text.ts`) centraliza los atributos: `lang` con el código, o `lang=""` si es desconocido, que en HTML declara «idioma
  desconocido» y evita heredar el de la interfaz; y `dir="auto"`, para árabe o hebreo. Las vistas actuales lo aplican a
  su elemento, sin otro componente en medio.
- Toda reseña trae también `languageSource`: no es un dato sensible y evita dos formas de la misma respuesta. Solo lo usa el formulario de su autor.
- `ContentLanguageLabel` muestra el nombre junto a la fecha si el idioma se conoce y difiere del `locale`. Es texto pequeño y apagado, sin bandera (una
  bandera es un país, no un idioma), con su propio `lang`.
- Etiqueta en `CommentRow`, `ReviewIndex`, `ReviewArticle` y la página de un comentario. Feeds, Inicio y Actividad llevan solo `lang`: sus filas ya
  tienen metadatos densos y enlazan al texto completo.

### D7. Carga del modelo

`eld` se importa de forma dinámica en la primera escritura y la promesa se reutiliza. La carga ocupa el hilo una vez por instancia (261 ms en la medición);
no se carga en el arranque para no gastar memoria en procesos que no publican. No debe llegar al paquete del cliente: el módulo vive en `services/` y el
selector usa solo la lista de D4.

### D8. Relleno de lo publicado

`scripts/backfill-content-language.ts` recorre las filas con `language IS NULL` por lotes de id, con `--dry-run` que informa de conteos por idioma, sin
textos. Se puede repetir. `trg_review_touch` actualizaría `updated_at`, y Actividad, el feed y el perfil ordenan por esa fecha: el script desactiva ese
trigger dentro de cada transacción de `review`, como ya hicieron las migraciones 0111 y 0114, y lo reactiva antes de confirmar.

### D9. Privacidad

El idioma se deduce de un texto ya público y no sale del servidor. Se guarda por texto, no se construye un perfil de idiomas de la persona. Privacidad y
la exportación lo mencionan.

## Risks / Trade-offs

- **[Etiqueta equivocada en un comentario, sin corrección manual]** → mínimo de D2; al editar se vuelve a detectar. Si resulta frecuente, se reutiliza el
  selector de reseñas.
- **[Muestra propia y pequeña]** → conjunto de casos versionado como test, ampliable con errores reales reescritos, nunca copiando textos de usuarios.
- **[57 MB más por instancia]** → modelo mínimo y carga diferida; se vuelve a medir sobre el build de producción.
- **[Una lectura olvida `language`]** → el `default(null)` lo ocultaría: un test por superficie comprueba el valor, no solo la forma.
- **[Bloqueo de `review` durante el relleno]** → lotes cortos y ejecución antes del lanzamiento o en baja actividad.
- **[Dependencia de un solo mantenedor]** → aislada tras una función; se puede sustituir sin tocar datos ni API.

## Migration Plan

1. Aplicar la migración, aditiva y compatible con el código anterior.
2. Desplegar el código.
3. Ejecutar el relleno con `--dry-run`, revisar los conteos y ejecutarlo de verdad.

Para revertir basta con volver al código anterior: las columnas sobran sin estorbar.

## Open Questions

Ninguna que bloquee la implementación. Descontar títulos (D2) se decide con el conjunto de casos.
