"use client";

import type { ReactNode } from "react";
import { userTextProps } from "@/lib/user-text";
import { AppImage } from "@/components/ui/AppImage";
import { useLocale, useNow, useTimeZone, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { CoverThumb } from "@/components/catalog/CoverThumb";
import { ReactionBadge } from "@/components/diary/ReactionBadge";
import { formatStars } from "@/components/album/album-format";
import { targetHref } from "./feed-target";
import { listHref, reviewHref } from "@/lib/catalog-links";
import { StarRatingValue } from "@/components/social/StarRatingValue";
import { CommentTopicLabel } from "@/components/social/CommentTopicLabel";
import { isFeedEntryQuote } from "./feed-entry-tier";
import { withDateSections } from "./feed-date-sections";
import {
  groupFeedRuns,
  type FeedAlbumDayRow,
  type FeedEntryGroup,
  type FeedOpinionRow,
  type FeedRotationPeak,
} from "./feed-grouping";
import { ProsePanel, RelativeDate, TargetTitle } from "./feed-row-parts";
import { FEED_KIND_ICONS } from "./FeedKindIcons";
import { UserHoverCard } from "@/components/profiles/UserHoverCard";
import type { FeedComment, FeedEntry } from "@/lib/api/schemas/feed";
import { CompactRatingValue } from "@/components/home/compact-rating";

type FeedT = (key: string, values?: Record<string, string | number>) => string;

// Bloque intercalado entre filas (redesign-activity-phase3): `/activity` mete ahí, por debajo de `lg`, la tira de «Con más
// conversación» y la invitación sin sesión. `after` cuenta filas visibles (no los encabezados de bloque de fecha); si la lista
// tiene menos, el bloque va al final.
export interface FeedInterlude {
  key: string;
  after: number;
  node: ReactNode;
}

interface FeedActivityListProps {
  entries: FeedEntry[];
  // "feed": actividad ajena — cada fila abre con la celda de carátula/disco y
  // ancla en el autor. "self": tu propio rastro — sin celda ni autor, con un
  // riel izquierdo continuo. Ver openspec/changes/redesign-feed, decisiones 3 y 10.
  // "own": tu propio rastro con la anatomía de "feed" (celda de carátula) pero sin
  // autor — la pestaña "Tú" de `/activity`, para que se lea igual que las otras dos
  // (redesign-activity-page, D6). Inicio sigue con "self".
  variant?: "feed" | "self" | "own";
  // Pliega una cita larga (comentario o nota de escucha) que supera 6 líneas
  // de alto real, con un botón "Ver más"/"Ver menos". Opt-in: `FeedList`
  // (`/me/feed`) lo activa; los demás usos no lo pasan (ver
  // openspec/changes/add-feed-filters, Non-Goals).
  clamp?: boolean;
  // Encabezados "Hoy / Esta semana / Este mes / Antes" entre filas (redesign-activity-page, D7). Opt-in: solo
  // `/activity`; `/me/feed` e Inicio no los muestran.
  dateSections?: boolean;
  // La reseña como tarjeta de lectura —estrellas, titular, extracto a 4 líneas y "Leer reseña"— en vez de la cita
  // con borde petróleo (redesign-activity-page, D8). Opt-in: solo `/activity`.
  reviewCard?: boolean;
  // Filas por peso (redesign-activity-phase2). Opt-in: solo `/activity`. Las corridas plegadas con objetivo de catálogo se
  // dibujan como estante de carátulas, la reseña lleva carátula grande y tarjeta de lectura, la prosa va a 16 px y el
  // metadato a 13 px. Sin él, todo se dibuja como antes.
  weighted?: boolean;
  // Bloques entre filas, solo por debajo de `lg` (redesign-activity-phase3). Opt-in: solo `/activity`.
  interludes?: FeedInterlude[];
  // Última visita a `/me/feed`: con `dateSections`, lo posterior va bajo "Nuevo desde tu última visita"
  // (redesign-feed-people, D7).
  newSince?: string | null;
}

// Presentación del feed por peso de contenido: las entradas con prosa
// (comentario, escucha con nota) asientan el texto sobre un panel iluminado;
// el resto —favoritos, listas, ratings, escuchas sin nota— ocupan una fila de
// baseline. Superficie de solo lectura: los únicos controles son enlaces de
// navegación al autor y al objetivo.
export function FeedActivityList({
  entries,
  variant = "feed",
  clamp = false,
  dateSections = false,
  reviewCard = false,
  weighted = false,
  interludes = [],
  newSince = null,
}: FeedActivityListProps) {
  const t = useTranslations("feed");
  const locale = useLocale();
  const self = variant === "self";
  const hideAuthor = variant !== "feed";
  // `now` estable dentro del request (mismo valor que las fechas relativas):
  // `groupFeedRuns` lo usa para la ventana de 7 días del pico de rotación.
  const now = useNow();
  const timeZone = useTimeZone();
  // Una fila por persona, disco y día solo en el feed de seguidos (redesign-feed-entries, D1).
  const rows = groupFeedRuns(uniqueEntries(entries), now, { albumDays: variant === "feed", timeZone });

  return (
    <ul
      className={
        self
          ? // `ml-[5px]`: deja sitio a los hitos del riel, que asoman fuera del borde y
            // si no los recortaría el contenedor con scroll de Inicio.
            "ml-[5px] divide-y divide-ink-border border-l border-ink-border"
          : "divide-y divide-ink-border"
      }
    >
      {withInterludes(dateSections ? withDateSections(rows, now, timeZone, newSince) : rows, interludes, (row) => {
        if (row.kind === "date-section") {
          // Encabezado de bloque: un `<li>` corriente (con `role="presentation"` la lista tendría un hijo que no es un elemento); sin el
          // borde inferior de `divide-y`, así se lee pegado a las filas que agrupa.
          return (
            <li key={row.id} className="border-b-0 pb-1 pt-6 first:pt-0">
              {row.afterNew ? (
                // Cierre del bloque "Nuevo desde tu última visita" (redesign-feed-entries, D6).
                <p className="mb-5 flex items-center gap-3 font-data text-xs text-paper-muted before:h-px before:flex-1 before:bg-ink-border after:h-px after:flex-1 after:bg-ink-border">
                  {t("caughtUpMessage")}
                </p>
              ) : null}
              <h3
                className={`font-data ${weighted ? "text-xs" : "text-[11px]"} uppercase tracking-wider ${row.bucket === "new" ? "text-amber" : "text-paper-muted"}`}
              >
                {t(`community.dateSection.${row.bucket}`)}
              </h3>
            </li>
          );
        }

        // Fila subordinada, indentada a la columna del título de las filas
        // normales (celda `size-11 sm:size-12` + `gap-3 sm:gap-4`), sin celda:
        // tanto el grupo colapsado como el pico de rotación se leen como
        // contexto, no como evento destacado.
        const subordinateClass = `${self ? "relative py-2 pl-4" : "py-3 pl-14 sm:pl-16"} first:pt-0 last:pb-0`;
        const subordinateDot = self ? <TimelineDot top="top-3" /> : null;

        if (row.kind === "rotation-peak") {
          return (
            <li key={row.id} className={subordinateClass}>
              {subordinateDot}
              <RotationPeakRow peak={row} t={t} hideAuthor={hideAuthor} />
            </li>
          );
        }

        if (row.kind === "group") {
          // Con `weighted`, una corrida con objetivos de catálogo deja de ser subordinada: va a todo el ancho, con su
          // estante de carátulas (redesign-activity-phase2). Las de seguir conservan la línea de texto.
          const shelf = weighted && !self && isShelfGroup(row);
          return (
            <li key={row.id} className={shelf ? "py-4 first:pt-0 last:pb-0" : subordinateClass}>
              {subordinateDot}
              <GroupRow group={row} t={t} hideAuthor={hideAuthor} shelf={shelf} weighted={weighted} />
            </li>
          );
        }

        if (row.kind === "opinion") {
          return (
            <li key={row.id} className={`${self ? "relative py-3 pl-4" : "py-4"} first:pt-0 last:pb-0`}>
              {self ? <TimelineDot filled top="top-4" /> : null}
              <OpinionRow
                row={row}
                t={t}
                self={self}
                hideAuthor={hideAuthor}
                clamp={clamp}
                reviewCard={reviewCard}
                weighted={weighted}
              />
            </li>
          );
        }

        if (row.kind === "album-day") {
          return (
            <li key={row.id} className="py-4 first:pt-0 last:pb-0">
              <AlbumDayRow row={row} t={t} clamp={clamp} reviewCard={reviewCard} weighted={weighted} />
            </li>
          );
        }

        if (row.kind === "follow") {
          return (
            <li key={`follow-${row.id}`} className={subordinateClass}>
              {subordinateDot}
              <FollowRow entry={row} t={t} hideAuthor={hideAuthor} />
            </li>
          );
        }

        if (row.kind === "follow-artist") {
          return (
            <li key={`follow-artist-${row.id}`} className={subordinateClass}>
              {subordinateDot}
              <FollowArtistRow entry={row} t={t} hideAuthor={hideAuthor} />
            </li>
          );
        }

        const heavy = isFeedEntryQuote(row);
        const body = proseBody(row);

        if (self) {
          // Ritmo más apretado que "Tu feed": título, artista y reacción
          // comparten una línea (sin celda ni autor que ya la separan) para
          // que una entrada de sola presencia quede en dos líneas, no cuatro.
          // La nota va en su propia línea, como en "feed": compartiendo la del
          // título saltaba de lugar según el largo del título.
          return (
            <li
              key={entryKey(row)}
              className={`relative ${heavy ? "py-3" : "py-2.5"} first:pt-0 last:pb-0 pl-4`}
            >
              <TimelineDot filled={heavy} top={heavy ? "top-4" : "top-[0.875rem]"} />
              <MetaLine entry={row} t={t} hideAuthor />
              <div className="mt-1 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                <TargetTitle {...targetLink(row)} layout="inline" />
                <EntryReaction entry={row} inline />
              </div>
              {row.kind === "rating" ? <RatingValue entry={row} t={t} locale={locale} /> : null}
              {row.kind === "review" ? <ReviewKicker title={row.title} /> : null}
              {heavy && body ? (
                <ProsePanel
                  body={body}
                  variant={row.kind === "listen" ? "impression" : "comment"}
                  clamp={clamp}
                  accent={row.kind === "review" ? "review" : undefined}
                />
              ) : null}
            </li>
          );
        }

        return (
          <li key={entryKey(row)} className={`${heavy ? "py-4" : "py-3"} first:pt-0 last:pb-0`}>
            <div className="flex gap-3 sm:gap-4">
              <FeedCell entry={row} large={weighted && row.kind === "review"} />
              <div className="min-w-0 flex-1">
                <MetaLine entry={row} t={t} hideAuthor={hideAuthor} weighted={weighted} />
                <TargetTitle {...targetLink(row)} />
                <EntryReaction entry={row} />
                {row.kind === "rating" ? <RatingValue entry={row} t={t} locale={locale} /> : null}
                {row.kind === "review" && reviewCard ? (
                  <ReviewCard review={row} t={t} weighted={weighted} />
                ) : (
                  <>
                    {row.kind === "review" ? <ReviewKicker title={row.title} /> : null}
                    {heavy && body ? (
                      <ProsePanel
                        body={body}
                        variant={row.kind === "listen" ? "impression" : "comment"}
                        clamp={clamp}
                        accent={row.kind === "review" ? "review" : undefined}
                        size={weighted ? "base" : "sm"}
                      />
                    ) : null}
                  </>
                )}
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

// Dibuja las filas e intercala los bloques después de la fila `after` (sin contar encabezados de fecha); los que no
// alcanzaron su posición van al final. Cada bloque aparece una sola vez.
function withInterludes<R extends { kind: string }>(
  list: R[],
  interludes: FeedInterlude[],
  render: (row: R) => ReactNode,
): ReactNode[] {
  const pending = [...interludes].sort((a, b) => a.after - b.after);
  const block = (interlude: FeedInterlude) => (
    <li key={`interlude-${interlude.key}`} className="py-4 first:pt-0 last:pb-0 lg:hidden">
      {interlude.node}
    </li>
  );
  const items: ReactNode[] = [];
  let count = 0;
  for (const row of list) {
    items.push(render(row));
    if (row.kind === "date-section") continue;
    count += 1;
    while (pending.length > 0 && pending[0]!.after <= count) items.push(block(pending.shift()!));
  }
  for (const interlude of pending) items.push(block(interlude));
  return items;
}

// Corrida de sola presencia (3+ escuchas o favoritos consecutivos de un autor)
// plegada en una fila: la actividad ambiente se lee como ambiente, no
// itemizada. Fila subordinada — indentada a la columna del título, sin celda.
function GroupRow({
  group,
  t,
  hideAuthor,
  shelf = false,
  weighted = false,
}: {
  group: FeedEntryGroup;
  t: FeedT;
  hideAuthor: boolean;
  // Estante de carátulas en vez de la línea de títulos (redesign-activity-phase2).
  shelf?: boolean;
  weighted?: boolean;
}) {
  const locale = useLocale();
  const shown = group.entries.slice(0, 4);
  const more = group.entries.length - shown.length;
  const verb =
    group.groupedKind === "listen"
      ? t("groupListens", { count: group.entries.length })
      : group.groupedKind === "favorite"
        ? t("groupFavorites", { count: group.entries.length })
        : group.groupedKind === "follow"
          ? t("groupFollows", { count: group.entries.length })
          : group.groupedKind === "follow-artist"
            ? t("groupFollowArtists", { count: group.entries.length })
            : group.groupedKind === "collection"
              ? t("groupCollection", { count: group.entries.length })
              : group.groupedKind === "wanted"
                ? t("groupWanted", { count: group.entries.length })
                : ratingGroupVerb(group.entries, t, locale);

  const metaSize = weighted ? "text-[13px]" : "text-xs";
  const moreLink =
    more > 0 ? (
      <Link
        href={`/users/${encodeURIComponent(group.author.username)}`}
        className="transition-colors hover:text-amber"
      >
        {t("groupMore", { count: more })}
      </Link>
    ) : null;

  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <span className={`min-w-0 font-data ${metaSize} text-paper-muted`}>
          {hideAuthor ? null : <AuthorIdentity author={group.author} size={weighted ? "md" : "sm"} />}
          {/* El verbo sigue al autor ("@ana · registró 3 escuchas"); sin autor (el propio rastro) abre la línea y va
              con mayúscula, como "Creó un Camino". */}
          <MetaUnit separator={!hideAuthor}>
            {hideAuthor ? verb.charAt(0).toLocaleUpperCase(locale) + verb.slice(1) : verb}
          </MetaUnit>
          <InlineDate iso={group.createdAt} />
        </span>
        <ColumnDate iso={group.createdAt} sizeClass={metaSize} />
      </div>
      {shelf ? (
        <>
          <ShelfGrid entries={shown} t={t} locale={locale} />
          {moreLink ? <p className="mt-2 font-data text-xs text-paper-muted">{moreLink}</p> : null}
        </>
      ) : (
      <p className="mt-1 font-data text-xs text-paper-muted">
        {shown.map((entry, index) => {
          const { href, label } = targetLink(entry);
          return (
            <span key={entry.id}>
              {index > 0 ? ", " : ""}
              <Link href={href} className="text-paper transition-colors hover:text-amber">
                {label}
              </Link>
              {entry.kind === "rating" ? (
                <span>
                  {" "}(<span className="text-amber">★</span> {ratingGroupValue(entry, locale)})
                </span>
              ) : null}
            </span>
          );
        })}
        {moreLink ? <> {moreLink}</> : null}
      </p>
      )}
    </div>
  );
}

// Una corrida se dibuja como estante cuando sus elementos tienen un objetivo de catálogo con (posible) carátula; las de
// seguir a una persona o a un artista no tienen qué mostrar en una celda.
function isShelfGroup(group: FeedEntryGroup): boolean {
  return group.groupedKind !== "follow" && group.groupedKind !== "follow-artist";
}

// Estante de una corrida plegada (redesign-activity-phase2): hasta 4 elementos con carátula (o el disco de reserva),
// título truncado y, en las valoraciones, la nota compacta de rating-display (`★ 4,5` / `★ 86/100`).
function ShelfGrid({ entries, t, locale }: { entries: FeedEntryGroup["entries"]; t: FeedT; locale: string }) {
  return (
    <ul className="mt-3 grid max-w-[26rem] grid-cols-4 gap-2 sm:gap-3">
      {entries.map((entry) => {
        const { href, label } = targetLink(entry);
        return (
          <li key={entry.id} className="min-w-0">
            <Link href={href} title={label} className="group flex flex-col gap-1.5">
              <CoverThumb
                cover={coverForEntry(entry)}
                label=""
                className="aspect-square w-full shadow-sm shadow-black/40 ring-1 ring-ink-border"
              />
              <span className="truncate font-display text-xs text-paper transition-colors group-hover:text-amber">
                {label}
              </span>
            </Link>
            {entry.kind === "rating" ? (
              <p className="mt-0.5 font-data text-xs text-paper">
                <span className="sr-only">{ratingLabel(entry.stars, entry.detailedScore, t, locale)}</span>
                <span aria-hidden="true">
                  <span className="text-amber">★</span> {ratingGroupValue(entry, locale)}
                </span>
              </p>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

// Partes del desglose de una corrida de valoraciones por tipo de objetivo (openspec: group-mixed-feed-runs, D3), en
// el orden de desempate: discos, canciones, artistas.
const RATING_PARTS = [
  { type: "release-group", key: "album" },
  { type: "recording", key: "song" },
  { type: "artist", key: "artist" },
] as const;

// "valoró 2 canciones y 1 disco": cada tipo con su cantidad, de mayor a menor, unidos como lista del idioma. Con un solo
// tipo queda "valoró 3 discos". Antes, todo grupo que no era de álbumes se rotulaba como canciones, también los de
// artistas.
function ratingGroupVerb(entries: FeedEntryGroup["entries"], t: FeedT, locale: string): string {
  const counts = RATING_PARTS.map((part, order) => ({
    ...part,
    order,
    count: entries.filter((entry) => entry.kind === "rating" && entry.target.type === part.type).length,
  }))
    .filter((part) => part.count > 0)
    .sort((a, b) => b.count - a.count || a.order - b.order);
  const parts = new Intl.ListFormat(locale, { style: "long", type: "conjunction" }).format(
    counts.map((part) => t(`groupRatingParts.${part.key}`, { count: part.count })),
  );
  return t("groupRatingsMixed", { parts });
}

// Pico de rotación (openspec: add-feed-rotation-peak): una corrida de escuchas
// del mismo objetivo en 7 días se sintetiza como "En rotación", no como una
// lista de títulos repetidos. Misma anatomía subordinada que `GroupRow` —
// línea de metadato + el objetivo enlazado debajo. Tono cultural: la única
// métrica es la cuenta de la semana, sin racha, sin fuego, sin exclamaciones.
function RotationPeakRow({
  peak,
  t,
  hideAuthor,
}: {
  peak: FeedRotationPeak;
  t: FeedT;
  hideAuthor: boolean;
}) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <span className="min-w-0 font-data text-xs text-paper-muted">
          {hideAuthor ? null : <AuthorIdentity author={peak.author} />}
          <MetaUnit separator={!hideAuthor}>{t("rotationPeak", { count: peak.count })}</MetaUnit>
          <InlineDate iso={peak.createdAt} />
        </span>
        <ColumnDate iso={peak.createdAt} />
      </div>
      <p className="mt-1 font-data text-xs text-paper-muted">
        <Link
          href={targetHref(
            peak.target.type,
            peak.target.id,
            peak.target.title,
            peak.target.artistName ?? null,
          )}
          className="text-paper transition-colors hover:text-amber"
        >
          {peak.target.title}
        </Link>
        {peak.target.artistName ? ` · ${peak.target.artistName}` : null}
      </p>
    </div>
  );
}

// Tier 4 activo (openspec: add-feed-kind-differentiation): la fila más
// callada del sistema — sin celda, sin objetivo de catálogo, una sola línea.
// Misma anatomía subordinada que `GroupRow`/`RotationPeakRow`, pero sin la
// segunda línea de objetivo (el "objetivo" es la persona seguida, ya enlazada
// en la propia línea de metadato).
function FollowRow({
  entry,
  t,
  hideAuthor,
}: {
  entry: Extract<FeedEntry, { kind: "follow" }>;
  t: FeedT;
  hideAuthor: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <span className="min-w-0 font-data text-xs text-paper-muted">
        {/* Ícono, autor y verbo como una sola unidad: el ícono nunca queda solo al final de una línea. */}
        <MetaUnit>
          <span aria-hidden="true" className="mr-1 inline-flex translate-y-px align-middle">
            {FEED_KIND_ICONS.follow}
          </span>
          {hideAuthor ? null : (
            <>
              <AuthorIdentity author={entry.author} />
              {" "}
            </>
          )}
          {t("followVerb")}
        </MetaUnit>{" "}
        <UserHoverCard username={entry.followedUser.username}>
          <Link
            href={`/users/${encodeURIComponent(entry.followedUser.username)}`}
            className="text-paper transition-colors hover:text-amber"
          >
            {entry.followedUser.displayName ?? `@${entry.followedUser.username}`}
          </Link>
        </UserHoverCard>
        <InlineDate iso={entry.createdAt} />
      </span>
      <ColumnDate iso={entry.createdAt} />
    </div>
  );
}

// Tier 4 activo (openspec: add-artist-follow-feed-entry), misma anatomía que
// `FollowRow` — la única diferencia es el objetivo (artista, no persona) y que
// no hay noción de perfil privado sobre el objetivo.
function FollowArtistRow({
  entry,
  t,
  hideAuthor,
}: {
  entry: Extract<FeedEntry, { kind: "follow-artist" }>;
  t: FeedT;
  hideAuthor: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <span className="min-w-0 font-data text-xs text-paper-muted">
        <MetaUnit>
          <span aria-hidden="true" className="mr-1 inline-flex translate-y-px align-middle">
            {FEED_KIND_ICONS["follow-artist"]}
          </span>
          {hideAuthor ? null : (
            <>
              <AuthorIdentity author={entry.author} />
              {" "}
            </>
          )}
          {t("followArtistVerb")}
        </MetaUnit>{" "}
        <Link href={targetHref("artist", entry.artist.id, entry.artist.name)} className="text-paper transition-colors hover:text-amber">
          {entry.artist.name}
        </Link>
        <InlineDate iso={entry.createdAt} />
      </span>
      <ColumnDate iso={entry.createdAt} />
    </div>
  );
}

// Titular propio de la reseña, cuando existe. El rótulo "Reseña" que iba acá
// arriba se retiró: la línea de metadato ya dice "Reseñó" con su ícono y el
// borde petróleo de la prosa marca el tipo — eran tres señales para lo mismo.
function ReviewKicker({ title }: { title: string | null }) {
  return title ? <p className="mt-1.5 font-display text-sm text-paper">{title}</p> : null;
}

// Tarjeta de lectura de una reseña (redesign-activity-page, D8): superficie elevada con las estrellas (si la reseña
// viene fusionada con su valoración), el titular, un extracto plegado a 4 líneas y el enlace a la reseña completa. Sin
// "Ver más": leerla entera es ir a su página, donde están sus comentarios.
function ReviewCard({
  review,
  t,
  rating = null,
  weighted = false,
}: {
  review: Extract<FeedEntry, { kind: "review" }>;
  t: FeedT;
  rating?: ReactNode;
  // Tarjeta de lectura de `/activity` (redesign-activity-phase2): titular a 20 px y extracto a 16 px.
  weighted?: boolean;
}) {
  return (
    <div className="mt-2 max-w-[60ch] rounded-lg border border-ink-border bg-ink-surface px-3 py-3 sm:px-4">
      {rating ? <div className="[&>span]:mt-0">{rating}</div> : null}
      {review.title ? (
        <p className={`font-display ${weighted ? "text-xl leading-snug" : "text-base"} text-paper${rating ? " mt-1.5" : ""}`}>{review.title}</p>
      ) : null}
      <p
        className={`line-clamp-4 whitespace-pre-wrap font-body ${weighted ? "text-base" : "text-sm"} text-paper${rating || review.title ? " mt-1" : ""}`}
        {...userTextProps(review.language)}
      >
        {review.body}
      </p>
      <Link
        href={reviewHref(review.author.username, review.target.title, review.id)}
        className="mt-2 inline-block font-data text-xs text-paper-muted underline decoration-dotted underline-offset-2 transition-colors hover:text-amber"
      >
        {t("community.readReview")}
      </Link>
    </div>
  );
}

// `own`: el rastro propio. Ahí una Lámina privada no se «publicó», así que se dice que se armó.
function actionLabel(entry: FeedEntry, t: FeedT, own = false): string {
  switch (entry.kind) {
    case "listen":
      return t(`context.${entry.listenContext}`);
    case "favorite":
      return t("favoriteLabel");
    case "rating":
      return t("ratingVerb");
    case "comment":
      return t("commentLabel");
    case "review":
      // El título ya no va acá: pasa a ser su propio titular (ver `ReviewKicker`).
      return t("reviewVerb");
    case "list":
      if (entry.list.laminaKind) {
        return t(`${own ? "laminaOwn" : "laminaKind"}.${entry.list.laminaKind === "versus" && entry.list.entityType === "release-group" ? "versusAlbums" : entry.list.laminaKind}.${entry.event}`, { champion: entry.list.champion ?? "" });
      }
      return entry.list.lamina ? t(`lamina.${entry.event}`) : t(`list.${entry.event}`);
    case "game":
      return t(`game.${entry.game.type}`);
    case "follow":
      return t("followVerb");
    case "follow-artist":
      return t("followArtistVerb");
    case "collection":
      return `${t("collectionLabel")} · ${t(`format.${entry.format}`)}`;
    case "wanted":
      return `${t("wantedLabel")} · ${entry.format ? t(`format.${entry.format}`) : t("anyFormat")}`;
    case "camino":
      return entry.camino.albumCount > 0
        ? `${t(`camino.${entry.event}`)} · ${t("caminoAlbums", { count: entry.camino.albumCount })}`
        : t(`camino.${entry.event}`);
  }
}

// Key de React por entrada: un Camino puede aparecer dos veces en la misma
// página (creado y completado) con el mismo id.
function entryKey(entry: FeedEntry): string {
  return entry.kind === "camino" ? `camino-${entry.event}-${entry.id}` : `${entry.kind}-${entry.id}`;
}

// La paginación es por offset: si entra actividad nueva entre una página y la siguiente (por ejemplo,
// una valoración desde "+ Añadir" con Inicio abierto), la página siguiente repite la última entrada de
// la anterior. Se conserva la primera aparición, que es la que ya estaba en pantalla.
function uniqueEntries(entries: FeedEntry[]): FeedEntry[] {
  const seen = new Set<string>();
  return entries.filter((entry) => {
    const key = entryKey(entry);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

// El feed muestra el puntaje detallado cuando el autor lo puso (openspec:
// expand-feed-coverage, revierte D7 de define-detailed-score solo para el feed):
// `86/100` en lugar de `4,5`, y la etiqueta accesible lo incluye.
function ratingLabel(stars: string, detailedScore: number | null, t: FeedT, locale: string): string {
  const formatted = formatStars(Number(stars), locale);
  return detailedScore != null
    ? t("ratingLabelScore", { stars: formatted, score: detailedScore })
    : t("ratingLabel", { stars: formatted });
}

// Hito sobre el riel izquierdo del rastro propio, alineado con la línea de
// metadato: convierte el borde continuo en una línea de tiempo legible. Las
// entradas con prosa (reseña, comentario, nota) llevan el hito relleno.
// `top` = padding superior de la fila + medio renglón de metadato − medio hito.
function TimelineDot({ filled = false, top }: { filled?: boolean; top: string }) {
  return (
    <span
      aria-hidden="true"
      data-timeline-dot=""
      className={`absolute -left-[4.5px] ${top} size-2 rounded-full ring-4 ring-ink [li:first-child>&]:top-1 ${
        filled ? "bg-paper" : "bg-paper-muted/60"
      }`}
    />
  );
}

function RatingValue({
  entry,
  t,
  locale,
}: {
  entry: Extract<FeedEntry, { kind: "rating" }>;
  t: FeedT;
  locale: string;
}) {
  return (
    <StarRatingValue
      stars={entry.stars}
      detailedScore={entry.detailedScore}
      showScore
      label={ratingLabel(entry.stars, entry.detailedScore, t, locale)}
    />
  );
}

// Valor compacto para una valoración dentro de una fila de grupo plegada — sin repetir la fila
// de estrellas completa por cada entrada de la corrida. Se muestra tras la estrella de la forma
// compacta (rating-display): `★ 86/100` con puntaje detallado, `★ 4,5` sin él; nunca un número
// suelto ni ambos.
// El puntaje va en su `ScoreChip` (color de su nivel, openspec: color-scores-sitewide).
function ratingGroupValue(entry: Extract<FeedEntry, { kind: "rating" }>, locale: string): ReactNode {
  return <CompactRatingValue stars={entry.stars} detailedScore={entry.detailedScore} locale={locale} />;
}

function audienceLabel(entry: FeedEntry, t: FeedT): string | null {
  return entry.kind === "listen" ||
    entry.kind === "favorite" ||
    entry.kind === "list" ||
    entry.kind === "collection" ||
    entry.kind === "wanted" ||
    entry.kind === "camino"
    ? t(`audience.${entry.audience}`)
    : null;
}

function proseBody(entry: FeedEntry): string | null {
  if (entry.kind === "comment") return entry.body;
  if (entry.kind === "review") return entry.body;
  if (entry.kind === "listen") return entry.body;
  return null;
}

function targetLink(
  entry: FeedEntry,
): { href: string; label: string; artist: string | null; artistHref: string | null } {
  if (entry.kind === "list") {
    return {
      href: entry.list.lamina
        ? `/users/${encodeURIComponent(entry.author.username)}/cards/${entry.list.id}`
        : listHref(entry.author.username, entry.list.title, entry.list.id),
      label: entry.list.title,
      artist: null,
      artistHref: null,
    };
  }
  if (entry.kind === "game") {
    return {
      href: entry.game.type === "live" ? `/live/${entry.id}` : `/leagues/${entry.id}`,
      label: entry.game.title,
      artist: null,
      artistHref: null,
    };
  }
  if (entry.kind === "camino") {
    return {
      href: `/users/${encodeURIComponent(entry.author.username)}/caminos/${entry.camino.id}`,
      label: entry.camino.title,
      artist: null,
      artistHref: null,
    };
  }
  if (entry.kind === "follow") {
    return {
      href: `/users/${encodeURIComponent(entry.followedUser.username)}`,
      label: entry.followedUser.displayName ?? `@${entry.followedUser.username}`,
      artist: null,
      artistHref: null,
    };
  }
  if (entry.kind === "follow-artist") {
    return {
      href: targetHref("artist", entry.artist.id, entry.artist.name),
      label: entry.artist.name,
      artist: null,
      artistHref: null,
    };
  }
  const type = entry.kind === "favorite" ? entry.targetType : entry.target.type;
  return {
    href: targetHref(type, entry.target.id, entry.target.title, entry.target.artistName ?? null),
    label: entry.target.title,
    artist: entry.target.artistName ?? null,
    // Enlaza el nombre del artista a su página cuando el objetivo es un álbum
    // o una canción con artista acreditado (openspec: add-feed-artist-link) —
    // `artistId` viene nulo cuando el objetivo ya es el artista (el título ya
    // enlaza ahí) o cuando no hay artista acreditado.
    artistHref: entry.target.artistId
      ? targetHref("artist", entry.target.artistId, entry.target.artistName ?? "")
      : null,
  };
}

function coverForEntry(entry: FeedEntry): string | null {
  if (entry.kind === "list" || entry.kind === "follow" || entry.kind === "follow-artist" || entry.kind === "camino" || entry.kind === "game") {
    return null;
  }
  const type = entry.kind === "favorite" ? entry.targetType : entry.target.type;
  return type === "release-group" ? entry.target.coverThumbUrl : null;
}

// Celda izquierda fija: carátula del objetivo o disco de vinilo. Columna
// rígida — la ausencia de arte no deja hueco. Decorativa: el título va al lado.
// `large`: la reseña en `/activity` (redesign-activity-phase2) dobla la celda desde `sm`; en el teléfono se queda en 48 px
// para no quitarle ancho a la tarjeta.
function FeedCell({ entry, large = false }: { entry: FeedEntry; large?: boolean }) {
  return (
    <CoverThumb
      cover={coverForEntry(entry)}
      label=""
      className={`${large ? "size-12 sm:size-24" : "size-11 sm:size-12"} shadow-sm shadow-black/40 ring-1 ring-ink-border`}
    />
  );
}

// Línea de metadato: [autor ·] verbo [· audiencia en el rastro propio], con la fecha relativa a la
// derecha. IBM Plex Mono `text-xs` muted, secundaria al título. En el rastro
// propio se omite el autor.
function MetaLine({
  entry,
  t,
  hideAuthor,
  label,
  iconKind,
  topic,
  weighted = false,
}: {
  entry: FeedEntry;
  t: FeedT;
  hideAuthor: boolean;
  // Metadato a 13 px y avatar de 22 px en `/activity` (redesign-activity-phase2).
  weighted?: boolean;
  // Verbo e ícono propios de la fila fusionada de opinión (ver `OpinionRow`).
  label?: string;
  iconKind?: FeedEntry["kind"];
  // Tema del comentario de artista (add-artist-comment-topics); en la fila fusionada el comentario
  // no es la entrada primaria, así que el tema llega aparte.
  topic?: FeedComment["topic"];
}) {
  // La audiencia que eligió otra persona no le dice nada al lector (si la ve, puede verla): solo en el rastro propio
  // (refine-feed-page-phase1, D4).
  const audience = hideAuthor ? audienceLabel(entry, t) : null;
  const commentTopic = topic ?? (entry.kind === "comment" ? entry.topic : null);
  const icon = FEED_KIND_ICONS[iconKind ?? entry.kind];
  return (
    <div className="flex items-baseline justify-between gap-3">
      <span className={`min-w-0 font-data ${weighted ? "text-[13px]" : "text-xs"} text-paper-muted`}>
        {hideAuthor ? null : <AuthorIdentity author={entry.author} size={weighted ? "md" : "sm"} />}
        {/* El ícono va pegado a su verbo dentro de la misma unidad: antes se separaban en móvil ("· 📄" arriba,
            "Valoró, reseñó y comentó" abajo). */}
        <MetaUnit separator={!hideAuthor}>
          {icon ? (
            <span aria-hidden="true" className="mr-1 inline-flex translate-y-px align-middle">
              {icon}
            </span>
          ) : null}
          {label ?? actionLabel(entry, t, hideAuthor)}
        </MetaUnit>
        {audience ? <MetaUnit separator>{audience}</MetaUnit> : null}
        {commentTopic ? (
          <MetaUnit separator>
            <CommentTopicLabel topic={commentTopic} />
          </MetaUnit>
        ) : null}
        <InlineDate iso={entry.createdAt} />
      </span>
      <ColumnDate iso={entry.createdAt} sizeClass={weighted ? "text-[13px]" : undefined} />
    </div>
  );
}

// Unidad indivisible de la línea de metadato (redesign-activity-page, D5): el salto de línea solo cae entre unidades
// completas. El separador " · " va al inicio de la unidad, nunca al final de la anterior, así ninguna línea termina
// en "·". El espacio previo queda fuera de la unidad para que el navegador pueda partir ahí.
// Es `inline-block` con tope de ancho y no `nowrap`: baja entera a la línea siguiente si no cabe en la actual, pero una
// que trae un nombre libre ("Coronó a … campeón de un cuadro") y no cabe ni en una línea propia se parte por dentro en
// vez de ensanchar la página en el teléfono.
function MetaUnit({ separator = false, children }: { separator?: boolean; children: ReactNode }) {
  return (
    <>
      {separator ? " " : null}
      <span data-meta-unit="" className="inline-block max-w-full break-words">
        {separator ? "· " : null}
        {children}
      </span>
    </>
  );
}

// Fecha de una fila de metadato. Desde `sm` va a la derecha en su propia columna (`ColumnDate`); por debajo viaja al
// final del texto como una unidad más (`InlineDate`), para no reservar una columna que obligue a partir la línea del
// autor. Solo una de las dos se muestra en cada ancho.
function InlineDate({ iso }: { iso: string }) {
  return (
    <span className="sm:hidden">
      {" "}
      <span className="whitespace-nowrap">
        {"· "}
        {/* Hereda el tamaño de la línea de metadato, también los 13 px de `/activity`. */}
        <RelativeDate iso={iso} sizeClass="" />
      </span>
    </span>
  );
}

function ColumnDate({ iso, sizeClass }: { iso: string; sizeClass?: string }) {
  return <RelativeDate iso={iso} className="hidden sm:inline" sizeClass={sizeClass} />;
}

// Fila fusionada de opinión (openspec: expand-feed-coverage, D6): valoración,
// reseña y/o comentario contiguos del mismo autor sobre el mismo objetivo, en
// una sola fila — verbo compuesto, estrellas con puntaje, reseña y comentario
// como citas. Misma anatomía que una fila normal (celda + columna de texto en
// "feed"; sin celda ni autor en "self").
function OpinionRow({
  row,
  t,
  self,
  hideAuthor,
  clamp,
  reviewCard = false,
  weighted = false,
}: {
  row: FeedOpinionRow;
  t: FeedT;
  self: boolean;
  hideAuthor: boolean;
  clamp: boolean;
  reviewCard?: boolean;
  weighted?: boolean;
}) {
  const locale = useLocale();
  const primary: FeedEntry = row.rating ?? row.review ?? row.comment!;
  const parts = [row.rating && "rating", row.review && "review", row.comment && "comment"].filter(Boolean);
  const verb = t(`opinion.${parts.join("_")}`);
  const iconKind = row.review ? "review" : "comment";

  const content = (
    <>
      <MetaLine
        entry={primary}
        t={t}
        hideAuthor={hideAuthor}
        label={verb}
        iconKind={iconKind}
        topic={row.comment?.topic}
        weighted={weighted}
      />
      <TargetTitle {...targetLink(primary)} layout={self ? "inline" : undefined} />
      {row.review && reviewCard ? (
        // Con tarjeta, las estrellas de la valoración fusionada van dentro de ella, junto al texto que califican.
        <ReviewCard
          review={row.review}
          t={t}
          rating={row.rating ? <RatingValue entry={row.rating} t={t} locale={locale} /> : null}
          weighted={weighted}
        />
      ) : (
        <>
          {row.rating ? <RatingValue entry={row.rating} t={t} locale={locale} /> : null}
          {row.review ? (
            <>
              <ReviewKicker title={row.review.title} />
              <ProsePanel body={row.review.body} language={row.review.language} variant="comment" clamp={clamp} accent="review" />
            </>
          ) : null}
        </>
      )}
      {row.comment ? (
        <ProsePanel body={row.comment.body} language={row.comment.language} variant="comment" clamp={clamp} size={weighted ? "base" : "sm"} />
      ) : null}
    </>
  );

  if (self) return content;
  return (
    <div className="flex gap-3 sm:gap-4">
      <FeedCell entry={primary} large={weighted && Boolean(row.review)} />
      <div className="min-w-0 flex-1">{content}</div>
    </div>
  );
}

// Fila por persona, disco y día (redesign-feed-entries, D2): celda y título del álbum, autor y fecha sin verbo (lo
// dicen los chips), chips de acción y, debajo, reseña, comentario y nota de escucha. Solo en el feed de seguidos.
function AlbumDayRow({
  row,
  t,
  clamp,
  reviewCard,
  weighted = false,
}: {
  row: FeedAlbumDayRow;
  t: FeedT;
  clamp: boolean;
  reviewCard: boolean;
  weighted?: boolean;
}) {
  const prose = weighted ? "base" : "sm";
  const locale = useLocale();
  const chips: { key: string; kind: FeedEntry["kind"]; label: ReactNode; ariaLabel?: string }[] = [];
  if (row.rating) {
    chips.push({
      key: "rating",
      kind: "rating",
      label: (
        <span>
          <span className="text-amber">★</span> {ratingGroupValue(row.rating, locale)}
        </span>
      ),
      ariaLabel: ratingLabel(row.rating.stars, row.rating.detailedScore, t, locale),
    });
  }
  if (row.favorite) chips.push({ key: "favorite", kind: "favorite", label: t("albumDay.favorite") });
  if (row.listen) {
    chips.push({
      key: "listen",
      kind: "listen",
      label: (
        <>
          {t(`context.${row.listen.listenContext}`)}
          {row.listen.reaction ? (
            <>
              {" · "}
              <ReactionBadge reaction={row.listen.reaction} />
            </>
          ) : null}
        </>
      ),
    });
  }
  if (row.collection) chips.push({ key: "collection", kind: "collection", label: actionLabel(row.collection, t) });
  if (row.wanted) chips.push({ key: "wanted", kind: "wanted", label: actionLabel(row.wanted, t) });

  return (
    <div className="flex gap-3 sm:gap-4">
      <FeedCell entry={row.primary} large={weighted && Boolean(row.review)} />
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-3">
          <span className={`min-w-0 font-data ${weighted ? "text-[13px]" : "text-xs"} text-paper-muted`}>
            <AuthorIdentity author={row.author} size={weighted ? "md" : "sm"} />
            <InlineDate iso={row.createdAt} />
          </span>
          <ColumnDate iso={row.createdAt} sizeClass={weighted ? "text-[13px]" : undefined} />
        </div>
        <TargetTitle {...targetLink(row.primary)} />
        {chips.length > 0 ? (
          <ul aria-label={t("albumDay.actions")} className="mt-2 flex flex-wrap gap-1.5">
            {chips.map((chip) => {
              const icon = FEED_KIND_ICONS[chip.kind];
              return (
                <li
                  key={chip.key}
                  aria-label={chip.ariaLabel}
                  className="inline-flex items-center gap-1 rounded-md border border-ink-border bg-ink-surface px-2 py-0.5 font-data text-[11px] text-paper"
                >
                  {icon ? (
                    <span aria-hidden="true" className="inline-flex text-paper-muted">
                      {icon}
                    </span>
                  ) : null}
                  {chip.label}
                </li>
              );
            })}
          </ul>
        ) : null}
        {row.review ? (
          reviewCard ? (
            <ReviewCard review={row.review} t={t} weighted={weighted} />
          ) : (
            <>
              <ReviewKicker title={row.review.title} />
              <ProsePanel body={row.review.body} language={row.review.language} variant="comment" clamp={clamp} accent="review" />
            </>
          )
        ) : null}
        {row.comment ? <ProsePanel body={row.comment.body} language={row.comment.language} variant="comment" clamp={clamp} size={prose} /> : null}
        {row.listen?.body ? (
          <ProsePanel body={row.listen.body} variant="impression" clamp={clamp} size={prose} />
        ) : null}
      </div>
    </div>
  );
}

function AuthorLink({ author }: { author: FeedEntry["author"] }) {
  return (
    <UserHoverCard username={author.username}>
      <Link
        href={`/users/${encodeURIComponent(author.username)}`}
        className="text-paper transition-colors hover:text-amber"
      >
        {author.displayName ?? `@${author.username}`}
      </Link>
    </UserHoverCard>
  );
}

// Sin foto de perfil real (no existe todavía en el producto), un círculo de
// iniciales le da al autor una unidad visual reconocible — mismo patrón que
// GitHub/Slack/Discord usan como *fallback*, no como maqueta descartable: si
// algún día se suma una foto real, este círculo sigue siendo exactamente ese
// fallback. Resuelve el problema de "sin foto no hay sensación de distinción
// de quién hizo la actividad" (feedback de usuario, 2026-09-05) sin tocar
// backend. Alcance v1: solo /me/feed (no diario, no Inicio) — ver
// openspec/changes/add-feed-filters.
//
// Paleta: 4 variantes tomadas de tokens YA existentes (petrol, ink-border,
// paper-muted y sus hover), nunca ámbar — el acento queda reservado para
// rating y foco, como manda la Regla de Rareza. La variante se elige de forma
// determinística por `id` (estable), no por username (podría cambiar).
const AVATAR_VARIANTS = [
  "bg-petrol text-paper",
  "bg-ink-border text-paper",
  "bg-petrol-hover text-ink",
  "bg-paper-muted text-ink",
] as const;

function avatarVariant(id: string): (typeof AVATAR_VARIANTS)[number] {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) | 0;
  return AVATAR_VARIANTS[Math.abs(hash) % AVATAR_VARIANTS.length]!;
}

function initialFor(author: FeedEntry["author"]): string {
  const source = author.displayName?.trim() || author.username;
  return source ? source[0]!.toUpperCase() : "?";
}

// Decorativo: el nombre ya lo dice `AuthorLink` al lado — repetirlo acá
// duplicaría el anuncio para lector de pantalla sin agregar información.
// `size="lg"` es el de la franja de personas de `/me/feed` (redesign-feed-people, D5).
// `size="md"` (22 px) es el de las filas de `/activity` (redesign-activity-phase2).
export function AuthorAvatar({ author, size = "sm" }: { author: FeedEntry["author"]; size?: "sm" | "md" | "lg" }) {
  const box = size === "lg" ? "size-10" : size === "md" ? "size-[22px]" : "size-5";
  if (author.avatarUrl) {
    const px = size === "lg" ? 40 : size === "md" ? 22 : 20;
    return (
      <AppImage
        src={author.avatarUrl}
        alt=""
        width={px}
        height={px}
        className={`${box} shrink-0 rounded-full object-cover`}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className={`inline-flex ${box} shrink-0 items-center justify-center rounded-full font-data ${size === "lg" ? "text-sm" : "text-[10px]"} font-medium leading-none ${avatarVariant(author.id)}`}
    >
      {initialFor(author)}
    </span>
  );
}

function AuthorIdentity({ author, size = "sm" }: { author: FeedEntry["author"]; size?: "sm" | "md" }) {
  return (
    <span className="inline-flex items-center gap-1.5 align-middle">
      <AuthorAvatar author={author} size={size} />
      <AuthorLink author={author} />
    </span>
  );
}

function EntryReaction({ entry, inline = false }: { entry: FeedEntry; inline?: boolean }) {
  if (entry.kind !== "listen" || !entry.reaction) return null;
  return (
    <span className={inline ? "shrink-0 font-data text-xs" : "mt-1 inline-block font-data text-xs"}>
      <ReactionBadge reaction={entry.reaction} />
    </span>
  );
}
