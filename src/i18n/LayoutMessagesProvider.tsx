"use client";

import { NextIntlClientProvider } from "next-intl";
import type { ComponentProps } from "react";

/**
 * Proveedor de textos del layout raíz. Es un módulo cliente propio y solo lo
 * importa `layout-client-messages.tsx` para que la referencia de cliente que
 * Next registra para el layout no la comparta ninguna página: Next 15 funde en el
 * manifiesto de cada página los de todas las entradas de `app/[locale]` (el
 * layout y la página de Inicio) y, si una referencia aparece en ambas, gana la de
 * Inicio, así que cada página descargaba el JavaScript de Inicio
 * (docs/06-operations/frontend-performance.md).
 */
export function LayoutMessagesProvider(props: ComponentProps<typeof NextIntlClientProvider>) {
  return <NextIntlClientProvider {...props} />;
}
