"use client";

import { AppImage } from "@/components/ui/AppImage";
import { useState, useEffect, useCallback } from "react";
import { DiscPlaceholder } from "./DiscPlaceholder";

interface AlbumCoverProps {
  cover: string | null;
  coverLabel: string;
  coverPlaceholderAlt: string;
  coverFailed?: string;
  className?: string;
  /**
   * Portada principal de la página (álbum, canción): es el LCP, así que se pide de inmediato y sin `loading="lazy"`; si no,
   * el navegador espera al diseño para pedirla (medido: +1,5 s de LCP en móvil).
   */
  priority?: boolean;
}

const MAX_IMAGE_RETRIES = 2;

// Componente de presentación para la carátula del álbum. Usa `AppImage`
// (el wrapper de `next/image`) y la URL proporcionada por el backend
// (miniatura de 250px). No construye URLs de Cover Art Archive manualmente.
//
// Resiliencia: maneja errores de carga de imagen con máximo 2 reintentos
// visuales. Tras agotar intentos, muestra placeholder estable.
export function AlbumCover({
  cover,
  coverLabel,
  coverPlaceholderAlt,
  coverFailed,
  className = "",
  priority = false,
}: AlbumCoverProps) {
  const [imageRetries, setImageRetries] = useState(0);

  // Resetear estado cuando cambia la URL de carátula
  useEffect(() => {
    setImageRetries(0);
  }, [cover]);

  const handleImageError = useCallback(() => {
    setImageRetries((prev) => prev + 1);
  }, []);

  // Determinar si se agotaron los reintentos
  const imageError = imageRetries > MAX_IMAGE_RETRIES;

  // Sin carátula disponible
  if (!cover) {
    return <DiscPlaceholder alt={coverPlaceholderAlt} className={className} />;
  }

  // Error de imagen después de reintentos
  if (imageError) {
    return <DiscPlaceholder alt={coverFailed ?? coverPlaceholderAlt} className={className} />;
  }

  return (
    <div className={`relative overflow-hidden rounded ${className}`}>
      <AppImage
        key={`cover-${cover}-${imageRetries}`}
        src={cover}
        alt={coverLabel}
        fill
        sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
        className="object-cover"
        priority={priority}
        onError={handleImageError}
      />
    </div>
  );
}
