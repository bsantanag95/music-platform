import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { artistHref } from "@/lib/catalog-links";
import { AppImage } from "@/components/ui/AppImage";
import { CoverThumb } from "@/components/catalog/CoverThumb";
import { countryName } from "@/components/artist/artist-format";
import type { ArtistSearchResult } from "@/services/catalog/search/types";
import type { ResultHighlight } from "@/services/catalog/search/filters";
import { SearchTypeIcon } from "../SearchTypeIcon";
import { MetaLine, type MetaSegment } from "./MetaLine";
import { ResultsGroupHeading } from "./ResultsGroupHeading";
import { Folded } from "./Folded";
import { answeredIds, type ArtistAnswer, type ArtistCandidate } from "@/services/catalog/search/artist-answer";
import { artistInitial } from "@/lib/artist-initial";

// Resultados del tipo Artistas (openspec: redesign-scoped-search). Con
// homónimos (KISS, Icon) no hay redirección: la primera coincidencia exacta
// va en una tarjeta de "Mejor coincidencia", los demás homónimos debajo con
// su desambiguación, y después las coincidencias no exactas.

const same = (a: string | null | undefined, b: string | null | undefined) =>
  Boolean(a && b && a.trim().toLowerCase() === b.trim().toLowerCase());

// Para elegir entre homónimos (openspec: refine-search-results-phase3): el país por su nombre, los años de actividad
// (o de vida, en una persona) y los discos en el catálogo cuando la discografía ya se exploró. Desde
// refine-advanced-search-phase3 también la ciudad o región de inicio, la desambiguación sin repetir el país ("Belial ·
// Chile · Chile") y, en la búsqueda avanzada, los datos filtrados destacados.
function useArtistMeta(highlight: ResultHighlight[] = []) {
  const t = useTranslations("catalog");
  const locale = useLocale();
  return (artist: ArtistSearchResult): MetaSegment[] => {
    const begin = artist.beginYear ?? null;
    const end = artist.endYear ?? null;
    const years = begin
      ? end
        ? t("search.results.artists.yearsRange", { begin, end })
        : t("search.results.artists.yearsSince", { begin })
      : null;
    const country = countryName(artist.country, locale) ?? artist.country;
    const area = same(artist.beginArea, country) ? null : (artist.beginArea ?? null);
    const repeated = [country, artist.country, area].some((value) => same(artist.disambiguation, value));
    return [
      {
        text: artist.artistType === "unknown" ? null : t(`artist.typeLabels.${artist.artistType}`),
        hit: highlight.includes("type"),
      },
      { text: country, hit: highlight.includes("country") },
      { text: area, hit: highlight.includes("area") },
      { text: years, hit: highlight.includes("years") },
      // Período de actividad del catálogo, solo cuando la búsqueda filtró por él (openspec: add-catalog-search-fields).
      {
        text:
          artist.activeFrom != null
            ? artist.activeTo != null
              ? t("search.results.artists.activeSpan", { from: artist.activeFrom, to: artist.activeTo })
              : t("search.results.artists.activeSpanOpen", { from: artist.activeFrom })
            : null,
        hit: highlight.includes("active"),
      },
      { text: artist.discCount ? t("search.results.artists.discs", { count: artist.discCount }) : null },
      // "Integrante de", para reconocer a una persona que no tiene discos a su nombre.
      {
        text: artist.memberOf
          ? artist.memberOf.more > 0
            ? t("search.results.artists.memberOfMore", { band: artist.memberOf.name, count: artist.memberOf.more })
            : t("search.results.artists.memberOf", { band: artist.memberOf.name })
          : null,
      },
      { text: repeated ? null : artist.disambiguation },
    ];
  };
}

/** Foto de Commons del artista; sin ella, la carátula que lo representa (add-artist-portrait-fallback) o el ícono. */
function ArtistAvatar({ artist, size }: { artist: ArtistSearchResult; size: "sm" | "lg" }) {
  const box = size === "lg" ? "size-14" : "size-10";
  if (artist.photoUrl) {
    return (
      <span className={`relative ${box} shrink-0 overflow-hidden rounded-full bg-ink-surface`}>
        <AppImage src={artist.photoUrl} alt="" fill sizes={size === "lg" ? "3.5rem" : "2.5rem"} className="object-cover" />
      </span>
    );
  }
  if (artist.coverUrl) return <CoverThumb cover={artist.coverUrl} label="" className={`${box} rounded-md bg-ink-surface`} />;
  return (
    <span
      className={`flex ${box} shrink-0 items-center justify-center rounded-full ${
        size === "lg" ? "bg-ink text-amber" : "bg-ink-surface text-paper-muted"
      }`}
    >
      <SearchTypeIcon type="artist" className={size === "lg" ? "size-6" : "size-4"} />
    </span>
  );
}

function CachedTag() {
  const t = useTranslations("catalog.search.results");
  return (
    <span className="inline-flex items-center gap-1.5 font-data text-xs text-paper-muted">
      <span className="size-1 rounded-full bg-petrol" aria-hidden />
      {t("cachedTag")}
    </span>
  );
}

function ArtistRow({ artist, highlight }: { artist: ArtistSearchResult; highlight?: ResultHighlight[] }) {
  const meta = useArtistMeta(highlight)(artist);
  return (
    <Link href={artistHref(artist.name, artist.id)} className="group flex items-center gap-3">
      <ArtistAvatar artist={artist} size="sm" />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate font-display text-sm text-paper transition-colors group-hover:text-amber">
          {artist.name}
        </span>
        <MetaLine segments={meta} className="truncate" />
        {artist.cached ? <CachedTag /> : null}
      </span>
    </Link>
  );
}

export function ArtistList({ artists, highlight }: { artists: ArtistSearchResult[]; highlight?: ResultHighlight[] }) {
  return (
    <ul className="flex flex-col divide-y divide-ink-border">
      {artists.map((artist) => (
        <li key={artist.id} className="py-3 first:pt-0 last:pb-0">
          <ArtistRow artist={artist} highlight={highlight} />
        </li>
      ))}
    </ul>
  );
}

function BestMatch({
  artist,
  genres = [],
  highlight,
}: {
  artist: ArtistSearchResult;
  genres?: string[];
  highlight?: ResultHighlight[];
}) {
  const t = useTranslations("catalog.search.results.artists");
  const meta = useArtistMeta(highlight)(artist);
  return (
    <section aria-labelledby={`best-${artist.id}`} className="flex flex-col gap-2">
      <h3 className="flex items-center gap-2 font-data text-xs uppercase tracking-[0.16em] text-amber">
        <span className="size-1.5 rounded-full bg-amber" aria-hidden />
        {t("bestMatch")}
      </h3>
      <Link
        href={artistHref(artist.name, artist.id)}
        className="group flex items-center gap-4 rounded-lg border border-ink-border bg-ink-surface p-4 transition-colors hover:border-amber/60"
      >
        <ArtistAvatar artist={artist} size="lg" />
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span id={`best-${artist.id}`} className="truncate font-display text-xl text-paper">
            {artist.name}
          </span>
          <MetaLine segments={meta} />
          {genres.length > 0 ? (
            <span className="flex flex-wrap gap-1.5">
              {genres.map((name) => (
                <span key={name} className="rounded-full border border-ink-border px-2 py-0.5 font-data text-xs text-paper-muted">
                  {name}
                </span>
              ))}
            </span>
          ) : null}
          {artist.cached ? <CachedTag /> : null}
        </span>
        <span className="hidden shrink-0 font-data text-xs text-paper-muted transition-colors group-hover:text-amber sm:inline">
          {t("viewProfile")} →
        </span>
      </Link>
    </section>
  );
}

export function ArtistResults({
  query,
  results,
  bestGenres = [],
  highlight,
  compactHeadings = false,
}: {
  query: string;
  results: ArtistSearchResult[];
  /** Búsqueda avanzada: encabezados de grupo compactos, como siempre (openspec: redesign-search-phase1). */
  compactHeadings?: boolean;
  /** Géneros de la mejor coincidencia (hasta 3), en el idioma de la interfaz. */
  bestGenres?: string[];
  /** Búsqueda avanzada: datos filtrados que se destacan. */
  highlight?: ResultHighlight[];
}) {
  const t = useTranslations("catalog.search.results.artists");
  const exact = results.filter((artist) => artist.exact);
  const best = exact[0];
  const homonyms = exact.slice(1);
  const rest = results.filter((artist) => !artist.exact);

  return (
    <div className="flex flex-col gap-6">
      {best ? <BestMatch artist={best} genres={bestGenres} highlight={highlight} /> : null}

      {homonyms.length > 0 ? (
        <section className="flex flex-col gap-3">
          <ResultsGroupHeading count={homonyms.length} compact={compactHeadings}>
            {t("homonyms", { query })}
          </ResultsGroupHeading>
          <ArtistList artists={homonyms} highlight={highlight} />
        </section>
      ) : null}

      {rest.length > 0 ? (
        <section className="flex flex-col gap-3">
          {best ? <ResultsGroupHeading compact={compactHeadings}>{t("more")}</ResultsGroupHeading> : null}
          <ArtistList artists={rest} highlight={highlight} />
        </section>
      ) : null}
    </div>
  );
}

// ---------- Respuesta de la búsqueda rápida (openspec: redesign-search-phase2, design D2)

/** Foto grande de la respuesta o de una opción de la elección; sin foto, su carátula de respaldo o la inicial del nombre. */
function BigPortrait({ artist, size }: { artist: ArtistSearchResult; size: "answer" | "choice" }) {
  const box = size === "answer" ? "size-20 sm:size-24" : "size-24 sm:size-28";
  if (artist.photoUrl) {
    return (
      <span className={`relative ${box} shrink-0 overflow-hidden rounded-full bg-ink-surface`}>
        <AppImage src={artist.photoUrl} alt="" fill sizes="7rem" className="object-cover" />
      </span>
    );
  }
  // La carátula va a su tamaño de miniatura (≤250 px), nunca ampliada.
  if (artist.coverUrl) return <CoverThumb cover={artist.coverUrl} label="" className={`${box} rounded-xl bg-ink-surface`} />;
  return (
    <span
      aria-hidden
      className={`flex ${box} shrink-0 items-center justify-center rounded-full border border-ink-border bg-ink font-display text-3xl font-bold text-paper-muted`}
    >
      {artistInitial(artist.name)}
    </span>
  );
}

function GenreChips({ genres }: { genres: string[] }) {
  if (genres.length === 0) return null;
  return (
    <span className="flex flex-wrap gap-1.5">
      {genres.map((name) => (
        <span key={name} className="rounded-full border border-ink-border px-2 py-0.5 font-data text-xs text-paper-muted">
          {name}
        </span>
      ))}
    </span>
  );
}

/** Línea de por qué está arriba: discos en el catálogo o nombre idéntico a la consulta. */
function useReason(query: string) {
  const t = useTranslations("catalog.search.results.artists");
  return (candidate: ArtistCandidate): string | null =>
    candidate.reason === "identical"
      ? t("reasonIdentical", { query })
      : candidate.artist.discCount
        ? t("reasonCatalog", { count: candidate.artist.discCount })
        : null;
}

function AnswerCard({ query, candidate, genres }: { query: string; candidate: ArtistCandidate; genres: string[] }) {
  const t = useTranslations("catalog.search.results.artists");
  const { artist } = candidate;
  // En la tarjeta la cifra va en su propia línea («N discos en el catálogo»): fuera de la meta.
  const meta = useArtistMeta()({ ...artist, discCount: null });
  const reasonOf = useReason(query);
  // Sola arriba, «Nombre idéntico» sobra: el nombre ya lo dice. Solo se explica la cifra del catálogo.
  const reason = candidate.reason === "identical" ? null : reasonOf(candidate);
  return (
    <section aria-labelledby={`answer-${artist.id}`} className="flex flex-col gap-2">
      <h3 className="sr-only">{t("bestMatch")}</h3>
      <Link
        href={artistHref(artist.name, artist.id)}
        className="group flex items-center gap-5 rounded-xl border border-ink-border bg-ink-surface p-5 transition-colors hover:border-amber/60 sm:gap-6 sm:p-6"
      >
        <BigPortrait artist={artist} size="answer" />
        <span className="flex min-w-0 flex-1 flex-col gap-1.5">
          {candidate.reason === "closest" ? (
            <span className="font-data text-xs uppercase tracking-[0.14em] text-amber">{t("closestNote")}</span>
          ) : null}
          <span
            id={`answer-${artist.id}`}
            className="wrap-break-word font-display text-2xl font-bold leading-tight tracking-[-0.015em] text-paper sm:text-3xl"
          >
            {artist.name}
          </span>
          <MetaLine segments={meta} />
          {reason ? <span className="font-data text-xs text-petrol-text">{reason}</span> : null}
          <GenreChips genres={genres} />
        </span>
        <span className="hidden shrink-0 font-data text-xs text-paper-muted transition-colors group-hover:text-amber sm:inline">
          {t("viewProfile")} →
        </span>
      </Link>
    </section>
  );
}

function ChoiceCards({
  query,
  candidates,
  genresById,
}: {
  query: string;
  candidates: ArtistCandidate[];
  genresById: Record<string, string[]>;
}) {
  const t = useTranslations("catalog.search.results.artists");
  const meta = useArtistMeta();
  const reasonOf = useReason(query);
  return (
    <section aria-labelledby="artist-choice" className="flex flex-col gap-4">
      <h3 id="artist-choice" className="font-display text-xl font-bold tracking-[-0.01em] text-paper sm:text-[1.375rem]">
        {t("choiceTitle", { query })}
      </h3>
      {/* En el teléfono, riel horizontal; desde `sm`, una fila de 2–3 tarjetas. */}
      <ul className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0">
        {candidates.map((candidate) => {
          const { artist } = candidate;
          const reason = reasonOf(candidate);
          return (
            <li key={artist.id} className="w-[78%] shrink-0 snap-start sm:w-auto">
              <Link
                href={artistHref(artist.name, artist.id)}
                className="group flex h-full flex-col items-start gap-3 rounded-xl border border-ink-border bg-ink-surface p-5 transition-colors hover:border-amber/60"
              >
                <BigPortrait artist={artist} size="choice" />
                <span className="wrap-break-word font-display text-xl font-bold leading-tight text-paper transition-colors group-hover:text-amber">
                  {artist.name}
                </span>
                <MetaLine segments={meta({ ...artist, discCount: null })} />
                {reason ? (
                  <span className={`font-data text-xs ${candidate.reason === "identical" ? "text-paper-muted" : "text-petrol-text"}`}>
                    {reason}
                  </span>
                ) : null}
                <GenreChips genres={genresById[artist.id] ?? []} />
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Homónimos visibles antes de «Ver los N». */
const VISIBLE_HOMONYMS = 3;

/**
 * Resultados de Artistas de la búsqueda rápida: la respuesta (o «¿Cuál «x» buscas?»), los demás homónimos plegados y el
 * resto, sin repetir lo que ya está arriba. La avanzada sigue con `ArtistResults`.
 */
export function ArtistAnswerResults({
  query,
  results,
  answer,
  genresById = {},
}: {
  query: string;
  results: ArtistSearchResult[];
  answer: ArtistAnswer;
  /** Hasta 3 géneros por id, de la respuesta o de cada opción. */
  genresById?: Record<string, string[]>;
}) {
  const t = useTranslations("catalog.search.results.artists");
  const above = answeredIds(answer);
  const homonyms = results.filter((artist) => artist.exact && !above.has(artist.id));
  const rest = results.filter((artist) => !artist.exact && !above.has(artist.id));

  return (
    <div className="flex flex-col gap-8">
      {answer.kind === "answer" ? (
        <AnswerCard query={query} candidate={answer.candidate} genres={genresById[answer.candidate.artist.id] ?? []} />
      ) : answer.kind === "choice" ? (
        <ChoiceCards query={query} candidates={answer.candidates} genresById={genresById} />
      ) : null}

      {homonyms.length > 0 ? (
        <section className="flex flex-col gap-3">
          <ResultsGroupHeading count={homonyms.length}>{t("homonyms", { query })}</ResultsGroupHeading>
          <Folded
            className="flex flex-col divide-y divide-ink-border"
            visible={VISIBLE_HOMONYMS}
            moreLabel={t("showAll", { count: homonyms.length })}
            items={homonyms.map((artist) => (
              <li key={artist.id} className="py-3 first:pt-0 last:pb-0">
                <ArtistRow artist={artist} />
              </li>
            ))}
          />
        </section>
      ) : null}

      {rest.length > 0 ? (
        <section className="flex flex-col gap-3">
          {answer.kind !== "none" || homonyms.length > 0 ? <ResultsGroupHeading>{t("more")}</ResultsGroupHeading> : null}
          <ArtistList artists={rest} />
        </section>
      ) : null}
    </div>
  );
}
