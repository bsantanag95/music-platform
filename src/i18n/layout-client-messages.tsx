import type { ReactNode } from "react";
import { getLocale, getMessages, getNow, getTimeZone } from "next-intl/server";
import manifest from "./client-messages.json";
import { LayoutMessagesProvider } from "./LayoutMessagesProvider";
import { pickMessages, type Messages } from "./pick-messages";

// Proveedor de textos del layout raíz (openspec: trim-client-messages, ADR 0048).
// Vive aparte de `client-messages.tsx` porque ese módulo lo importan las páginas
// (`withClientMessages`), Inicio incluida: si el layout y una página comparten una
// referencia de cliente, Next 15 le asigna en todas las páginas los chunks de
// Inicio (docs/06-operations/frontend-performance.md). Este módulo solo debe
// importarlo `src/app/[locale]/layout.tsx`; `layout-client-imports.test.ts` lo
// comprueba.

/**
 * Textos del layout raíz: los que piden la cabecera, el menú, el pie y las
 * páginas de error. Se llama igual que el de las páginas porque el análisis de
 * `client-messages.json` busca `<ClientMessages scope="layout">` en el layout.
 */
export async function ClientMessages({ scope, children }: { scope: "layout"; children: ReactNode }) {
  const messages = pickMessages((await getMessages()) as Messages, manifest[scope]);
  // Lo mismo que hace el `NextIntlClientProvider` de servidor de next-intl: locale,
  // zona y `now` de `src/i18n/request.ts` (la app no configura `formats`).
  const [locale, timeZone, now] = await Promise.all([getLocale(), getTimeZone(), getNow()]);
  return (
    <LayoutMessagesProvider locale={locale} timeZone={timeZone} now={now} messages={messages}>
      {children}
    </LayoutMessagesProvider>
  );
}
