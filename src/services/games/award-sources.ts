// Fuentes de participantes tomadas de los premios (openspec: add-tournament-entrant-sources, D2 y D3): qué se puede elegir y los ids de
// los nominados o ganadores de una categoría, en su orden. Solo cuentan los nominados resueltos contra el catálogo: un nominado que es
// solo texto no se puede enfrentar. Lecturas planas a la base; nada sale a MusicBrainz.

import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  award,
  awardCategory,
  awardCategoryEdition,
  awardCeremony,
  awardNomination,
  awardTierRank,
  awardTierRankSql,
  type AwardCategoryTier,
  type AwardKind,
  type AwardSubjectKind,
} from "@/db/schema";
import { ApiError } from "@/lib/api/errors";
import { AWARD_EDITIONS_MAX } from "@/lib/games/limits";
import type { BracketEntityType } from "@/services/laminas/brackets";

/** Menos que esto no arma un cuadro (el mínimo de un cuadro de eliminación directa). */
export const AWARD_SOURCE_MIN = 4;

const ENTITY: Record<AwardSubjectKind, BracketEntityType> = { release_group: "release-group", recording: "recording", artist: "artist" };

/** El sujeto del nominado según el tipo de su categoría; nulo si no se resolvió contra el catálogo. */
const subjectId = sql<string | null>`CASE ${awardCategory.subjectKind}
  WHEN 'release_group' THEN ${awardNomination.releaseGroupId}
  WHEN 'recording' THEN ${awardNomination.recordingId}
  ELSE ${awardNomination.artistId} END`;

export interface AwardSourceCeremony {
  id: string;
  year: number;
}

export interface AwardSource {
  slug: string;
  kind: AwardKind;
  /** De la más reciente a la más antigua. */
  ceremonies: AwardSourceCeremony[];
}

export interface AwardSourceCategory {
  /** Una edición con los nominados de una ceremonia; varias con los ganadores de todas. */
  editionIds: string[];
  key: string;
  name: { es: string; en: string };
  entityType: BracketEntityType;
  tier: AwardCategoryTier;
  /** Participantes resueltos que aporta. */
  entrants: number;
}

/** Los premios con sus ceremonias cargadas. */
export async function listAwardSources(): Promise<AwardSource[]> {
  const rows = await db
    .select({ slug: award.slug, kind: award.kind, id: awardCeremony.id, year: awardCeremony.year })
    .from(awardCeremony)
    .innerJoin(award, eq(award.id, awardCeremony.awardId))
    .orderBy(asc(award.slug), desc(awardCeremony.year));
  const bySlug = new Map<string, AwardSource>();
  for (const row of rows) {
    const source = bySlug.get(row.slug) ?? { slug: row.slug, kind: row.kind, ceremonies: [] };
    source.ceremonies.push({ id: row.id, year: row.year });
    bySlug.set(row.slug, source);
  }
  return [...bySlug.values()];
}

const categoryColumns = {
  editionId: awardCategoryEdition.id,
  categoryId: awardCategory.id,
  key: awardCategory.key,
  nameEs: awardCategory.nameEs,
  nameEn: awardCategory.nameEn,
  subjectKind: awardCategory.subjectKind,
  tier: awardCategory.tier,
  sortOrder: awardCategory.sortOrder,
  entrants: sql<number>`count(${subjectId})::int`,
};

/** Las categorías de una ceremonia con 4 o más nominados resueltos, en el orden de la página del premio. */
export async function listCeremonyCategories(ceremonyId: string): Promise<AwardSourceCategory[]> {
  const rows = await db
    .select(categoryColumns)
    .from(awardCategoryEdition)
    .innerJoin(awardCategory, eq(awardCategory.id, awardCategoryEdition.categoryId))
    .innerJoin(awardNomination, eq(awardNomination.categoryEditionId, awardCategoryEdition.id))
    .where(eq(awardCategoryEdition.ceremonyId, ceremonyId))
    .groupBy(awardCategoryEdition.id, awardCategory.id)
    .having(sql`count(${subjectId}) >= ${AWARD_SOURCE_MIN}`)
    .orderBy(awardTierRankSql(awardCategory.tier), asc(awardCategory.sortOrder));
  return rows.map((row) => ({
    editionIds: [row.editionId],
    key: row.key,
    name: { es: row.nameEs, en: row.nameEn },
    entityType: ENTITY[row.subjectKind],
    tier: row.tier,
    entrants: row.entrants,
  }));
}

/** Las categorías de un premio con 4 o más ganadores resueltos entre todas sus ceremonias. */
export async function listAwardWinnerCategories(awardSlug: string): Promise<AwardSourceCategory[]> {
  const rows = await db
    .select(categoryColumns)
    .from(awardCategoryEdition)
    .innerJoin(awardCeremony, eq(awardCeremony.id, awardCategoryEdition.ceremonyId))
    .innerJoin(award, eq(award.id, awardCeremony.awardId))
    .innerJoin(awardCategory, eq(awardCategory.id, awardCategoryEdition.categoryId))
    .innerJoin(awardNomination, eq(awardNomination.categoryEditionId, awardCategoryEdition.id))
    .where(and(eq(award.slug, awardSlug), eq(awardNomination.won, true)))
    .groupBy(awardCategoryEdition.id, awardCategory.id, awardCeremony.year)
    .orderBy(desc(awardCeremony.year));
  const byCategory = new Map<string, AwardSourceCategory & { sortOrder: number }>();
  for (const row of rows) {
    if (row.entrants === 0) continue;
    const current = byCategory.get(row.categoryId) ?? {
      editionIds: [],
      key: row.key,
      name: { es: row.nameEs, en: row.nameEn },
      entityType: ENTITY[row.subjectKind],
      tier: row.tier,
      entrants: 0,
      sortOrder: row.sortOrder,
    };
    current.editionIds.push(row.editionId);
    current.entrants += row.entrants;
    byCategory.set(row.categoryId, current);
  }
  return [...byCategory.values()]
    .filter((category) => category.entrants >= AWARD_SOURCE_MIN && category.editionIds.length <= AWARD_EDITIONS_MAX)
    .sort((a, b) => awardTierRank(a.tier) - awardTierRank(b.tier) || a.sortOrder - b.sortOrder)
    .map(({ sortOrder: _order, ...category }) => category);
}

/**
 * Ids de los participantes de una o varias ediciones de categoría: los nominados en el orden curado, o solo los ganadores. Con varias
 * ediciones, de la ceremonia más reciente a la más antigua. Sin repetidos. Todas deben ser de categorías del tipo pedido.
 */
export async function awardEntrantIds(entityType: BracketEntityType, editionIds: readonly string[], winnersOnly: boolean): Promise<string[]> {
  const unique = [...new Set(editionIds.map((id) => id.toLowerCase()))];
  if (unique.length === 0 || unique.length > AWARD_EDITIONS_MAX) throw new ApiError("VALIDATION_ERROR", 400, "El pedido no es válido");
  const rows = await db
    .select({ subject: subjectId, subjectKind: awardCategory.subjectKind })
    .from(awardNomination)
    .innerJoin(awardCategoryEdition, eq(awardCategoryEdition.id, awardNomination.categoryEditionId))
    .innerJoin(awardCeremony, eq(awardCeremony.id, awardCategoryEdition.ceremonyId))
    .innerJoin(awardCategory, eq(awardCategory.id, awardCategoryEdition.categoryId))
    .where(and(inArray(awardNomination.categoryEditionId, unique), winnersOnly ? eq(awardNomination.won, true) : undefined))
    .orderBy(desc(awardCeremony.year), asc(awardNomination.sortOrder));
  if (rows.some((row) => ENTITY[row.subjectKind] !== entityType)) throw new ApiError("VALIDATION_ERROR", 400, "La categoría no es de ese tipo");
  return [...new Set(rows.flatMap((row) => (row.subject ? [row.subject] : [])))];
}
