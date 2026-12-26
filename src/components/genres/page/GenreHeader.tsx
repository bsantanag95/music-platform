import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { FAMILY_KEYS, GENRE_FAMILIES, groupFamiliesByAxis, type FamilyKey } from "@/services/genres/families";

// Cabecera fija de la página de género (openspec: redesign-genre-page, capabilities `genre-pages` y
// `genre-page-overview`): migas con la familia, nombre, familias por eje («Suena a», «Escena») y, por slots, las cifras, el texto
// "Sobre el género" y las acciones de la persona. Los slots llegan resueltos por la página para que
// cada uno pueda cargarse tras un `<Suspense>` sin retrasar la cabecera.

interface GenreHeaderProps {
  name: string;
  families: FamilyKey[];
  /** «Escenas donde suena», de un género sin escena propia. */
  scenes?: FamilyKey[];
  stats?: ReactNode;
  actions?: ReactNode;
  /** Botón Compartir del género, a la derecha de las migas (add-share-foundation). */
  share?: ReactNode;
}

const CHIP =
  "inline-flex rounded-full border border-ink-border px-2.5 py-0.5 font-data text-xs text-paper-muted transition-colors hover:border-amber hover:text-paper";

/** Primera familia del género en el orden de la interfaz. */
export function primaryFamily(families: readonly FamilyKey[]): FamilyKey | null {
  return GENRE_FAMILIES.find((f) => families.includes(f.key))?.key ?? null;
}

export function GenreHeader({ name, families, scenes = [], stats, actions, share }: GenreHeaderProps) {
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

  return (
    <header className="flex w-full flex-col gap-3">
      <Breadcrumbs items={crumbs} action={share} />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h1 className="font-display text-3xl text-paper [overflow-wrap:anywhere]">{name}</h1>
        {actions}
      </div>
      {rows.length > 0 && (
        <dl className="flex flex-col gap-2 sm:grid sm:grid-cols-[max-content_minmax(0,1fr)] sm:items-baseline sm:gap-x-4">
          {rows.map((row) => (
            <div key={row.key} className="flex flex-wrap items-baseline gap-2 sm:contents">
              <dt className="font-data text-xs text-paper-muted">{row.label}</dt>
              <dd className="flex flex-wrap gap-1.5">
                {row.items.map((key) => (
                  <Link key={key} href={`/explore?familia=${key}`} className={CHIP}>
                    {t(`families.${key}`)}
                  </Link>
                ))}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {stats}
    </header>
  );
}
