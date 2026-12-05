"use client";

import { RouteError, type RouteErrorProps } from "@/components/ui/RouteError";

export default function SongError(props: RouteErrorProps) {
  return (
    <main className="mx-auto flex min-h-[50vh] max-w-2xl items-center px-4">
      <RouteError {...props} />
    </main>
  );
}
