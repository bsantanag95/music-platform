import { localeHref } from "@/lib/catalog-links";
import type { ShareFormat, ShareLocale } from "@/lib/share/kinds";
import { isValidUuid } from "@/lib/validation";
import { getLeaguePage } from "@/services/leagues/leagues";
import { shareTranslator } from "../i18n";
import type { ShareTarget } from "../types";
import { clipDescription, downloadName } from "./shared";

// Objetivo de una liga (openspec: add-tournaments-phase5, spec league-page): la tabla de Primera de la temporada en curso (o la
// última), solo con texto. Una liga oculta no tiene objetivo: la ruta de la imagen sirve la genérica.

const FORMATS: ShareFormat[] = ["post", "story", "link"];

export async function loadLeagueTarget(id: string, locale: ShareLocale): Promise<ShareTarget | null> {
  if (!isValidUuid(id)) return null;
  const page = await getLeaguePage(id, null);
  if (!page) return null;
  const first = page.divisions[0];
  if (!first) return null;

  const t = shareTranslator(locale);
  const season = t("share.image.league.season", { number: page.season.number });
  const status = page.currentMatchday
    ? t("share.image.league.matchday", { number: page.currentMatchday.number })
    : t("share.image.league.finished");
  const leader = first.table[0]?.entry.name ?? null;
  const rows = first.table.map((row) => ({ rank: row.rank, name: row.entry.name, points: row.points, relegated: row.zone === "relegation" }));
  return {
    kind: "league",
    ref: id,
    locale,
    canonicalPath: localeHref(locale, `/leagues/${id}`),
    title: page.title,
    description: clipDescription(leader ? `${season} · ${status} · ${t("share.image.league.leader", { name: leader })}` : `${season} · ${status}`),
    imageAlt: page.title,
    downloadName: downloadName("liga", page.title),
    formats: FORMATS,
    card: {
      kicker: t("share.image.kicker.league"),
      title: page.title,
      subtitle: season,
      meta: [season],
      media: { type: "typographic" },
      community: null,
      credits: [],
      league: {
        byline: season,
        status,
        division: page.divisions.length > 1 ? t("share.image.league.firstDivision") : t("share.image.league.table"),
        pointsLabel: t("share.image.league.points"),
        rows,
      },
    },
  };
}
