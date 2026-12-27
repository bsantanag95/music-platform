import { useLocale, useTranslations } from "next-intl";
import { AppImage } from "@/components/ui/AppImage";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { Link } from "@/i18n/navigation";
import { genreHref } from "@/lib/catalog-links";
import type { ArtistPortrait } from "@/services/discovery/family-portraits";
import { GENRE_SUBGENRE_CARDS, GENRE_SUBGENRE_CHILDREN, GENRE_SUBGENRE_ROWS } from "@/services/genres/constants";
import type { GenreArtist } from "@/services/genres/faces";
import { genreDisplayName, genreLocaleOf } from "@/services/genres/names";
import type { RelatedGenre, TreeGenre, TreeNode } from "@/services/genres/tree";

// Sección «Subgéneros» del Resumen (openspec: modernize-genre-page, capability `genre-page-subgenres`): los cuatro primeros con foto y los demás en
// una lista visible, cada uno con sus artistas y algunos de sus propios subgéneros; al lado, los géneros que se mezclaron con este y los que
// influyó. Sin nada que desplegar: lo que no cabe está en la pestaña, a un enlace.

const TAP = "[@media(pointer:coarse)]:min-h-11";
const NAME = "font-display font-bold leading-tight tracking-[-0.015em] text-paper transition-colors after:absolute after:inset-0 focus-visible:text-amber group-hover:text-amber";
const SUB_LINK = `inline-flex min-h-8 items-center underline decoration-ink-border underline-offset-4 transition-colors hover:text-amber focus-visible:text-amber ${TAP}`;

/** Nombres de géneros enlazados, en una línea que fluye. */
export function GenreLinks({ genres, labelledBy }: { genres: readonly RelatedGenre[]; labelledBy: string }) {
  const locale = genreLocaleOf(useLocale());
  return (
    <ul aria-labelledby={labelledBy} className="flex flex-wrap gap-x-5">
      {genres.map((g) => (
        <li key={g.slug}>
          <Link
            href={genreHref(g.slug)}
            className={`inline-flex min-h-9 items-center font-display text-[1.0625rem] font-medium text-paper transition-colors hover:text-amber focus-visible:text-amber ${TAP}`}
          >
            {genreDisplayName(g, locale)}
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Subgéneros propios de uno de la lista: hasta cuatro y, si hay más, el enlace a la pestaña. */
function Children({ of, nodes, tabHref }: { of: string; nodes: readonly TreeNode[]; tabHref: string }) {
  const t = useTranslations("catalog.genres.page.subgenres");
  const locale = genreLocaleOf(useLocale());
  if (nodes.length === 0) return null;
  const rest = nodes.length - GENRE_SUBGENRE_CHILDREN;
  return (
    <ul aria-label={t("childrenLabel", { genre: of })} className="mt-1 flex flex-wrap gap-x-3.5 font-body text-[0.9375rem]">
      {nodes.slice(0, GENRE_SUBGENRE_CHILDREN).map((node) => (
        <li key={node.slug}>
          <Link href={genreHref(node.slug)} className={`${SUB_LINK} text-paper`}>
            {genreDisplayName(node, locale)}
          </Link>
        </li>
      ))}
      {rest > 0 ? (
        <li>
          <Link href={tabHref} className={`${SUB_LINK} text-paper-muted`}>
            {t("more", { count: rest })}
            <span className="sr-only"> {t("moreSuffix", { genre: of })}</span>
          </Link>
        </li>
      ) : null}
    </ul>
  );
}

function ArtistNames({ artists }: { artists: readonly GenreArtist[] }) {
  if (artists.length === 0) return null;
  return <p className="mt-0.5 font-body text-[0.9375rem] leading-snug text-paper-muted">{artists.map((artist) => artist.name).join(", ")}</p>;
}

interface EntryProps {
  genre: TreeGenre & { children?: TreeNode[] };
  artists: readonly GenreArtist[];
  tabHref: string;
}

function Card({ genre, artists, tabHref, portrait }: EntryProps & { portrait: ArtistPortrait | null }) {
  const name = genreDisplayName(genre, genreLocaleOf(useLocale()));
  const link = (
    <Link href={genreHref(genre.slug)} className={`text-lg lg:text-xl ${NAME}`}>
      {name}
    </Link>
  );
  return (
    <li className="min-w-0">
      <div className="group relative">
        <div className={`relative mb-2.5 h-28 overflow-hidden rounded-lg bg-ink-surface md:h-40 ${portrait ? "" : "flex items-end border border-ink-border p-3"}`}>
          {portrait ? (
            <AppImage
              src={portrait.photoUrl}
              alt=""
              fill
              sizes="(min-width: 1024px) 18rem, 50vw"
              className="object-cover brightness-[.94] saturate-[.82] transition-[filter] duration-300 group-hover:brightness-100 group-hover:saturate-100"
              style={{ objectPosition: portrait.focus ?? "50% 25%" }}
            />
          ) : (
            link
          )}
        </div>
        {portrait ? link : null}
        <ArtistNames artists={artists} />
      </div>
      <Children of={name} nodes={genre.children ?? []} tabHref={tabHref} />
    </li>
  );
}

function Row({ genre, artists, tabHref }: EntryProps) {
  const name = genreDisplayName(genre, genreLocaleOf(useLocale()));
  return (
    <li className="min-w-0 border-t border-ink-border py-3">
      <div className={`group relative ${TAP}`}>
        <Link href={genreHref(genre.slug)} className={`text-lg ${NAME}`}>
          {name}
        </Link>
        <ArtistNames artists={artists} />
      </div>
      <Children of={name} nodes={genre.children ?? []} tabHref={tabHref} />
    </li>
  );
}

const ROWS = "grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3";
const SUBHEADING = "font-display text-xl font-bold leading-tight tracking-tight text-paper";

interface GenreSubgenresProps {
  subgenres: TreeNode[];
  /** Subgéneros con música de todos los niveles. */
  total: number;
  mixes: TreeGenre[];
  influenced: TreeGenre[];
  artists: ReadonlyMap<string, GenreArtist[]>;
  /** Foto de cada tarjeta, en el orden de `subgenres`. */
  portraits: (ArtistPortrait | null)[];
  /** Pestaña Subgéneros. */
  tabHref: string;
}

export function GenreSubgenres({ subgenres, total, mixes, influenced, artists, portraits, tabHref }: GenreSubgenresProps) {
  const t = useTranslations("catalog.genres.page.subgenres");
  if (subgenres.length === 0) return null;
  const rows = subgenres.slice(GENRE_SUBGENRE_CARDS, GENRE_SUBGENRE_CARDS + GENRE_SUBGENRE_ROWS);
  const entry = (genre: TreeGenre) => ({ genre, artists: artists.get(genre.id) ?? [], tabHref });
  return (
    <section aria-labelledby="genre-subgenres-heading" className="flex w-full flex-col gap-6">
      <SectionHeading id="genre-subgenres-heading" size="md" title={t("heading")} seeAll={{ href: tabHref, label: t("seeAll", { count: total }) }} />
      <ul aria-labelledby="genre-subgenres-heading" className="grid grid-cols-2 gap-x-3 gap-y-6 md:gap-x-5 lg:grid-cols-4">
        {subgenres.slice(0, GENRE_SUBGENRE_CARDS).map((genre, i) => (
          <Card key={genre.slug} {...entry(genre)} portrait={portraits[i] ?? null} />
        ))}
      </ul>
      {rows.length > 0 ? (
        <ul aria-label={t("listLabel")} className={ROWS}>
          {rows.map((genre) => (
            <Row key={genre.slug} {...entry(genre)} />
          ))}
        </ul>
      ) : null}
      {mixes.length > 0 ? (
        <div className="flex flex-wrap items-baseline gap-x-5">
          <h3 id="genre-mixes-heading" className="font-body text-base text-paper-muted">
            {t("mixes")}
          </h3>
          <GenreLinks genres={mixes} labelledBy="genre-mixes-heading" />
        </div>
      ) : null}
      {influenced.length > 0 ? (
        <div className="flex flex-col gap-3">
          <h3 id="genre-influenced-heading" className={SUBHEADING}>
            {t("influenced")}
          </h3>
          <ul aria-labelledby="genre-influenced-heading" className={ROWS}>
            {influenced.map((genre) => (
              <Row key={genre.slug} {...entry(genre)} />
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}

interface GenreRelatedProps {
  comesFrom: RelatedGenre[];
  mixes: TreeGenre[];
  influenced: TreeGenre[];
}

/** Los tres grupos de relacionados como enlaces: en la pestaña Subgéneros y, sin subgéneros, en «Géneros cercanos» del Resumen. */
export function GenreRelatedGroups({ comesFrom, mixes, influenced, level = "h2" }: GenreRelatedProps & { level?: "h2" | "h3" }) {
  const t = useTranslations("catalog.genres.page.subgenres");
  const Heading = level;
  const groups = [
    { key: "from", label: t("comesFrom"), genres: comesFrom },
    { key: "mixes", label: t("mixes"), genres: mixes },
    { key: "influenced", label: t("influenced"), genres: influenced },
  ].filter((group) => group.genres.length > 0);
  if (groups.length === 0) return null;
  return (
    <div className="grid w-full gap-x-10 gap-y-7 lg:grid-cols-3">
      {groups.map(({ key, label, genres }) => (
        <div key={key} className="flex min-w-0 flex-col gap-1.5">
          <Heading id={`genre-related-${key}`} className={level === "h2" ? SUBHEADING : "font-body text-base text-paper-muted"}>
            {label}
          </Heading>
          <GenreLinks genres={genres} labelledBy={`genre-related-${key}`} />
        </div>
      ))}
    </div>
  );
}

/** «Viene de», tras el resto del Resumen. */
export function GenreComesFrom({ genres }: { genres: RelatedGenre[] }) {
  const t = useTranslations("catalog.genres.page.subgenres");
  if (genres.length === 0) return null;
  return (
    <section aria-labelledby="genre-comes-from-heading" className="flex w-full flex-col gap-2">
      <SectionHeading id="genre-comes-from-heading" size="md" title={t("comesFrom")} />
      <GenreLinks genres={genres} labelledBy="genre-comes-from-heading" />
    </section>
  );
}

/** «Géneros cercanos»: los tres grupos juntos, de un género sin subgéneros con música. */
export function GenreNearby(props: GenreRelatedProps) {
  const t = useTranslations("catalog.genres.page.subgenres");
  if (props.comesFrom.length + props.mixes.length + props.influenced.length === 0) return null;
  return (
    <section aria-labelledby="genre-nearby-heading" className="flex w-full flex-col gap-4">
      <SectionHeading id="genre-nearby-heading" size="md" title={t("nearby")} />
      <GenreRelatedGroups {...props} level="h3" />
    </section>
  );
}
