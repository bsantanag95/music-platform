"use client";

import { RouteError, type RouteErrorProps } from "@/components/ui/RouteError";

// Error inesperado en la página de artista o en cualquiera de sus pestañas (openspec:
// redesign-artist-page).
export default function ArtistError(props: RouteErrorProps) {
  return (
    <main className="mx-auto flex min-h-[50vh] max-w-2xl items-center px-4">
      <RouteError {...props} />
    </main>
  );
}
