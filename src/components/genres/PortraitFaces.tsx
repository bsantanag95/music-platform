import { Link } from "@/i18n/navigation";
import { AppImage } from "@/components/ui/AppImage";
import { artistHref } from "@/lib/catalog-links";
import type { ArtistPortrait } from "@/services/discovery/family-portraits";

// Hasta tres fotos de artistas en fila, cada una con su nombre y su enlace. La usan la página de género y la vista de familia de Explorar. Quien la
// muestra pone el alto y los créditos (`PhotoCredits`), que la licencia de las fotos exige.

/** Columnas según cuántos retratos haya: el primero, más ancho. En el teléfono caben dos. */
const FACE_COLUMNS = ["grid-cols-1", "grid-cols-[1.4fr_1fr]", "grid-cols-[1.5fr_1fr] sm:grid-cols-[1.55fr_1fr_1fr]"];

export function PortraitFaces({ portraits, label, className }: { portraits: readonly ArtistPortrait[]; label: string; className: string }) {
  return (
    <ul aria-label={label} className={`grid gap-1.5 overflow-hidden rounded-lg ${className} ${FACE_COLUMNS[portraits.length - 1] ?? ""}`}>
      {portraits.map((portrait, i) => (
        <li key={portrait.id} className={`relative min-w-0 overflow-hidden bg-ink-surface ${i === 2 ? "max-sm:hidden" : ""}`}>
          <Link href={artistHref(portrait.name, portrait.id)} className="group absolute inset-0 isolate focus-visible:outline-offset-[-4px]">
            <AppImage
              src={portrait.photoUrl}
              alt=""
              fill
              priority={i === 0}
              sizes={i === 0 ? "(min-width: 1024px) 22rem, 60vw" : "(min-width: 1024px) 14rem, 40vw"}
              className="-z-10 object-cover brightness-[.94] saturate-[.82] transition-[filter] duration-300 group-hover:brightness-100 group-hover:saturate-100"
              style={{ objectPosition: portrait.focus ?? "50% 22%" }}
            />
            {/* Velo bajo el nombre: garantiza su contraste sobre cualquier foto. */}
            <span aria-hidden="true" className="absolute inset-x-0 bottom-0 -z-10 h-1/2 bg-gradient-to-t from-ink via-ink/60 to-transparent" />
            <span className="absolute inset-x-0 bottom-0 p-3 font-display text-base font-medium leading-tight text-paper transition-colors group-hover:text-amber group-focus-visible:text-amber lg:p-3.5">
              {portrait.name}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
