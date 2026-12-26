import { getTranslations } from "next-intl/server";
import type { TournamentEntityType } from "@/db/schema";
import { ShareAction } from "@/components/share/ShareAction";
import { Link } from "@/i18n/navigation";
import { isSceneKey } from "@/services/genres/families";
import type { MostCrownedBlock } from "@/services/tournaments/crowned";

// «Los más coronados» (openspec: add-most-crowned-ranking, spec play-hub): bloque de la vista Cuadros y página completa. Las cifras son de
// todos los cuadros, sin nombres; cada fila enlaza a la ficha, donde «Lo coronaron» dice quién (lo que quien mira puede ver).

export const CROWNED_PARAM = "crowned";

/** Selector de tipo con enlaces (sin JavaScript): en el bloque cambia `crowned`; en la página, `type`. */
function TypeSelector({
  data,
  hrefOf,
  label,
  labelOf,
}: {
  data: MostCrownedBlock;
  hrefOf: (type: TournamentEntityType) => string;
  label: string;
  labelOf: (type: TournamentEntityType) => string;
}) {
  if (data.types.length < 2) return null;
  return (
    <nav aria-label={label} className="flex flex-wrap gap-2">
      {data.types.map((type) => (
        <Link
          key={type}
          href={hrefOf(type)}
          scroll={false}
          aria-current={type === data.type ? "true" : undefined}
          className={`rounded-full border px-3 py-1 font-data text-xs transition-colors ${type === data.type ? "border-amber text-amber" : "border-ink-border text-paper-muted hover:border-amber hover:text-paper"}`}
        >
          {labelOf(type)}
        </Link>
      ))}
    </nav>
  );
}

export async function CrownedList({ data }: { data: MostCrownedBlock }) {
  const t = await getTranslations("duels.play.crowned");
  return (
    <ol className="flex flex-col gap-1.5" aria-label={t(`types.${data.type}`)}>
      {data.rows.map((row) => (
        <li key={row.side.id}>
          <Link
            href={row.side.href}
            className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 rounded border border-ink-border bg-ink-surface px-3 py-2 transition-colors hover:border-amber"
          >
            <span className="w-6 shrink-0 font-data text-xs text-paper-muted">{row.rank}.</span>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate font-display text-sm text-paper">{row.side.name}</span>
              {row.side.artistName ? <span className="truncate font-body text-xs text-paper-muted">{row.side.artistName}</span> : null}
            </span>
            <span className="font-data text-xs text-amber">{t("champion", { count: row.champion })}</span>
            <span className="font-data text-xs text-paper-muted">
              {t("finals", { count: row.finals })} · {t("tournaments", { count: row.tournaments })}
            </span>
          </Link>
        </li>
      ))}
    </ol>
  );
}

/** El bloque de arriba de Cuadros: 5 filas y «Ver todo». */
export async function MostCrownedSection({ data }: { data: MostCrownedBlock }) {
  const t = await getTranslations("duels.play.crowned");
  return (
    <section id="most-crowned" aria-labelledby="most-crowned-heading" className="flex flex-col gap-3">
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="flex flex-col gap-1">
          <h2 id="most-crowned-heading" className="font-display text-xl text-paper">
            {t("title")}
          </h2>
          <p className="font-body text-sm text-paper-muted">{t("description")}</p>
        </div>
        <div className="flex items-center gap-3">
          <ShareAction kind="crowned" refId={data.type} />
          <Link href={`/tournaments/brackets/crowned?type=${data.type}`} className="font-data text-xs text-amber underline underline-offset-4">
            {t("seeAll")}
          </Link>
        </div>
      </header>
      <TypeSelector
        data={data}
        label={t("typeLabel")}
        labelOf={(type) => t(`types.${type}`)}
        hrefOf={(type) => `/tournaments/brackets?${CROWNED_PARAM}=${type}#most-crowned`}
      />
      {await CrownedList({ data })}
    </section>
  );
}

/** Los selectores de la página completa: tipo y, debajo, género (add-crowned-by-genre). Cambiar de tipo vuelve a «Todos». */
export async function CrownedPageSelector({ data }: { data: MostCrownedBlock }) {
  const [t, tGenres] = await Promise.all([getTranslations("duels.play.crowned"), getTranslations("catalog.genres")]);
  const genreHref = (genre: string | null) => `/tournaments/brackets/crowned?type=${data.type}${genre ? `&genre=${genre}` : ""}`;
  const offered = data.genre && !data.genres.includes(data.genre) ? [data.genre, ...data.genres] : data.genres;
  const scenes = offered.filter(isSceneKey);
  // Las escenas, en su propia fila y con el mismo parámetro (split-genres-sound-and-scenes-phase3, D4).
  const rows = [
    { label: t("genreLabel"), options: [null, ...offered.filter((genre) => !isSceneKey(genre))] },
    { label: t("sceneLabel"), options: scenes },
  ].filter((row) => row.options.length > 0);
  return (
    <div className="flex flex-col gap-3">
      <TypeSelector
        data={data}
        label={t("typeLabel")}
        labelOf={(type) => t(`types.${type}`)}
        hrefOf={(type) => `/tournaments/brackets/crowned?type=${type}`}
      />
      {(offered.length > 0 ? rows : []).map((row) => (
        <nav key={row.label} aria-label={row.label} className="flex flex-wrap items-baseline gap-2">
          {scenes.length > 0 ? (
            <span aria-hidden="true" className="w-14 shrink-0 font-data text-xs text-paper-muted">
              {row.label}
            </span>
          ) : null}
          {row.options.map((genre) => {
            const current = genre === data.genre;
            return (
              <Link
                key={genre ?? "all"}
                href={genreHref(genre)}
                scroll={false}
                aria-current={current ? "true" : undefined}
                className={`rounded-full border px-3 py-1 font-data text-xs transition-colors ${current ? "border-amber text-amber" : "border-ink-border text-paper-muted hover:border-amber hover:text-paper"}`}
              >
                {genre ? tGenres(`families.${genre}`) : t("genreAll")}
              </Link>
            );
          })}
        </nav>
      ))}
    </div>
  );
}

/** Referencia de Compartir: el tipo y, si hay, el género (`<tipo>.<familia>`). */
export function crownedShareRef(data: Pick<MostCrownedBlock, "type" | "genre">): string {
  return data.genre ? `${data.type}.${data.genre}` : data.type;
}
