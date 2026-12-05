"use client";

import type { ComponentProps } from "react";
import { Link } from "@/i18n/navigation";

/**
 * El `Link` de `@/i18n/navigation` para el código de servidor del armazón de `[locale]` (pie, página de no encontrado).
 * Es un módulo cliente propio para que `Link` no sea una referencia de cliente que el armazón comparta con la página de
 * Inicio: Next 15 funde en el manifiesto de cada página los de todas las entradas de `app/[locale]` y, si una referencia
 * está también en Inicio, las páginas que no la usan por su cuenta descargan el JavaScript de Inicio
 * (docs/06-operations/frontend-performance.md). Lo comprueba `src/app/[locale]/layout-client-imports.test.ts`.
 */
export function ShellLink(props: ComponentProps<typeof Link>) {
  return <Link {...props} />;
}
