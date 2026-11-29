## 1. Distribución

- [x] 1.1 `page.tsx`: cuadrícula desde `lg` (`4fr/8fr`, `xl` `3fr/9fr`). Migas, título, pestañas y aviso de valores
      ignorados a todo el ancho; columna de filtros a la izquierda; campo principal, criterios y resultados o introducción
      a la derecha. Quitar el `max-w-5xl` interior.
- [x] 1.2 Columna `sticky` bajo la cabecera, con alto máximo de la ventana, secciones con desplazamiento propio y pie fijo
      (design D2 y D4).
- [x] 1.3 Por debajo de `lg`, una sola columna: campo principal, barra con «Editar búsqueda», filtros recogidos y
      resultados.
- [x] 1.4 `loading.tsx` con la misma cuadrícula (design D7).

## 2. Formulario repartido

- [x] 2.1 Extraer el campo principal (`q`, `exact` y Buscar) a un componente cliente con `form={formId}`. El `id` lo
      comparten la página y el formulario.
- [x] 2.2 El recuento escucha `input` y `change` del campo principal (un evento o un contexto común) y `countCriteria`
      incluye los controles asociados.
- [x] 2.3 Quitar el campo principal de los grupos y renombrar los grupos: Artistas, de Identidad a Tipo de artista; Álbumes, de
      Identidad a Artista; Canciones, de Identidad a Artista y álbum (es/en).
- [x] 2.4 Mover la introducción del formulario a la columna derecha (design D6).

## 3. Secciones y pie

- [x] 3.1 Cada grupo como `<details>` y `<summary>`: nombre, cifra en ámbar y chevrón. El `<fieldset>` conserva la
      `<legend>` en `sr-only`. La etiqueta «solo lo ya cargado» va en el `summary` de Del catálogo.
- [x] 3.2 Apertura inicial: abiertas las secciones con valor en la URL y, sin búsqueda, las dos primeras.
- [x] 3.3 Campos uno por fila desde `lg`; dos columnas desde `md` por debajo de `lg`.
- [x] 3.4 Pie: cifra de criterios, «Quitar todo» (solo con criterios) y «Aplicar». Por debajo de `lg` se pega al pie de
      la pantalla mientras los filtros están visibles.
- [x] 3.5 Al enviar con un error, abrir la sección del primer campo inválido antes de enfocarlo.

## 4. Criterios y apertura

- [x] 4.1 `AdvancedSearchDisclosure`: desde `lg`, siempre visible (`hidden lg:block` en lugar del atributo `hidden`);
      «Editar búsqueda» con `lg:hidden`.
- [x] 4.2 `openAdvancedSearchForm(field)` abre el `<details>` que contiene el campo y luego lo enfoca. Lo usan las
      sugerencias de la búsqueda amplia.
- [x] 4.3 `CriteriaChips` con «Quitar todo» al final. Desde `lg`, sin caja y entre el campo principal y los resultados.

## 5. Textos, tests y documentación

- [x] 5.1 `messages/{es,en}/catalog.json`: `filters`, `apply`, `clearAll`, `landingTitle` (por tipo) y los nombres nuevos
      de los grupos; `pnpm run i18n:client-messages`.
- [x] 5.2 Tests:
      - `AdvancedSearchForm.test.tsx`: el campo principal fuera del `<form>` se envía y se cuenta, la apertura inicial de
        las secciones, y un error en una sección cerrada la abre.
      - `CriteriaChips.test.tsx`: «Quitar todo».
      - Disclosure: abrir la sección de un campo.
- [x] 5.3 `docs/05-features/catalog-browsing.md`: la columna de filtros, el campo principal, las secciones y lo que queda
      para la fase 3.
- [x] 5.4 `pnpm run verify` y `pnpm run build`.
- [x] 5.5 Navegador a 1440, 1024, 820 y 390 px en las tres pestañas, con y sin búsqueda, y en vista Tabla a 1024 px.
      Comprobar el teclado en las secciones, una sugerencia de la búsqueda amplia y el envío sin JavaScript.
