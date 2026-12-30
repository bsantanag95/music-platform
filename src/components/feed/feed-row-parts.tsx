"use client";

import { useFormatter, useLocale, useNow, useTimeZone, useTranslations } from "next-intl";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { userTextProps } from "@/lib/user-text";
import { Link } from "@/i18n/navigation";

// Piezas de presentación compartidas entre `FeedActivityList` y `DiaryActivityList`:
// genéricas por props simples (no por el tipo `FeedEntry`) para que el diario propio
// —que no tiene `kind` ni `author`— también pueda usarlas. Ver
// openspec/changes/redesign-diary, design.md decisión 3.

// Título del objetivo — el ancla tipográfica de la fila (Space Grotesk, un tamaño
// consistente). `stacked` pone el artista debajo en su propia línea; `inline` lo
// comparte con el título para un ritmo más apretado (rastro propio, diario propio).
// `artistHref`, cuando existe, enlaza el nombre del artista a su página
// (openspec: add-feed-artist-link) — opcional para que el diario propio (que no
// trae el id del artista acreditado) siga mostrándolo como texto plano.
export function TargetTitle({
  href,
  label,
  artist,
  artistHref = null,
  layout = "stacked",
}: {
  href: string;
  label: string;
  artist: string | null;
  artistHref?: string | null;
  layout?: "stacked" | "inline";
}) {
  const link = (
    <Link
      href={href}
      className="-mt-[3px] pt-[3px] font-display text-base text-paper decoration-amber/60 decoration-1 underline-offset-4 transition-colors hover:text-amber hover:underline"
    >
      {label}
    </Link>
  );

  const artistNode = artist
    ? artistHref
      ? (
          <Link href={artistHref} className="pb-[9px] transition-colors hover:text-paper">
            {artist}
          </Link>
        )
      : artist
    : null;

  if (layout === "inline") {
    return (
      <span className="flex min-w-0 flex-wrap items-baseline gap-x-2">
        {link}
        {artistNode ? <span className="font-data text-xs text-paper-muted">· {artistNode}</span> : null}
      </span>
    );
  }

  return (
    <div className="mt-1">
      {link}
      {artistNode ? <p className="font-data text-xs text-paper-muted">{artistNode}</p> : null}
    </div>
  );
}

// La prosa de una entrada pesada, tratada como cita — no como panel de UI: la
// misma familia visual que `ImpressionQuote` de `/me/diary` (borde izquierdo,
// sin caja ni escalón de temperatura), para que "frene" la vista por ser
// texto, no por parecer otro control más entre filas de varios autores.
// Dos variantes por *tono*, no por caja — la caja es la misma para ambas:
// - "impression" (nota de escucha, `kind: "listen"`): literalmente el mismo
//   campo que `ImpressionQuote` de diario, solo visto desde el feed — cursiva
//   y entre comillas, la misma voz personal.
// - "comment" (comentario, `kind: "comment"`): en redonda y sin comillas. Un
//   comentario en el feed suele ser crítica o humor, no necesariamente una
//   impresión sentida; forzarlo a leerse como una cita personal no encajaba
//   con ese tono (ver feedback del 2026-09-05 sobre add-feed-filters).
//
// `clamp`: solo el feed lo pasa en `true` (`FeedActivityList`) — el diario
// propio (`DiaryActivityList`) nunca lo activa, así que ahí el texto sigue
// mostrándose completo como siempre. Un comentario llega a tener hasta 5000
// caracteres (`CommentRequestSchema`) y el feed mezcla entradas de varias
// personas en un solo scroll — sin tope, una reseña larga empuja todo lo
// demás fuera de pantalla; 6 líneas (`line-clamp-6` abajo — literal a
// propósito, Tailwind no genera la utilidad si el nombre de clase se arma por
// interpolación) alcanza para juzgar si vale la pena seguir leyendo sin que
// la fila deje de ser una fila.
//
// La detección de desborde mide la altura NATURAL del párrafo (sin recortar
// todavía) contra `lineHeight × 6`, no por cantidad de caracteres — un texto
// corto con varios saltos de línea explícitos puede ocupar tantas líneas como
// uno largo sin ninguno. Importante: NO compara `scrollHeight` contra
// `clientHeight` de un elemento que ya tiene `-webkit-line-clamp` aplicado —
// ese layout (`display: -webkit-box`) hace que ambos valores coincidan en
// varios navegadores aunque el contenido esté recortado, dando falsos
// negativos/positivos. Por eso el recorte solo se activa DESPUÉS de confirmar
// que hace falta (`collapsed` depende de `overflowing`, no al revés).
export function ProsePanel({
  body,
  language,
  variant,
  clamp = false,
  accent = "neutral",
  size = "sm",
}: {
  body: string;
  // Idioma de una reseña o un comentario (add-content-language). Sin pasarlo (notas del diario, que no lo guardan), el texto no se marca.
  language?: string | null;
  variant: "impression" | "comment";
  clamp?: boolean;
  // "base": tamaño de lectura (16 px) de `/activity` (redesign-activity-phase2); el resto conserva 14 px.
  size?: "sm" | "base";
  // "review": borde izquierdo en el segundo acento del sistema (petróleo) en
  // vez del hairline neutro — único caso en reposo fuera del rating (openspec:
  // add-feed-kind-differentiation, ver DESIGN.md Regla de Rareza).
  accent?: "neutral" | "review";
}) {
  const t = useTranslations("feed");
  const impression = variant === "impression";
  const [expanded, setExpanded] = useState(false);
  const [overflowing, setOverflowing] = useState(false);
  const ref = useRef<HTMLParagraphElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const wasExpandedRef = useRef(false);

  useEffect(() => {
    if (!clamp) return;
    const el = ref.current;
    if (!el) return;
    const lineHeight = parseFloat(getComputedStyle(el).lineHeight);
    if (!Number.isFinite(lineHeight)) return;
    setOverflowing(el.scrollHeight > lineHeight * 6 + 1);
  }, [clamp, body]);

  // Al colapsar, el contenido se encoge pero el scroll del viewport queda
  // donde estaba — sin esto, "Ver menos" puede dejar al usuario mirando
  // contenido que quedó mucho más abajo (a veces el footer, ver feedback del
  // 2026-09-05). Se corrige ANTES de pintar (`useLayoutEffect`, no
  // `useEffect`) para que la corrección no se vea como un segundo salto. Sin
  // animación (`block: "nearest"`, sin `behavior: "smooth"`): es una
  // corrección de posición, no un gesto de scroll — sigue la regla de "sin
  // movimiento decorativo".
  useLayoutEffect(() => {
    if (wasExpandedRef.current && !expanded) {
      containerRef.current?.scrollIntoView({ block: "nearest" });
    }
    wasExpandedRef.current = expanded;
  }, [expanded]);

  const collapsed = clamp && overflowing && !expanded;

  return (
    <div ref={containerRef} className="mt-2 max-w-[60ch]">
      <p
        ref={ref}
        className={`whitespace-pre-wrap border-l-2 ${accent === "review" ? "border-petrol" : "border-ink-border"} pl-3 font-body ${size === "base" ? "text-base" : "text-sm"} text-paper${
          impression ? " italic" : ""
        }${collapsed ? " line-clamp-6" : ""}`}
        {...(language === undefined ? {} : userTextProps(language))}
      >
        {impression ? <>“{body}”</> : body}
      </p>
      {clamp && overflowing && (
        <button
          type="button"
          onClick={() => setExpanded((current) => !current)}
          className="mt-1 ml-3 font-data text-xs text-paper-muted underline decoration-dotted underline-offset-2 transition-colors hover:text-paper"
        >
          {expanded ? t("showLess") : t("showMore")}
        </button>
      )}
    </div>
  );
}

// `className` suma visibilidad por breakpoint (ver `InlineDate`/`ColumnDate` en `FeedActivityList`). Sin formato
// abreviado a propósito: en español `short` y `narrow` dan "hace 2 m" (mes) y "hace 2 a" (año), ambiguos.
// `sizeClass` aparte de `className` para no combinar dos tamaños de fuente: `/activity` usa 13 px (redesign-activity-phase2).
export function RelativeDate({
  iso,
  className = "",
  sizeClass = "text-xs",
}: {
  iso: string;
  className?: string;
  sizeClass?: string;
}) {
  const format = useFormatter();
  const locale = useLocale();
  // `now` explícito: sin él, next-intl cae a `new Date()` en cada render y emite
  // `ENVIRONMENT_FALLBACK`, además de arriesgar desajuste de hidratación.
  const now = useNow();
  const date = new Date(iso);
  return (
    <time
      dateTime={iso}
      title={date.toLocaleString(locale)}
      className={`shrink-0 font-data ${sizeClass} text-paper-muted ${className}`}
    >
      {/* `now` es el de la carga de la página: algo publicado después (un comentario nuevo) diría "dentro de 26
          segundos". Nunca se muestra una fecha futura: lo recién creado cuenta desde su propio instante. */}
      {format.relativeTime(date, date > now ? date : now)}
    </time>
  );
}

// Partes de la fecha calendario de un instante en una zona horaria concreta
// (openspec: redesign-diary-page, D1): el diario agrupa y muestra el día en la
// zona del usuario (`useTimeZone()`), la misma con la que la API filtra por
// año y mes — no en la del proceso que renderiza, que en el servidor es otra.
const calendarFormatters = new Map<string, Intl.DateTimeFormat>();

function calendarParts(date: Date, timeZone?: string): { year: number; month: number; day: number } {
  const key = timeZone ?? "";
  let formatter = calendarFormatters.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-US", { timeZone, year: "numeric", month: "numeric", day: "numeric" });
    calendarFormatters.set(key, formatter);
  }
  const parts = Object.fromEntries(formatter.formatToParts(date).map((part) => [part.type, part.value]));
  return { year: Number(parts.year), month: Number(parts.month), day: Number(parts.day) };
}

// Clave de mes calendario (`${año}-${mes}`), usada por `groupByMonth` para los
// encabezados de mes de la vista de Cronología del diario propio (única vista
// del diario — openspec: redesign-diary-row).
export function monthKey(date: Date, timeZone?: string): string {
  const { year, month } = calendarParts(date, timeZone);
  return `${year}-${month}`;
}

// Clave de día calendario (`${año}-${mes}-${día}`), usada por `DiaryDateBlock`
// para no repetir el número de día en escuchas consecutivas del mismo día
// (openspec: redesign-diary-row) — el encabezado de mes ya agrupa por mes, así
// que el día es lo único que puede repetirse fila a fila.
export function dayKey(date: Date, timeZone?: string): string {
  const { year, month, day } = calendarParts(date, timeZone);
  return `${year}-${month}-${day}`;
}

// Bloque de fecha del diario propio (openspec: redesign-diary-row): reemplaza
// `RelativeDate` únicamente en la fila del diario — el feed y el resto de
// consumidores de `RelativeDate` no cambian. Vive dentro de la vista de
// Cronología, que ya agrupa por mes con un encabezado propio, así que el
// bloque nunca repite mes — solo el día, y ni siquiera eso cuando coincide con
// la fila anterior (`showDay=false`): la celda sigue reservando su ancho para
// no correr el resto de la fila, pero queda visualmente en blanco. La fecha
// completa y la relativa están siempre disponibles como valor accesible
// (texto `sr-only`: `<time>` no admite `aria-label`) y como texto al pasar el mouse (`title`), en cada fila,
// aunque el día no se muestre. `weekday` suma debajo el día de la semana
// abreviado (openspec: redesign-diary-page, D3). Todo en la zona horaria del
// usuario (`useTimeZone()`).
export function DiaryDateBlock({ iso, showDay, weekday = false }: { iso: string; showDay: boolean; weekday?: boolean }) {
  const format = useFormatter();
  const locale = useLocale();
  const now = useNow();
  const timeZone = useTimeZone();
  const date = new Date(iso);
  const relativeLabel = format.relativeTime(date, now);
  const absoluteLabel = date.toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric", timeZone });
  const weekdayLabel = date.toLocaleDateString(locale, { weekday: "short", timeZone }).replace(/\.$/, "");

  return (
    <time
      dateTime={iso}
      title={relativeLabel}
      className="relative flex shrink-0 flex-col items-center font-display text-base leading-tight text-paper"
    >
      <span className="sr-only">{`${absoluteLabel} · ${relativeLabel}`}</span>
      {showDay ? (
        <>
          <span aria-hidden="true">{calendarParts(date, timeZone).day}</span>
          {weekday ? (
            <span aria-hidden="true" className="font-data text-[11px] text-paper-muted">
              {weekdayLabel}
            </span>
          ) : null}
        </>
      ) : null}
    </time>
  );
}
