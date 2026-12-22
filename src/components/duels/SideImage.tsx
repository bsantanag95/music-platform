import { CoverThumb } from "@/components/catalog/CoverThumb";
import { AppImage } from "@/components/ui/AppImage";
import type { DuelSideView } from "@/lib/api/schemas/duels";
import { isPhotoSide, type DuelEntityType } from "@/lib/duels";

// La imagen que llena el lado de un duelo, compartida por la tarjeta de duelo y los cruces en vivo (openspec: redesign-live-page). Un artista
// llena el lado con su foto; un disco o una canción muestra su carátula a su tamaño de miniatura, nunca ampliada, sobre el color del lado.
// Sin imagen, las iniciales. Decorativa: el nombre va encima.

export function SideImage({
  view,
  entityType,
  dimmed,
  sizes = "(min-width: 640px) 400px, 100vw",
  coverClass = "size-36 sm:size-40",
  initialsClass = "text-8xl",
}: {
  view: Pick<DuelSideView, "imageUrl" | "imageKind" | "initials">;
  entityType: DuelEntityType;
  /** El lado que no se eligió. */
  dimmed: boolean;
  /** Ancho real de la foto, para no bajar de más. */
  sizes?: string;
  /** Tamaño de la carátula: hasta 250 px, por licencia. */
  coverClass?: string;
  initialsClass?: string;
}) {
  const dim = dimmed ? "saturate-[.3] brightness-[.55]" : "";
  if (isPhotoSide(entityType, view.imageKind)) {
    return view.imageUrl ? (
      <AppImage src={view.imageUrl} alt="" fill sizes={sizes} className={`object-cover object-[center_25%] ${dim}`} />
    ) : (
      <span aria-hidden="true" className={`absolute inset-0 flex items-center justify-center font-display font-bold text-white/85 ${initialsClass} ${dim}`}>
        {view.initials}
      </span>
    );
  }
  return (
    <span aria-hidden="true" className={`absolute inset-0 flex items-center justify-center pb-10 ${dim}`}>
      <CoverThumb
        cover={view.imageUrl}
        label=""
        className={`rounded shadow-lg ${coverClass}`}
        fallback={<span className={`flex items-center justify-center rounded bg-black/25 font-display text-5xl font-bold text-white/85 ${coverClass}`}>{view.initials}</span>}
      />
    </span>
  );
}
