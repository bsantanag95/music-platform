import { useTranslations } from "next-intl";
import { AppImage } from "@/components/ui/AppImage";
import type { CommonsPhoto } from "@/lib/api/schemas/catalog-reports";

// Una foto de Commons con su crédito, para la vista previa de una sugerencia y la cola de curación (openspec:
// add-artist-photo-suggestions). Se muestra entera, sin recortar: hay que poder juzgarla.

const link = "text-amber underline underline-offset-4";

export function CommonsPhotoFigure({ photo, alt, label }: { photo: Omit<CommonsPhoto, "file">; alt: string; label?: string }) {
  const t = useTranslations("catalog.report.photo");
  return (
    <figure className="flex min-w-0 flex-col gap-1.5">
      {label && <span className="font-data text-xs text-paper-muted">{label}</span>}
      <div className="relative h-48 w-full overflow-hidden rounded border border-ink-border bg-ink">
        <AppImage src={photo.url} alt={alt} fill sizes="(min-width: 640px) 400px, 90vw" className="object-contain" />
      </div>
      <figcaption className="flex flex-col gap-0.5 break-words font-data text-xs text-paper-muted">
        <span>{photo.author ? t("author", { author: photo.author }) : t("noAuthor")}</span>
        {photo.licenseUrl ? (
          <a href={photo.licenseUrl} target="_blank" rel="noopener noreferrer license" className={link}>
            {photo.license}
          </a>
        ) : (
          <span>{photo.license}</span>
        )}
        <a href={photo.sourceUrl} target="_blank" rel="noopener noreferrer" className={link}>
          {t("filePage")}
        </a>
      </figcaption>
    </figure>
  );
}
