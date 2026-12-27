import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { AppImage } from "@/components/ui/AppImage";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { artistHref } from "@/lib/catalog-links";
import type { ArtistPortrait } from "@/services/discovery/family-portraits";
import { FAMILY_KEYS, GENRE_FAMILIES, groupFamiliesByAxis, type FamilyKey } from "@/services/genres/families";

// Cabecera de la página de género (openspec: modernize-genre-page, capability `genre-pages`): migas con la familia, nombre y familias por eje
// («Suena a», «Escena»). En el Resumen (`cover`) suma hasta tres retratos y la primera oración de Wikipedia; las otras pestañas usan una
// cabecera baja, para llegar antes a su contenido.

export interface GenreCover {
  portraits: ArtistPortrait[];
  /** Oración de Wikipedia sin modificar; `null` = no se muestra. */
  lead: string | null;
}

interface GenreHeaderProps {
  name: string;
  families: FamilyKey[];
  /** «Escenas donde suena», de un género sin escena propia. */
  scenes?: FamilyKey[];
  /** Portada del Resumen; sin ella, la cabecera baja. */
  cover?: GenreCover;
  /** Botón Compartir del género, a la derecha de las migas (add-share-foundation). */
  share?: ReactNode;
}

const TEXT_LINK =
  "inline-flex items-center text-paper underline decoration-ink-border underline-offset-4 transition-colors hover:text-amber focus-visible:text-amber [@media(pointer:coarse)]:min-h-11";

/** Primera familia del género en el orden de la interfaz. */
export function primaryFamily(families: readonly FamilyKey[]): FamilyKey | null {
  return GENRE_FAMILIES.find((f) => families.includes(f.key))?.key ?? null;
}

/** Columnas según cuántos retratos haya: el primero, más ancho. En el teléfono caben dos. */
const FACE_COLUMNS = ["grid-cols-1", "grid-cols-[1.4fr_1fr]", "grid-cols-[1.5fr_1fr] sm:grid-cols-[1.55fr_1fr_1fr]"];

function Faces({ portraits, label }: { portraits: ArtistPortrait[]; label: string }) {
  return (
    <ul aria-label={label} className={`grid h-60 gap-1.5 overflow-hidden rounded-lg sm:h-80 lg:h-[26rem] ${FACE_COLUMNS[portraits.length - 1] ?? ""}`}>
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

export function GenreHeader({ name, families, scenes = [], cover, share }: GenreHeaderProps) {
  const t = useTranslations("catalog.genres");
  const tPage = useTranslations("catalog.genres.page");
  const tExplore = useTranslations("catalog.explore");
  const tCommon = useTranslations("common");
  const family = primaryFamily(families);

  const crumbs = [
    { label: tCommon("home"), href: "/" },
    { label: tExplore("navLabel"), href: "/explore" },
    ...(family ? [{ label: t(`families.${family}`), href: `/explore?familia=${family}` }] : []),
    { label: name },
  ];

  const ordered = FAMILY_KEYS.filter((key) => families.includes(key));
  const rows = [
    ...groupFamiliesByAxis(ordered, (key) => key).map(({ axis, items }) => ({ key: axis as string, label: tPage(`familyAxis.${axis}`), items })),
    ...(scenes.length > 0 ? [{ key: "scenes", label: tPage("scenesLabel"), items: scenes }] : []),
    // «Pop suena a Pop» no dice nada: las migas ya llevan a esa familia.
  ].filter((row) => !(row.key === "sound" && row.items.length === 1 && t(`families.${row.items[0]!}`).toLowerCase() === name.toLowerCase()));

  const title = (
    <h1
      className={`text-balance font-display font-bold tracking-[-0.035em] text-paper [overflow-wrap:anywhere] ${
        cover ? "text-[clamp(3rem,7vw,5.75rem)] leading-[.95]" : "text-[clamp(2.25rem,4.5vw,3.25rem)] leading-none"
      }`}
    >
      {name}
    </h1>
  );
  const familyRows = rows.length > 0 && (
    <dl className="flex flex-col gap-1.5 font-body text-[0.9375rem]">
      {rows.map((row) => (
        <div key={row.key} className="flex flex-wrap items-baseline gap-x-3">
          <dt className="text-paper-muted">{row.label}</dt>
          <dd className="flex flex-wrap gap-x-4">
            {row.items.map((key) => (
              <Link key={key} href={`/explore?familia=${key}`} className={TEXT_LINK}>
                {t(`families.${key}`)}
              </Link>
            ))}
          </dd>
        </div>
      ))}
    </dl>
  );
  const portraits = cover?.portraits ?? [];

  return (
    <header className="flex w-full flex-col gap-5">
      <Breadcrumbs items={crumbs} action={share} />
      <div className={portraits.length > 0 ? "grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-end lg:gap-10" : ""}>
        <div className="flex min-w-0 flex-col items-start gap-4">
          {title}
          {cover?.lead ? (
            <p className="max-w-[46ch] text-pretty font-body text-lg leading-snug text-paper lg:text-xl lg:leading-snug">
              {cover.lead}{" "}
              <a href="#genre-about" className="whitespace-nowrap font-data text-xs text-paper-muted underline underline-offset-4 hover:text-amber">
                {tPage("about.leadSource")}
              </a>
            </p>
          ) : null}
          {familyRows}
        </div>
        {portraits.length > 0 ? (
          <div className="max-lg:order-first">
            <Faces portraits={portraits} label={tPage("portraitsLabel", { genre: name })} />
          </div>
        ) : null}
      </div>
    </header>
  );
}
