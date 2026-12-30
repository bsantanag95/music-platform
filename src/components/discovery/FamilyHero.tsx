import { useTranslations } from "next-intl";
import { PhotoCredits } from "@/components/duels/PhotoCredits";
import { PortraitFaces } from "@/components/genres/PortraitFaces";
import { Link } from "@/i18n/navigation";
import type { ArtistPortrait } from "@/services/discovery/family-portraits";

// Cabecera de la vista de una familia en Explorar (openspec: redesign-explore-cross-phase3, D6): su nombre, el título del listado, las fotos de sus
// artistas y, en los sonidos, la página de su género. Sin cifras. Sin fotos queda solo el texto.

interface FamilyHeroProps {
  name: string;
  heading: string;
  portraits: readonly ArtistPortrait[];
  /** Página del género que da nombre a la familia; solo los sonidos la tienen. */
  genrePage?: { href: string; label: string };
}

/** «Canción y folclore de Europa» en el tamaño grande ocuparía tres líneas y empujaría los discos. */
const LONG_NAME = 14;

export function FamilyHero({ name, heading, portraits, genrePage }: FamilyHeroProps) {
  const t = useTranslations("catalog.explore");
  return (
    <header className={`w-full ${portraits.length > 0 ? "grid gap-3 md:grid-cols-2 md:items-end md:gap-8" : ""}`}>
      <div className="flex min-w-0 flex-col items-start gap-2">
        <span aria-hidden="true" className={`text-balance font-display font-bold leading-none tracking-[-0.035em] text-paper [overflow-wrap:anywhere] ${name.length > LONG_NAME ? "text-3xl lg:text-5xl" : "text-5xl lg:text-6xl"}`}>
          {name}
        </span>
        <h1 className="font-display text-xl text-paper-muted sm:text-2xl">{heading}</h1>
        {/* Los créditos comparten línea con el enlace: así los discos no quedan más abajo que en la vista de década. */}
        <div className="flex w-full flex-wrap items-center gap-x-6">
          {genrePage ? (
            <Link
              href={genrePage.href}
              className="inline-flex min-h-11 items-center font-display text-[0.9375rem] text-paper underline decoration-ink-border underline-offset-4 transition-colors hover:text-amber focus-visible:text-amber"
            >
              {genrePage.label}
            </Link>
          ) : null}
          <PhotoCredits collapsed sides={portraits} />
        </div>
      </div>
      {portraits.length > 0 ? <PortraitFaces portraits={portraits} label={t("familyPortraitsLabel", { family: name })} className="h-24 w-full md:h-36 lg:h-40" /> : null}
    </header>
  );
}
