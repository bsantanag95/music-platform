"use client";

import { AppImage } from "@/components/ui/AppImage";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState, useEffect, useCallback, type ReactNode } from "react";
import { getReleaseGroupCover } from "@/lib/api/catalog";
import { queryKeys } from "@/lib/query/keys";
import { Skeleton } from "@/components/ui/Skeleton";
import { DiscPlaceholder } from "./DiscPlaceholder";

interface LazyCoverImageProps {
  releaseGroupId: string;
  coverLabel: string;
  className?: string;
  /** Qué mostrar si el disco no tiene carátula (o no se pudo cargar); por defecto, la silueta del disco. */
  fallback?: ReactNode;
}

import type { Cover } from "@/lib/api/schemas/catalog";

const VISIBILITY_MARGIN = "200px";
const MAX_QUERY_RETRIES = 2;
const MAX_IMAGE_RETRIES = 2;
const BACKOFF_DELAYS = [250, 750];

// Cliente porque resuelve la carátula después del primer render (carga
// progresiva por álbum, ver Etapa 3.2). Consulta el endpoint cover-only del
// release-group vía `src/lib/api/catalog.ts` + TanStack Query: resuelve la
// carátula con un HEAD a Cover Art Archive sin ingestar el tracklist (0
// llamadas a MusicBrainz), y consume la URL `cover` con `AppImage` (el wrapper
// de `next/image`), sin construir URLs de Cover Art Archive manualmente.
//
// Resiliencia: limita reintentos de consulta (máx 2 con backoff) y errores
// de carga de imagen (máx 2 reintentos visuales). Tras agotar intentos,
// muestra placeholder estable sin loops de requests.
export function LazyCoverImage({ releaseGroupId, coverLabel, className = "", fallback }: LazyCoverImageProps) {
  const t = useTranslations("catalog.artist");
  const [imageRetries, setImageRetries] = useState(0);
  // La carátula se resuelve recién cuando la tarjeta entra (o se acerca) al área visible
  // (openspec: redesign-artist-page, D5): 200 discos sin resolver no disparan 200 requests.
  const [target, setTarget] = useState<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (visible || !target) return;
    if (typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: VISIBILITY_MARGIN },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [target, visible]);

  const { data, isLoading, isError } = useQuery<Cover>({
    queryKey: queryKeys.releaseGroupCover(releaseGroupId),
    queryFn: () => getReleaseGroupCover(releaseGroupId),
    enabled: visible,
    retry: (failureCount) => failureCount < MAX_QUERY_RETRIES,
    retryDelay: (failureCount) => {
      const index = Math.min(failureCount, BACKOFF_DELAYS.length - 1);
      return BACKOFF_DELAYS[index] as number;
    },
  });

  // Resetear estado de imagen cuando cambia el releaseGroupId
  useEffect(() => {
    setImageRetries(0);
  }, [releaseGroupId]);

  const handleImageError = useCallback(() => {
    setImageRetries((prev) => prev + 1);
  }, []);

  // Determinar si se agotaron los reintentos
  const imageError = imageRetries > MAX_IMAGE_RETRIES;

  // Antes de entrar en pantalla, o durante la consulta: el skeleton hace de centinela.
  if (!visible || isLoading) {
    return (
      <div ref={setTarget} className={className}>
        <Skeleton variant="disc" ariaLabel={t("coverLoading")} className="size-full" />
      </div>
    );
  }

  // Error de consulta después de reintentos
  if (isError) {
    if (fallback) return <>{fallback}</>;
    return <DiscPlaceholder alt={t("coverFailed")} className={className} />;
  }

  const cover = data?.cover;

  // Sin carátula disponible
  if (!cover) {
    if (fallback) return <>{fallback}</>;
    return <DiscPlaceholder alt={t("coverPlaceholderAlt")} className={className} />;
  }

  // Error de imagen después de reintentos
  if (imageError) {
    if (fallback) return <>{fallback}</>;
    return <DiscPlaceholder alt={t("coverFailed")} className={className} />;
  }

  // La fuente (`front-250`) mide 250 px: no tiene sentido declarar anchos de
  // viewport que pidan variantes mayores (openspec: mirror-cover-art). Se
  // acota el escritorio a 250 px y el móvil a una fracción que no supera la
  // fuente.
  return (
    <div className={`relative overflow-hidden rounded ${className}`}>
      <AppImage
        key={`cover-${releaseGroupId}-${imageRetries}`}
        src={cover}
        alt={coverLabel ?? ""}
        fill
        sizes="(min-width: 1024px) 250px, (min-width: 640px) 33vw, 50vw"
        className="object-cover"
        loading="lazy"
        onError={handleImageError}
      />
    </div>
  );
}