import { CoverThumb } from "@/components/catalog/CoverThumb";
import { AppImage } from "@/components/ui/AppImage";
import { isPhotoSide, type DuelEntityType } from "@/lib/duels";
import type { DuelSideView } from "@/services/duels/duels";

/** Foto, carátula o iniciales de un participante, en un cuadrado. Decorativa: el nombre va al lado. */
export function SideThumb({ side, entityType, className }: { side: DuelSideView; entityType: DuelEntityType; className: string }) {
  const initials = <span className="absolute inset-0 grid place-items-center font-display text-[0.65rem] font-bold text-white/85">{side.initials}</span>;
  return (
    <span aria-hidden="true" className={`relative block shrink-0 overflow-hidden ${className}`} style={{ backgroundColor: side.color }}>
      {!side.imageUrl ? (
        initials
      ) : isPhotoSide(entityType, side.imageKind) ? (
        <AppImage src={side.imageUrl} alt="" fill sizes="64px" className="object-cover object-[center_25%]" />
      ) : (
        <CoverThumb cover={side.imageUrl} label="" className="size-full" fallback={initials} />
      )}
    </span>
  );
}
