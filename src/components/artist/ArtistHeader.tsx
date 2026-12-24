import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { AppImage } from "@/components/ui/AppImage";
import { initialsOf, type StagePortrait } from "./artist-stage";
import { HEADER_ICON_BUTTON } from "@/components/ui/header-icon-button";
import { albumHref } from "@/lib/catalog-links";
import type { ArtistProfile } from "@/services/catalog/artist-profile-read";
import { countryName, formatPartialDate, setlistFmSearchUrl, streamingName, yearOf } from "./artist-format";

// Cabecera de la página de artista (openspec: redesign-artist-page, capability
// `artist-header`; portada desde modernize-artist-page-phase1): retrato con crédito, identidad, datos y enlaces. Componentes
// sin estado: se renderizan en el servidor. Cada dato que falta se omite sin dejar huecos.

type ArtistType = "person" | "group" | "various" | "unknown";

// Crédito de la foto: lo exige la licencia, pero no compite con la ficha.
const creditText = "font-data text-[0.65rem] leading-snug text-paper-muted/70";

/** Crédito obligatorio de la licencia de la foto (ADR 0021): autor enlazado al archivo en Commons y licencia enlazada a
 *  su texto. Va en la esquina inferior derecha de la portada (openspec: modernize-artist-page-phase1). */
export function ArtistPhotoCredit({ photo }: { photo: ArtistProfile["photo"] }) {
  const t = useTranslations("catalog.artist");
  if (!photo) return null;
  return (
    <p className={`absolute bottom-2 right-4 z-10 max-w-[70%] text-right sm:right-8 xl:right-12 ${creditText}`}>
      <a href={photo.sourceUrl} target="_blank" rel="noopener noreferrer" className="hover:text-paper hover:underline">
        {photo.author ? t("photo.credit", { author: photo.author }) : t("photo.creditNoAuthor")}
      </a>
      {" · "}
      {photo.licenseUrl ? (
        <a href={photo.licenseUrl} target="_blank" rel="noopener noreferrer license" className="whitespace-nowrap hover:text-paper hover:underline">
          {photo.license}
        </a>
      ) : (
        <span className="whitespace-nowrap">{photo.license}</span>
      )}
    </p>
  );
}

const portraitFrame =
  "relative grid size-24 shrink-0 place-items-center overflow-hidden border-[3px] border-ink/90 bg-ink-surface shadow-[0_24px_40px_-20px_rgba(0,0,0,.9)] outline outline-1 outline-paper/15 sm:size-[148px]";

/**
 * Retrato de la portada (openspec: modernize-artist-page-phase1): la foto en un círculo; sin foto, la carátula del disco
 * mejor valorado (o del más antiguo con año) en cuadrado y enlazada al disco; sin carátulas, las iniciales.
 */
export function ArtistPortrait({ name, photo, portrait }: { name: string; photo: ArtistProfile["photo"]; portrait: StagePortrait }) {
  const t = useTranslations("catalog.artist");
  if (portrait.kind === "photo" && photo) {
    return (
      <div className={`${portraitFrame} rounded-full`}>
        <AppImage src={photo.url} alt={t("photo.alt", { name })} fill sizes="(min-width: 640px) 148px, 96px" className="object-cover object-[center_20%]" />
      </div>
    );
  }
  if (portrait.kind === "cover") {
    return (
      <Link
        href={albumHref(name, portrait.cover.title, portrait.cover.id)}
        aria-label={t("portraitCover", { title: portrait.cover.title })}
        className={`${portraitFrame} rounded-xl hover:outline-amber`}
      >
        <AppImage src={portrait.cover.thumbUrl} alt="" fill sizes="(min-width: 640px) 148px, 96px" className="object-cover" />
      </Link>
    );
  }
  return (
    <div role="img" aria-label={name} className={`${portraitFrame} rounded-full font-display text-3xl font-bold text-paper-muted sm:text-5xl`}>
      <span aria-hidden="true">{portrait.kind === "initials" ? portrait.initials : initialsOf(name)}</span>
    </div>
  );
}

export function ArtistIdentity({
  name,
  description,
  meta,
  genres,
}: {
  name: string;
  description: string | null;
  /** Tipo, origen y periodo (`ArtistMeta`). Se ven sobre el nombre; en el documento van después. */
  meta?: React.ReactNode;
  genres?: React.ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <h1 className="font-display text-[clamp(2.5rem,6vw,5.5rem)] font-bold leading-[0.92] tracking-[-0.04em] text-paper [overflow-wrap:anywhere]">{name}</h1>
      {meta ? <div className="order-first">{meta}</div> : null}
      {description && <p className="font-body text-lg text-paper/85 first-letter:uppercase sm:text-xl">{description}</p>}
      {genres}
    </div>
  );
}

interface ArtistMetaProps {
  type: ArtistType;
  profile: ArtistProfile;
  /** Año del primer disco principal: la actividad de un solista. */
  firstMainYear: number | null;
}

/** Datos de identidad con dato, en orden: tipo y, según el tipo, origen y actividad o nacimiento, fallecimiento y primer disco. */
export function artistMetaRows(
  { type, profile, firstMainYear }: ArtistMetaProps,
  locale: string,
  t: (key: string, values?: Record<string, string | number>) => string,
): { key: string; label: string; value: React.ReactNode }[] {
  const { facts } = profile;
  const rows: { key: string; label: string; value: React.ReactNode }[] = [];
  const country = countryName(facts.country, locale);
  // El lugar de Wikidata ya viene traducido y con país; el respaldo de MusicBrainz no.
  const fromWikidata = profile.placeLabel !== null && profile.placeLabel !== facts.beginAreaName;
  rows.push({ key: "type", label: t("facts.type"), value: t(`typeEyebrow.${type}`) });

  if (type === "person") {
    const born = [formatPartialDate(facts.lifeBegin, locale), profile.placeLabel].filter(Boolean).join(" · ");
    if (born) rows.push({ key: "born", label: t("facts.born"), value: born });
    if (facts.lifeEnded && facts.lifeEnd) {
      rows.push({ key: "died", label: t("facts.died"), value: formatPartialDate(facts.lifeEnd, locale) });
    }
    // De un solista solo se sabe el año de su primer disco principal: se dice eso, no "Actividad".
    if (firstMainYear !== null) {
      rows.push({ key: "firstRecord", label: t("facts.firstRecord"), value: String(firstMainYear) });
    }
    return rows;
  }
  const origin = fromWikidata
    ? profile.placeLabel
    : facts.beginAreaName
      ? [facts.beginAreaName, country].filter(Boolean).join(", ")
      : country;
  if (origin) rows.push({ key: "origin", label: t("facts.origin"), value: origin });
  const begin = yearOf(facts.lifeBegin);
  const end = yearOf(facts.lifeEnd);
  // Activo: «1981 – hoy». Separado: el rango y el estado. Sin saber si sigue: «desde 1981».
  let activity: string | null = null;
  if (begin && facts.lifeEnded === false) activity = t("facts.range", { begin, end: t("facts.today") });
  else if (begin) activity = facts.lifeEnded && end ? t("facts.range", { begin, end }) : t("facts.since", { year: begin });
  if (facts.lifeEnded === true) activity = [activity, t("facts.disbanded")].filter(Boolean).join(" · ");
  if (activity) rows.push({ key: "activity", label: t("facts.activity"), value: activity });
  return rows;
}

/** Filas cuyo valor solo no se entiende («Cobham 1977»): llevan su rótulo a la vista. */
const VISIBLE_LABEL_ROWS = new Set(["firstRecord", "died"]);

/** Línea sobre el nombre (openspec: simplify-artist-header). Cada dato conserva su rótulo para lectores de pantalla. */
export function ArtistMeta(props: ArtistMetaProps) {
  const t = useTranslations("catalog.artist");
  const locale = useLocale();
  return (
    <dl aria-label={t("facts.heading")} className="flex flex-wrap gap-x-2 gap-y-1 font-data text-xs uppercase tracking-[0.08em] text-paper-muted">
      {artistMetaRows(props, locale, t).map((row) => (
        <div key={row.key} data-fact={row.key} className="flex min-w-0 gap-x-2 after:content-['·'] last:after:hidden">
          <dt className="sr-only">{row.label}</dt>
          <dd>
            {VISIBLE_LABEL_ROWS.has(row.key) ? <span aria-hidden="true">{row.label} </span> : null}
            {row.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

const iconPath: Record<"official" | "bandcamp" | "spotify" | "stream", React.ReactNode> = {
  official: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c2.6 2.6 3.8 5.6 3.8 9s-1.2 6.4-3.8 9c-2.6-2.6-3.8-5.6-3.8-9S9.4 5.6 12 3Z" />
    </>
  ),
  bandcamp: <path d="M3 17.5 8.6 6.5H21l-5.6 11H3Z" />,
  spotify: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M7.5 9.5c3.2-.9 6.7-.5 9.3 1M8 12.7c2.6-.7 5.4-.4 7.6.9M8.6 15.7c2-.5 4.1-.3 5.8.7" />
    </>
  ),
  stream: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="m10 8.5 5.5 3.5-5.5 3.5v-7Z" />
    </>
  ),
};

function LinkIcon({ kind }: { kind: "official" | "bandcamp" | "wikipedia" | "spotify" | "stream" }) {
  if (kind === "wikipedia") {
    return (
      <span aria-hidden="true" className="font-body text-lg font-semibold leading-none">
        W
      </span>
    );
  }
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
      {iconPath[kind]}
    </svg>
  );
}

/**
 * Lo que sale del sitio (openspec: simplify-artist-header): los enlaces como iconos con nombre accesible y, para grupos
 * y personas, «Conciertos en setlist.fm» con texto (la página guardada o la búsqueda por nombre, add-setlistfm-artist-link).
 */
export function ArtistOutbound({ type, profile, name }: { type: ArtistType; profile: ArtistProfile; name: string }) {
  const t = useTranslations("catalog.artist.facts");
  const byKind = new Map(profile.links.map((link) => [link.kind, link.url]));
  const official = byKind.get("official");
  const bandcamp = byKind.get("bandcamp");
  const streaming = byKind.get("streaming");
  const links: { kind: Parameters<typeof LinkIcon>[0]["kind"]; label: string; url: string }[] = [];
  if (official) links.push({ kind: "official", label: t("official"), url: official });
  if (bandcamp) links.push({ kind: "bandcamp", label: t("bandcamp"), url: bandcamp });
  if (profile.summary) links.push({ kind: "wikipedia", label: t("wikipedia"), url: profile.summary.url });
  if (streaming) {
    const service = streamingName(streaming);
    links.push({ kind: service === "Spotify" ? "spotify" : "stream", label: service ?? t("streaming"), url: streaming });
  }
  const setlistfm = type === "group" || type === "person" ? (byKind.get("setlistfm") ?? setlistFmSearchUrl(name)) : null;
  if (links.length === 0 && !setlistfm) return null;
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 lg:justify-end">
      {links.length > 0 && (
        <ul aria-label={t("links")} className="flex gap-2">
          {links.map((link) => (
            <li key={link.url}>
              <a href={link.url} target="_blank" rel="noopener noreferrer" aria-label={link.label} title={link.label} className={HEADER_ICON_BUTTON}>
                <LinkIcon kind={link.kind} />
              </a>
            </li>
          ))}
        </ul>
      )}
      {setlistfm && (
        <a
          href={setlistfm}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-10 items-center font-data text-[0.8125rem] text-paper/75 underline-offset-2 hover:text-paper hover:underline lg:-order-1"
        >
          {t("setlistfm")}
          <span aria-hidden> ↗</span>
        </a>
      )}
    </div>
  );
}

/** Atribución CC BY-SA del texto de Wikipedia: artículo y licencia enlazados. */
export function WikipediaAttribution({ url }: { url: string }) {
  const t = useTranslations("catalog.artist.summary");
  return (
    <p className="font-data text-xs text-paper-muted">
      <a href={url} target="_blank" rel="noopener noreferrer" className="hover:text-paper hover:underline">
        {t("source")}
      </a>
      {" · "}
      <a
        href="https://creativecommons.org/licenses/by-sa/4.0/"
        target="_blank"
        rel="noopener noreferrer license"
        className="hover:text-paper hover:underline"
      >
        {t("license")}
      </a>
    </p>
  );
}

/**
 * Acción principal de la portada para un visitante sin sesión (openspec: modernize-artist-page-phase1): en lugar del panel
 * «Tu relación», el botón «Seguir a {artista}» hacia el inicio de sesión y una frase que explica para qué sirve una cuenta.
 */
export function ArtistFollowInvite({ name }: { name: string }) {
  const t = useTranslations("catalog.artist");
  return (
    <div className="flex flex-col items-start gap-2 lg:items-end lg:text-right">
      <Link
        href="/auth/login"
        className="inline-flex h-11 max-w-full items-center rounded-lg bg-amber px-5 font-display text-[0.9375rem] font-medium text-ink hover:bg-amber-hover"
      >
        <span className="truncate">{t("followInvite", { name })}</span>
      </Link>
      {/* Ancho en rem y no en `ch`: el `ch` cambia con la fuente y la frase pasaba de dos a tres líneas al cargarse (CLS). */}
      <p className="max-w-[15rem] font-body text-sm text-paper/70">{t("followInviteNote")}</p>
    </div>
  );
}
