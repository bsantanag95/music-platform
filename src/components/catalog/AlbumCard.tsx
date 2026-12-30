"use client";

import { Link } from "@/i18n/navigation";
import { albumHref } from "@/lib/catalog-links";
import { AlbumCardMenu } from "./AlbumCardMenu";
import { CoverThumb } from "./CoverThumb";
import { LazyCoverImage } from "./LazyCoverImage";
import type { ReleaseGroup } from "@/lib/api/schemas/catalog";

interface AlbumCardProps {
  releaseGroup: ReleaseGroup;
  /** Sin él, la línea de datos es solo el año (cuando todos los discos de la sección son del mismo tipo). */
  categoryLabel?: string;
  coverLabel: string;
  /** Hay sesión: el menú de acciones pide las marcas del disco y habilita Guardar/Seguir en "Ver en listas". */
  authenticated?: boolean;
  /** Ubicación del menú "…": `fixed` dentro de un contenedor con scroll (riel horizontal de Explorar). */
  menuPositioning?: "absolute" | "fixed";
  /** Fecha de lanzamiento ya formateada (p. ej. "24 oct"): reemplaza al año en la línea de datos. */
  releaseDateLabel?: string;
  /** Artista principal, en una línea bajo el título. */
  artistName?: string;
  /** Cifra del riel sobre la carátula ("★ 4,3", "12 reseñas"): lo que ubica al disco en esa sección. */
  stat?: React.ReactNode;
  /** Por qué está en esta sección ("Salón de la Fama de los Grammy, 1999"), bajo la línea de datos. */
  note?: string;
}

// Tarjeta de álbum de Explorar. Usa `Link` de next-intl para preservar el locale activo. El
// menú "…" de acciones del disco (openspec: extend-album-quick-actions) va en la esquina de la
// portada, fuera del `Link` (no anidado dentro de él): `AlbumCardMenu`.
export function AlbumCard({
  releaseGroup,
  categoryLabel,
  coverLabel,
  authenticated = false,
  menuPositioning = "absolute",
  releaseDateLabel,
  artistName,
  stat,
  note,
}: AlbumCardProps) {
  return (
    <div className="group/card relative flex w-full flex-col gap-2 rounded-lg border border-ink-border bg-ink-surface p-3 transition-colors hover:border-amber">
      <Link href={albumHref(null, releaseGroup.title, releaseGroup.id)} className="flex flex-col gap-2">
        <div className="relative">
          {releaseGroup.coverResolved ? (
            // Resuelta (URL conocida, ausencia confirmada o retirada): se
            // renderiza en la carga inicial, sin request por carátula.
            <CoverThumb
              cover={releaseGroup.coverThumbUrl}
              label={coverLabel}
              className="aspect-square w-full"
            />
          ) : (
            <LazyCoverImage
              releaseGroupId={releaseGroup.id}
              coverLabel={coverLabel}
              className="aspect-square w-full"
            />
          )}
          {stat ? (
            <span className="absolute bottom-1.5 left-1.5 rounded-md bg-ink/85 px-1.5 py-0.5 font-data text-[0.7rem] tabular-nums text-paper backdrop-blur-sm">
              {stat}
            </span>
          ) : null}
        </div>
        <div className="min-w-0">
          <h3 className="truncate font-display text-sm text-paper">{releaseGroup.title}</h3>
          {artistName ? <p className="truncate font-body text-xs text-paper-muted">{artistName}</p> : null}
          <p className="font-data text-xs text-paper-muted">
            {[releaseDateLabel ?? releaseGroup.firstReleaseYear, categoryLabel].filter(Boolean).join(" · ")}
          </p>
          {note ? <p className="mt-1 text-pretty font-body text-xs text-paper">{note}</p> : null}
        </div>
      </Link>
      <AlbumCardMenu item={releaseGroup} authenticated={authenticated} positioning={menuPositioning} />
    </div>
  );
}
