"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useLocale, useTranslations } from "next-intl";
import { formatStars } from "@/components/album/album-format";
import { CommunityScoreBadge } from "@/components/ratings/CommunityScoreBadge";
import { SEGMENT_GROUP, SEGMENT_OPTION } from "@/components/ui/segmented";
import { levelForScore } from "@/lib/ratings/score-levels";

// Formato de la nota de la comunidad en los listados (openspec: add-community-score-toggle y add-community-score-cards,
// capability `community-rating-format`): estrellas o 1–100. Lo comparten los listados del álbum y del artista, las tarjetas
// de álbum y la búsqueda; se recuerda en el navegador. El formato vive en un almacén externo para que un selector
// actualice a la vez todas las cifras de la página; el servidor y la hidratación leen «estrellas» y el valor guardado
// se aplica después.

export const COMMUNITY_FORMATS = ["stars", "score"] as const;
export type CommunityFormat = (typeof COMMUNITY_FORMATS)[number];

const FORMAT_KEY = "community-rating-format";

/** Formato guardado si es uno conocido; cualquier otro valor equivale a no haber elegido. */
export function parseCommunityFormat(value: string | null): CommunityFormat | null {
  return COMMUNITY_FORMATS.find((format) => format === value) ?? null;
}

/** Preferencia guardada en `localStorage`; sin almacenamiento, dura hasta recargar. */
export function useStoredPreference<T extends string>(
  key: string,
  initial: T,
  parse: (value: string | null) => T | null,
): [T, (next: T) => void] {
  const [value, setValue] = useState<T>(initial);
  useEffect(() => {
    try {
      setValue(parse(window.localStorage.getItem(key)) ?? initial);
    } catch {
      // Sin almacenamiento: se usa el valor por defecto.
    }
    // `parse` e `initial` son constantes del llamador.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return [
    value,
    (next) => {
      setValue(next);
      try {
        window.localStorage.setItem(key, next);
      } catch {
        // La elección dura hasta recargar.
      }
    },
  ];
}

// --- Almacén compartido del formato ---

let currentFormat: CommunityFormat = "stars";
const listeners = new Set<() => void>();

function loadStoredFormat(): CommunityFormat {
  try {
    return parseCommunityFormat(window.localStorage.getItem(FORMAT_KEY)) ?? "stars";
  } catch {
    return "stars";
  }
}

function emit() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  // Con el primer oyente se relee lo guardado: así el valor no queda viejo entre páginas ni entre pruebas.
  if (listeners.size === 0) {
    currentFormat = loadStoredFormat();
    queueMicrotask(emit);
  }
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === FORMAT_KEY) {
      currentFormat = loadStoredFormat();
      emit();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function setFormat(next: CommunityFormat) {
  currentFormat = next;
  try {
    window.localStorage.setItem(FORMAT_KEY, next);
  } catch {
    // La elección dura hasta recargar.
  }
  emit();
}

export function useCommunityFormat(): [CommunityFormat, (next: CommunityFormat) => void] {
  const format = useSyncExternalStore(subscribe, () => currentFormat, () => "stars" as CommunityFormat);
  return [format, setFormat];
}

/** Selector estrellas / 1–100. */
export function CommunityFormatToggle({
  format,
  onChange,
}: {
  format: CommunityFormat;
  onChange: (next: CommunityFormat) => void;
}) {
  const t = useTranslations("catalog.album.community.format");
  return (
    <div role="group" aria-label={t("label")} className={SEGMENT_GROUP}>
      {COMMUNITY_FORMATS.map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={format === option}
          onClick={() => onChange(option)}
          className={SEGMENT_OPTION}
        >
          {t(option)}
        </button>
      ))}
    </div>
  );
}

/** El selector enlazado al formato compartido: para encabezados de riel y de resultados. */
export function CommunityFormatSwitch() {
  const [format, setFormat] = useCommunityFormat();
  return <CommunityFormatToggle format={format} onChange={setFormat} />;
}

/** La nota de la comunidad en el formato elegido: `★ 4,3` o la insignia pequeña con la nota 1–100. */
export function CommunityRatingValue({
  averageStars,
  score,
  count,
  format,
}: {
  averageStars: number;
  score: number;
  count: number;
  format: CommunityFormat;
}) {
  const locale = useLocale();
  if (format === "score") return <CommunityScoreBadge score={score} count={count} size="sm" />;
  return <span className="tabular-nums">★ {formatStars(averageStars, locale)}</span>;
}

/** Punto del color del nivel de la nota (decorativo). */
function LevelDot({ score }: { score: number }) {
  return (
    <span
      aria-hidden="true"
      className="inline-block size-2 rounded-full"
      style={{ backgroundColor: levelForScore(score).background }}
    />
  );
}

/**
 * Cifra de una tarjeta de álbum, sobre la carátula: `★ 4,3` o, en 1–100, la nota con un punto del color de su nivel (sin
 * «/100»). Sin nota la tarjeta cae a estrellas.
 */
export function CommunityStat({ averageStars, score }: { averageStars: number; score: number | null }) {
  const t = useTranslations("catalog.album.community");
  const locale = useLocale();
  const [format] = useCommunityFormat();
  if (format === "score" && score !== null) {
    const label = t("scoreLabel", { score });
    return (
      <span title={label} className="inline-flex items-center gap-1">
        <LevelDot score={score} />
        <span aria-hidden="true">{score}</span>
        <span className="sr-only">{label}</span>
      </span>
    );
  }
  return <>★ {formatStars(averageStars, locale)}</>;
}

/**
 * La media de la comunidad en una línea de resultados de búsqueda: `★ 4,3 · 12` o, en 1–100, `88 · 12` con el punto del color
 * de su nivel. Sin media (bajo el umbral) no dibuja nada.
 */
export function AlbumCommunityText({
  average,
  score,
  count,
  className = "",
}: {
  average: number | null;
  score: number | null;
  count: number;
  className?: string;
}) {
  const t = useTranslations("catalog.search.results.albums");
  const locale = useLocale();
  const [format] = useCommunityFormat();
  if (average === null) return null;
  const asScore = format === "score" && score !== null;
  return (
    <span className={`inline-flex items-center gap-1 ${className}`} title={t("communityTitle", { count })}>
      {asScore ? <LevelDot score={score} /> : <span aria-hidden="true" className="text-amber">★ </span>}
      {t("community", { average: asScore ? String(score) : formatStars(average, locale), count })}
    </span>
  );
}
