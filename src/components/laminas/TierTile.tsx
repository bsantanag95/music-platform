import { CoverThumb } from "@/components/catalog/CoverThumb";
import type { TierListItem } from "@/lib/api/schemas/laminas";

// Cuadro de un ítem de una tier list (openspec: add-tier-list-kinds): su carátula o imagen o, sin ella (un artista sin discos, un elemento
// propio sin imagen o con la imagen retirada por la moderación), una ficha con su nombre (en una personalizada, el texto para la imagen).
// Sin hooks: sirve en el editor y en la vista pública.

export function TierTile({ item, className = "" }: { item: TierListItem; className?: string }) {
  if (item.target.coverThumbUrl) return <CoverThumb cover={item.target.coverThumbUrl} label="" className={`${className} rounded`} />;
  return (
    <span aria-hidden className={`${className} flex items-center justify-center overflow-hidden rounded border border-ink-border bg-ink p-1`}>
      <span className="line-clamp-3 hyphens-auto break-words text-center font-display text-[0.6875rem] leading-tight text-paper">{item.custom?.imageTitle ?? item.target.title}</span>
    </span>
  );
}
