# Accesibilidad

`e2e/a11y.e2e.ts` abre las páginas en un navegador real y las revisa con [axe](https://github.com/dequelabs/axe-core) (WCAG 2.0, 2.1 y 2.2
niveles A y AA, más sus buenas prácticas). Falla si encuentra algo. En el CI es la parte `accesibilidad` del job `e2e`.

## Qué recorre

- Las páginas públicas, sin sesión y con sesión, y las propias (`/me/…`, moderación, curación), en escritorio (1280×900) y móvil (390×844).
- Los menús y diálogos de las páginas con más controles, abiertos uno por uno. De ahí se descuenta lo que ya falla con todo cerrado y las zonas
  táctiles que el propio menú tapa.

La cuenta `e2e_accesible` tiene todos los roles y crea contenido de cada tipo antes de empezar: una página vacía no muestra casi nada que
revisar. La aplicación solo tiene tema oscuro, así que no hay una pasada en claro.

```bash
pnpm run test:e2e a11y                      # todo
pnpm run test:e2e a11y -g "los menús"       # solo menús y diálogos
```

Cada corrida deja el detalle (página, regla, elemento) en `e2e/.a11y/*.json`. Una página nueva se suma a las listas del propio archivo.

## Qué no detecta

axe ve contraste, nombres, roles, estructura y tamaño de las zonas táctiles. **No** prueba el orden del foco, si un menú se maneja con el teclado ni
si lo que lee un lector de pantalla se entiende: eso se revisa a mano al cambiar un control. Quedan sin cubrir, por falta de datos sembrados, los
créditos y ediciones de un disco, los integrantes de una banda, el resumen anual y el alta de lanzamientos en curación.

## Reglas al escribir una pantalla

- **Color.** El petróleo como texto es `text-petrol-text`; `petrol` y `petrol-hover` son para bordes y fondos. El texto secundario es
  `text-paper-muted` sin transparencia: con `/70` baja de 4,5:1. Para apagar un elemento se cambia su color o el de su barra, no la opacidad de
  todo el bloque.
- **Nombre accesible.** Contiene el texto que se ve, para quien maneja la página con la voz. Si un botón agrupa varios textos (un voto, una
  pestaña con su contador), el nombre va con `NamedContent` (`src/components/ui/NamedContent.tsx`), no con un `aria-label` que diga otra cosa.
- **Zonas táctiles.** Mínimo 24×24 px. Un enlace de texto chico gana alto sin mover nada con `-my-1 py-1`.
- **Encabezados.** Una página tiene un `h1` y no salta niveles. Las tarjetas que cuelgan del `h1` van en `h2` (`headingLevel` en `ListCard`).
- **Imagen decorativa.** Sin texto alternativo no lleva `role="img"`. Una carátula que repite el enlace del título va con `aria-hidden` y
  `tabIndex={-1}`.
- **`role="option"`** no contiene botones: la opción es el control.
