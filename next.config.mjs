import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import createNextIntlPlugin from "next-intl/plugin";
import { securityHeaders } from "./src/lib/http/security-headers.mjs";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Raíz fija del proyecto para Turbopack (`pnpm dev`) y el trazado de archivos del build. Sin esto, en un worktree
  // de `.claude/worktrees/` Next ve dos `pnpm-lock.yaml` y toma como raíz el repositorio principal: compila y vigila
  // archivos de otra copia, y sus recompilaciones abortan navegaciones (docs/06-operations/dev-server.md).
  turbopack: { root: dirname(fileURLToPath(import.meta.url)) },
  // Sin el explorador de segmentos de las devtools de Next (solo existe en `next dev`): envuelve cada página en
  // `SegmentViewNode`, que la deja como segundo hijo de un fragmento, y en la primera carga tras arrancar el servidor esa
  // bifurcación salía duplicada en el HTML del servidor; todos los ids de `useId` de la página dejaban de coincidir con
  // los del cliente (aviso de hidratación en Inicio con sesión que desaparecía al recargar; docs/06-operations/dev-server.md).
  experimental: { devtoolSegmentExplorer: false },
  serverExternalPackages: ["sharp"],
  // Las imágenes de compartir leen las fuentes de la marca del disco (openspec: add-share-foundation);
  // sin esto el build de producción no las incluye junto al route handler.
  outputFileTracingIncludes: {
    "/api/share/image/[kind]/[ref]": ["./assets/fonts/**/*"],
  },
  // El dominio público del storage no es un secreto (aparece en cada URL
  // servida y en `remotePatterns`); se expone al cliente para que `AppImage`
  // pueda decidir si saltea el optimizador (openspec: mirror-cover-art).
  env: {
    STORAGE_PUBLIC_DOMAIN: process.env.STORAGE_PUBLIC_DOMAIN ?? "",
  },
  // Headers de seguridad en todas las respuestas, páginas y API (docs/06-operations/security.md).
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders({ dev: process.env.NODE_ENV !== "production" }) },
      // Archivos de `public/hero/` sin huella en el nombre: un día fresco y una semana sirviéndose mientras se revalida
      // (regenerar el mosaico se ve como mucho un día después). Sin esto Next los sirve con `max-age=0`.
      {
        source: "/hero/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }],
      },
    ];
  },
  // Las Láminas se publicaban en `/laminas` (slug en español); las rutas de página son en inglés
  // (conventions.md), así que ahora viven en `/cards`. Los enlaces ya compartidos redirigen para siempre.
  async redirects() {
    return [
      // «Jugar» pasó a ser «Torneos» (openspec: split-play-hub-phase1).
      { source: "/:locale(es|en)/play", destination: "/:locale/tournaments", permanent: true },
      { source: "/:locale(es|en)/me/laminas", destination: "/:locale/me/cards", permanent: true },
      { source: "/:locale(es|en)/me/laminas/:id", destination: "/:locale/me/cards/:id", permanent: true },
      { source: "/:locale(es|en)/users/:username/laminas/:id", destination: "/:locale/users/:username/cards/:id", permanent: true },
    ];
  },
  images: {
    // El optimizador sigue activo por defecto. archive.org no envía
    // `Cache-Control`, así que el camino de hotlink aprovecha una caché larga.
    minimumCacheTTL: 60 * 60 * 24 * 30, // 30 días
    remotePatterns: [
      {
        protocol: "https",
        hostname: "coverartarchive.org",
      },
      {
        protocol: "https",
        hostname: "archive.org",
      },
      {
        protocol: "https",
        hostname: "*.archive.org",
      },
      // Fotos de artista: solo miniaturas de Wikimedia Commons (licencia libre verificada,
      // ADR 0021). La ruta excluye los archivos locales de cada Wikipedia
      // (`/wikipedia/en/…`), que pueden ser imágenes de uso justo.
      {
        protocol: "https",
        hostname: "thumb.wikimedia.org",
        pathname: "/wikipedia/commons/**",
      },
      {
        protocol: "https",
        hostname: "upload.wikimedia.org",
        pathname: "/wikipedia/commons/**",
      },
      ...(process.env.STORAGE_PUBLIC_DOMAIN
        ? [
            {
              protocol: "https",
              hostname: process.env.STORAGE_PUBLIC_DOMAIN,
            },
          ]
        : []),
    ],
  },
};

export default withNextIntl(nextConfig);
