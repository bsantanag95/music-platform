import { CoverThumb } from "@/components/catalog/CoverThumb";
import type { BracketFace as Face } from "@/lib/api/schemas/laminas";

// Cara de un participante en chico (openspec: redesign-bracket-play): su foto o su carátula y, sin imagen o si falla, sus iniciales
// sobre su color. Decorativa: el nombre va siempre al lado. `dimmed` apaga al que perdió sin bajar el contraste de las iniciales.

export function BracketFace({ face, className = "size-9 text-sm", dimmed = false }: { face: Face; className?: string; dimmed?: boolean }) {
  return (
    <span aria-hidden="true" className={`shrink-0 ${dimmed ? "brightness-75 grayscale" : ""}`}>
      <CoverThumb
        cover={face.imageUrl}
        label=""
        className={className}
        fallback={
          <span className={`flex items-center justify-center rounded font-display font-bold text-white ${className}`} style={{ backgroundColor: face.color }}>
            {face.initials}
          </span>
        }
      />
    </span>
  );
}
