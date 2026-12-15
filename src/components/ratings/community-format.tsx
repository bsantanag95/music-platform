"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { formatStars } from "@/components/album/album-format";
import { CommunityScoreBadge } from "@/components/ratings/CommunityScoreBadge";
import { SEGMENT_GROUP, SEGMENT_OPTION } from "@/components/ui/segmented";

// Formato de la nota de la comunidad en los listados (openspec: add-community-score-toggle, capability
// `community-rating-format`): estrellas o 1–100. Lo comparten el listado de canciones del álbum y la tabla de la
// discografía del artista; se recuerda en el navegador con el patrón de hidratación de la discografía (el primer
// render usa estrellas, igual en servidor y cliente).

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

export function useCommunityFormat(): [CommunityFormat, (next: CommunityFormat) => void] {
  return useStoredPreference<CommunityFormat>(FORMAT_KEY, "stars", parseCommunityFormat);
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
