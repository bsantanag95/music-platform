import { getSessionAvatarUrl } from "@/services/auth/session-avatar";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { appOrigin } from "@/lib/share/app-url";
import { routing } from "@/i18n/routing";
import { Space_Grotesk, Source_Serif_4, IBM_Plex_Mono } from "next/font/google";
import { getMessages, getTimeZone } from "next-intl/server";
import { ClientMessages } from "@/i18n/layout-client-messages";
import { Providers } from "./providers";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { FooterSlot } from "@/components/layout/FooterSlot";
import { TimeZoneCookie } from "@/components/layout/TimeZoneCookie";
import { resolveSession } from "@/services/auth/sessions";
import { getUserPermissions } from "@/services/auth/authorization";
import { countUnseen, hasNewReleases } from "@/services/notifications/read";
import { isExploreEnabled } from "@/lib/config/discovery";
import "@/app/globals.css";

const display = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-display-raw",
  display: "swap",
});

const body = Source_Serif_4({
  subsets: ["latin"],
  variable: "--font-body-raw",
  display: "swap",
});

const data = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-data-raw",
  display: "swap",
  // Respaldo monoespaciado real en vez del Arial ajustado que calcula next/font: casi todas las monoespaciadas del sistema
  // (Courier New, Menlo, DejaVu/Droid Sans Mono) avanzan 0,6 em por carácter, igual que IBM Plex Mono, así que las fichas en
  // `font-data` cortan las líneas en el mismo punto antes y después de que llegue la fuente. Con Arial ajustado la ficha
  // del artista perdía una línea al cargar la fuente y movía la portada (CLS 0,12 en móvil). Consolas (0,55 em) no va.
  adjustFontFallback: false,
  fallback: ["Courier New", "monospace"],
});

export async function generateMetadata(): Promise<Metadata> {
  const messages = await getMessages();
  const common = messages.common as { appName: string; tagline: string };

  return {
    // Base de las URL absolutas de los metadatos de compartir (spec share-metadata): sin ella, `og:image`
    // saldría relativa y los crawlers no la resuelven.
    metadataBase: new URL(appOrigin()),
    title: common.appName,
    description: common.tagline,
    alternates: {
      languages: {
        es: `/es`,
        en: `/en`,
      },
    },
  };
}

export default async function RootLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  // El middleware no pasa por `/favicon.ico`, `/uploads/…`, `/hero/…` ni `/api/…`: si no existe un archivo o una
  // ruta, la petición llegaba acá con ese primer segmento como idioma y se renderizaba la página entera (sesión,
  // consultas, `<html lang="favicon.ico">`) con un 200. Un idioma desconocido responde 404 sin tocar la base.
  if (!(routing.locales as readonly string[]).includes(locale)) notFound();
  const session = await resolveSession();
  const exploreEnabled = isExploreEnabled();
  const publicUser = session?.user
    ? {
        id: session.user.id,
        username: session.user.username,
        displayName: session.user.displayName,
      }
    : null;
  // Foto de perfil para el menú de usuario del Header (monograma si no hay).
  const avatarUrl = session?.user ? await getSessionAvatarUrl(session.user.avatarImageId) : null;
  const platformPermissions = session?.user ? await getUserPermissions(session.user.id) : [];
  // Campana del Header: entradas de la bandeja sin ver. El corte de los
  // seguidores por día depende de la zona del usuario, igual que en el
  // cliente (openspec: add-notifications-core, D5 y D7). El punto de
  // "Novedades" es aparte y no suma al contador (D8 de la Fase 2).
  const timeZone = session?.user ? await getTimeZone() : undefined;
  const [notificationCount, newReleases] = session?.user
    ? await Promise.all([
        countUnseen(session.user.id, timeZone),
        hasNewReleases(session.user.id),
      ])
    : [0, false];

  return (
    <html
      lang={locale}
      className={`${display.variable} ${body.variable} ${data.variable}`}
    >
      <body>
        {/* Solo los textos de la cabecera, el menú, el pie y las páginas de error;
            cada página suma los suyos con `withClientMessages` (openspec:
            trim-client-messages). */}
        <ClientMessages scope="layout">
          {/* `Providers` envuelve también al Header: la campana es una consulta
              de TanStack Query y necesita el mismo cliente que las páginas. */}
          <Providers>
            <span id="top" aria-hidden="true" />
            <TimeZoneCookie />
            <Header
              user={publicUser ? { ...publicUser, avatarUrl } : null}
              exploreEnabled={exploreEnabled}
              notificationCount={notificationCount}
              newReleases={newReleases}
              platformPermissions={platformPermissions}
            />
            {children}
            <FooterSlot
              full={<Footer user={publicUser} exploreEnabled={exploreEnabled} />}
              minimal={<Footer variant="minimal" />}
            />
          </Providers>
        </ClientMessages>
      </body>
    </html>
  );
}
