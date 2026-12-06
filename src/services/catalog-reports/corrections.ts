import { and, asc, count, desc, eq, isNotNull, isNull, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { withEntityLock, type Tx } from "@/db/entity-sync";
import {
  appUser,
  artist,
  catalogCorrection,
  catalogCurationAction,
  catalogReport,
  recording,
  release,
  releaseGroup,
  track,
  type CatalogCorrectionRow,
} from "@/db/schema";
import { ApiError } from "@/lib/api/errors";
import type {
  Correction,
  CorrectionListItem,
  CorrectionsResponse,
  CorrectionTargetResponse,
} from "@/lib/api/schemas/catalog-corrections";
import {
  CATALOG_CORRECTION_REPORT_KINDS,
  correctionColumnNames,
  correctionColumnsFromInput,
  correctionFieldsForReport,
  correctionFieldsOf,
  correctionInputFromColumns,
  correctionState,
  isCorrectionField,
  sameCorrectionColumns,
  type CatalogCorrectionField,
  type CatalogCorrectionTarget,
  type CorrectionColumns,
} from "@/lib/catalog-corrections";
import { CATALOG_REPORT_OPEN_STATUSES } from "@/lib/catalog-reports";
import { requirePermissionForUser } from "@/services/auth/authorization";
import { VARIOUS_ARTISTS_MBID } from "@/services/catalog/artist-upsert";
import { resolvePrimaryArtists, type PrimaryArtistsMaps } from "@/services/catalog/primary-artists";
import { emitNotifications } from "@/services/notifications/emit";

// Correcciones locales de un dato del catálogo (openspec: add-protected-catalog-corrections, capability
// `catalog-corrections`, ADR 0071). El valor corregido va en la columna de siempre y la base lo protege (migración 0107):
// para cambiarlo hay que retirar antes la corrección vigente, dentro de la misma transacción. Todo exige `catalog.curate`,
// comprobado aquí además de en la ruta, y queda en `catalog_curation_action`.

export const CORRECTIONS_PAGE_SIZE = 20;

export type CorrectionRef = { type: CatalogCorrectionTarget; id: string };

/** Lo que pide quien cura; la forma la valida la ruta y el valor, este servicio. */
export interface CorrectionRequest {
  value: unknown;
  sourceUrl: string;
  note?: string | null;
  reportId?: string;
}

type Executor = Pick<Tx, "select">;

const TARGETS = {
  artist: { table: artist, key: "artistId", column: catalogCorrection.artistId, missing: "ARTIST_NOT_FOUND" },
  release_group: {
    table: releaseGroup,
    key: "releaseGroupId",
    column: catalogCorrection.releaseGroupId,
    missing: "ALBUM_NOT_FOUND",
  },
  recording: { table: recording, key: "recordingId", column: catalogCorrection.recordingId, missing: "RECORDING_NOT_FOUND" },
} as const;

/** Nombre de la columna en las filas de drizzle (`begin_area_name` → `beginAreaName`). */
const property = (column: string) => column.replace(/_([a-z])/g, (_, letter: string) => letter.toUpperCase());

type EntityRow = Record<string, unknown> & { id: string; mbid: string | null; correctedFields: string[] };

function nameOf(type: CatalogCorrectionTarget, row: EntityRow): string {
  return String(type === "artist" ? row.name : row.title);
}

/**
 * Solo se corrige lo que viene de MusicBrainz: sin identificador no hay fuente contra la que revisar, un disco cargado a
 * mano se edita directamente y "Various Artists" no es un artista.
 */
export function isCorrectableEntity(
  type: CatalogCorrectionTarget,
  row: { mbid: string | null; type?: string; origin?: string },
): boolean {
  if (!row.mbid) return false;
  if (type === "artist") return row.mbid !== VARIOUS_ARTISTS_MBID && row.type !== "various";
  if (type === "release_group") return row.origin === "musicbrainz";
  return true;
}

async function loadEntity(executor: Executor, ref: CorrectionRef, { lock = false } = {}): Promise<EntityRow> {
  const { table, missing } = TARGETS[ref.type];
  const query = executor.select().from(table).where(eq(table.id, ref.id));
  const [row] = (await (lock ? query.for("update") : query)) as unknown as EntityRow[];
  if (!row) throw new ApiError(missing, 404, "La ficha no existe");
  if (!isCorrectableEntity(ref.type, row as { mbid: string | null; type?: string; origin?: string })) {
    throw new ApiError("CATALOG_CORRECTION_UNAVAILABLE", 409, "Los datos de esta ficha no se corrigen aquí");
  }
  return row;
}

function columnsOf(row: EntityRow, type: CatalogCorrectionTarget, field: CatalogCorrectionField): CorrectionColumns {
  return Object.fromEntries(
    correctionColumnNames(type, field).map((column) => [column, (row[property(column)] ?? null) as CorrectionColumns[string]]),
  );
}

async function writeColumns(tx: Tx, ref: CorrectionRef, columns: CorrectionColumns): Promise<void> {
  const { table } = TARGETS[ref.type];
  const values = Object.fromEntries(Object.entries(columns).map(([column, value]) => [property(column), value]));
  await tx.update(table).set(values as Record<string, never>).where(eq(table.id, ref.id));
}

async function activeCorrection(
  tx: Tx,
  ref: CorrectionRef,
  field: CatalogCorrectionField,
): Promise<CatalogCorrectionRow | undefined> {
  const [row] = await tx
    .select()
    .from(catalogCorrection)
    .where(and(eq(TARGETS[ref.type].column, ref.id), eq(catalogCorrection.field, field), isNull(catalogCorrection.removedAt)))
    .for("update");
  return row;
}

function refOf(row: { artistId: string | null; releaseGroupId: string | null; recordingId: string | null }): CorrectionRef {
  if (row.artistId) return { type: "artist", id: row.artistId };
  if (row.releaseGroupId) return { type: "release_group", id: row.releaseGroupId };
  return { type: "recording", id: row.recordingId! };
}

const lockKey = (ref: CorrectionRef) => `catalog-correction:${ref.type}:${ref.id}`;

const curationTarget = (ref: CorrectionRef) => ({ [TARGETS[ref.type].key]: ref.id });

/** El reporte que se resuelve con la corrección: abierto, sobre esta ficha y sobre un dato que el campo cubre. */
async function lockReport(tx: Tx, reportId: string, ref: CorrectionRef, field: CatalogCorrectionField) {
  const [report] = await tx.select().from(catalogReport).where(eq(catalogReport.id, reportId)).for("update");
  if (!report) throw new ApiError("CATALOG_REPORT_NOT_FOUND", 404, "El reporte no existe");
  if (!(CATALOG_REPORT_OPEN_STATUSES as readonly string[]).includes(report.status)) {
    throw new ApiError("CATALOG_REPORT_CLOSED", 409, "El reporte ya está cerrado");
  }
  if (!reportCovers(report, ref, field)) {
    throw new ApiError("VALIDATION_ERROR", 400, "El reporte no es sobre este dato");
  }
  return report;
}

function reportCovers(
  report: { kind: string; field: string | null; artistId: string | null; releaseGroupId: string | null; recordingId: string | null },
  ref: CorrectionRef,
  field: CatalogCorrectionField,
): boolean {
  return (
    (CATALOG_CORRECTION_REPORT_KINDS as readonly string[]).includes(report.kind) &&
    report[TARGETS[ref.type].key] === ref.id &&
    correctionFieldsForReport(ref.type, report.field).includes(field)
  );
}

/**
 * Corrige un dato y lo deja protegido. Si ya estaba corregido, la corrección anterior queda retirada en el historial y la
 * nueva hereda su referencia a la fuente. Con `reportId`, cierra ese reporte y avisa a quien lo envió.
 */
export async function applyCorrection(
  actorId: string,
  ref: CorrectionRef,
  field: string,
  input: CorrectionRequest,
  now: Date = new Date(),
): Promise<{ id: string }> {
  await requirePermissionForUser(actorId, "catalog.curate");
  if (!isCorrectionField(ref.type, field)) throw new ApiError("VALIDATION_ERROR", 400, "Ese dato no se corrige");
  const columns = correctionColumnsFromInput(ref.type, field, input.value);
  if (!columns) throw new ApiError("VALIDATION_ERROR", 400, "El valor no es válido para ese dato");

  return withEntityLock(lockKey(ref), async (tx) => {
    // Ficha antes que corrección: el mismo orden que sigue una sincronización a través del trigger.
    const row = await loadEntity(tx, ref, { lock: true });
    const current = columnsOf(row, ref.type, field);
    if (sameCorrectionColumns(current, columns)) throw new ApiError("VALIDATION_ERROR", 400, "El dato ya tiene ese valor");
    const report = input.reportId ? await lockReport(tx, input.reportId, ref, field) : null;

    const previous = await activeCorrection(tx, ref, field);
    if (previous) await retire(tx, previous.id, actorId, now);
    await writeColumns(tx, ref, columns);
    const [created] = await tx
      .insert(catalogCorrection)
      .values({
        ...curationTarget(ref),
        field,
        value: columns,
        replacedValue: previous?.replacedValue ?? current,
        sourceValue: previous?.sourceValue ?? null,
        sourceSeenAt: previous?.sourceSeenAt ?? null,
        sourceUrl: input.sourceUrl,
        note: input.note ?? null,
        reportId: report?.id ?? null,
        createdBy: actorId,
        createdAt: now,
      })
      .returning({ id: catalogCorrection.id });

    await tx.insert(catalogCurationAction).values({
      actorId,
      action: "apply_correction",
      reportId: report?.id ?? null,
      ...curationTarget(ref),
      summary: { correctionId: created!.id, field, before: current, after: columns, sourceUrl: input.sourceUrl },
    });

    if (report) {
      await tx
        .update(catalogReport)
        .set({ status: "resolved", resolutionCode: "corrected_here", resolvedBy: actorId, resolvedAt: now })
        .where(eq(catalogReport.id, report.id));
      if (report.reporterId !== actorId) {
        await emitNotifications(tx, [{ kind: "catalog_report", recipientId: report.reporterId, catalogReportId: report.id }]);
      }
    }
    return { id: created!.id };
  });
}

async function retire(tx: Tx, correctionId: string, actorId: string, now: Date): Promise<void> {
  await tx
    .update(catalogCorrection)
    .set({ removedAt: now, removedBy: actorId })
    .where(eq(catalogCorrection.id, correctionId));
}

const notFound = () => new ApiError("CATALOG_CORRECTION_NOT_FOUND", 404, "La corrección no existe o ya se quitó");

/** Corre `fn` con la ficha y la corrección vigente bloqueadas. */
async function withCorrection<T>(
  correctionId: string,
  fn: (tx: Tx, correction: CatalogCorrectionRow, ref: CorrectionRef) => Promise<T>,
): Promise<T> {
  const [found] = await db.select().from(catalogCorrection).where(eq(catalogCorrection.id, correctionId)).limit(1);
  if (!found || found.removedAt) throw notFound();
  const ref = refOf(found);
  return withEntityLock(lockKey(ref), async (tx) => {
    const { table } = TARGETS[ref.type];
    await tx.select({ id: table.id }).from(table).where(eq(table.id, ref.id)).for("update");
    const [correction] = await tx.select().from(catalogCorrection).where(eq(catalogCorrection.id, correctionId)).for("update");
    if (!correction || correction.removedAt) throw notFound();
    return fn(tx, correction, ref);
  });
}

/** Quita la corrección y devuelve el dato a lo último que se sabe de la fuente; desde ahí vuelve a actualizarse. */
export async function removeCorrection(actorId: string, correctionId: string, now: Date = new Date()): Promise<void> {
  await requirePermissionForUser(actorId, "catalog.curate");
  await withCorrection(correctionId, async (tx, correction, ref) => {
    const restored = correction.sourceValue ?? correction.replacedValue;
    await retire(tx, correction.id, actorId, now);
    await writeColumns(tx, ref, restored);
    await tx.insert(catalogCurationAction).values({
      actorId,
      action: "remove_correction",
      ...curationTarget(ref),
      summary: { correctionId: correction.id, field: correction.field, before: correction.value, after: restored },
    });
  });
}

/** Mantiene la corrección y da por visto lo que dice la fuente: deja de pedir atención hasta que vuelva a cambiar. */
export async function keepCorrection(actorId: string, correctionId: string): Promise<void> {
  await requirePermissionForUser(actorId, "catalog.curate");
  await withCorrection(correctionId, async (tx, correction, ref) => {
    if (correctionState(correction) === "active") {
      throw new ApiError("VALIDATION_ERROR", 400, "La fuente no dice nada nuevo sobre este dato");
    }
    await tx
      .update(catalogCorrection)
      .set({ replacedValue: correction.sourceValue! })
      .where(eq(catalogCorrection.id, correction.id));
    await tx.insert(catalogCurationAction).values({
      actorId,
      action: "keep_correction",
      ...curationTarget(ref),
      summary: { correctionId: correction.id, field: correction.field, seen: correction.sourceValue },
    });
  });
}

function toCorrection(type: CatalogCorrectionTarget, row: CatalogCorrectionRow, createdBy: string | null): Correction {
  const shown = (columns: CorrectionColumns) => correctionInputFromColumns(type, row.field, columns);
  return {
    id: row.id,
    field: row.field,
    value: shown(row.value),
    replacedValue: shown(row.replacedValue),
    source: row.sourceValue ? { value: shown(row.sourceValue), seenAt: row.sourceSeenAt!.toISOString() } : null,
    state: correctionState(row),
    sourceUrl: row.sourceUrl,
    note: row.note,
    createdAt: row.createdAt.toISOString(),
    createdBy,
  };
}

/** La fuente dijo algo distinto de lo que se dio por visto. */
const needsAttention: SQL = and(
  isNotNull(catalogCorrection.sourceValue),
  sql`${catalogCorrection.sourceValue} IS DISTINCT FROM ${catalogCorrection.replacedValue}`,
)!;

function mainArtistOf(ref: CorrectionRef, maps: PrimaryArtistsMaps): { id: string; name: string } | null {
  const main =
    ref.type === "release_group" ? maps.releaseGroups.get(ref.id) : ref.type === "recording" ? maps.recordings.get(ref.id) : undefined;
  return main ? { id: main.id, name: main.name } : null;
}

/** Correcciones vigentes, primero las que piden decisión y después las más recientes. */
export async function listCorrections(
  actorId: string,
  options: { attention: boolean; page: number },
): Promise<CorrectionsResponse> {
  await requirePermissionForUser(actorId, "catalog.curate");
  const active = isNull(catalogCorrection.removedAt);
  const where = options.attention ? and(active, needsAttention) : active;

  const [found, [total], [pending]] = await Promise.all([
    db
      .select({
        correction: catalogCorrection,
        createdBy: appUser.username,
        artistName: artist.name,
        releaseGroupTitle: releaseGroup.title,
        recordingTitle: recording.title,
      })
      .from(catalogCorrection)
      .leftJoin(appUser, eq(appUser.id, catalogCorrection.createdBy))
      .leftJoin(artist, eq(artist.id, catalogCorrection.artistId))
      .leftJoin(releaseGroup, eq(releaseGroup.id, catalogCorrection.releaseGroupId))
      .leftJoin(recording, eq(recording.id, catalogCorrection.recordingId))
      .where(where)
      .orderBy(desc(sql`coalesce(${needsAttention}, false)`), desc(catalogCorrection.createdAt), asc(catalogCorrection.id))
      .limit(CORRECTIONS_PAGE_SIZE)
      .offset((options.page - 1) * CORRECTIONS_PAGE_SIZE),
    db.select({ n: count() }).from(catalogCorrection).where(where),
    db.select({ n: count() }).from(catalogCorrection).where(and(active, needsAttention)),
  ]);

  const maps = await resolvePrimaryArtists({
    releaseGroupIds: found.flatMap((row) => row.correction.releaseGroupId ?? []),
    recordingIds: found.flatMap((row) => row.correction.recordingId ?? []),
  });

  const corrections: CorrectionListItem[] = found.map((row) => {
    const ref = refOf(row.correction);
    const name = row.artistName ?? row.releaseGroupTitle ?? row.recordingTitle ?? "";
    return {
      ...toCorrection(ref.type, row.correction, row.createdBy),
      target: { ...ref, name },
      targetArtist: mainArtistOf(ref, maps),
    };
  });

  return {
    corrections,
    attention: options.attention,
    page: options.page,
    pageSize: CORRECTIONS_PAGE_SIZE,
    total: Number(total?.n ?? 0),
    attentionTotal: Number(pending?.n ?? 0),
  };
}

/** Los datos corregibles de una ficha, con su valor actual y la corrección vigente de cada uno. */
export async function getCorrectionTarget(actorId: string, ref: CorrectionRef): Promise<CorrectionTargetResponse> {
  await requirePermissionForUser(actorId, "catalog.curate");
  const row = await loadEntity(db, ref);
  const [active, maps, releaseGroups] = await Promise.all([
    db
      .select({ correction: catalogCorrection, createdBy: appUser.username })
      .from(catalogCorrection)
      .leftJoin(appUser, eq(appUser.id, catalogCorrection.createdBy))
      .where(and(eq(TARGETS[ref.type].column, ref.id), isNull(catalogCorrection.removedAt))),
    resolvePrimaryArtists({
      releaseGroupIds: ref.type === "release_group" ? [ref.id] : [],
      recordingIds: ref.type === "recording" ? [ref.id] : [],
    }),
    ref.type === "recording"
      ? db
          .selectDistinct({ id: releaseGroup.id, name: releaseGroup.title })
          .from(track)
          .innerJoin(release, eq(release.id, track.releaseId))
          .innerJoin(releaseGroup, eq(releaseGroup.id, release.releaseGroupId))
          .where(eq(track.recordingId, ref.id))
          .orderBy(asc(releaseGroup.title))
      : Promise.resolve([]),
  ]);

  const byField = new Map(active.map((item) => [item.correction.field, item]));
  return {
    target: { ...ref, name: nameOf(ref.type, row) },
    targetArtist: mainArtistOf(ref, maps),
    releaseGroups,
    fields: correctionFieldsOf(ref.type).map((field) => {
      const found = byField.get(field);
      return {
        field,
        value: correctionInputFromColumns(ref.type, field, columnsOf(row, ref.type, field)),
        correction: found ? toCorrection(ref.type, found.correction, found.createdBy) : null,
      };
    }),
  };
}

/** El reporte abierto que una corrección de esta ficha puede cerrar, con los datos que lo resuelven; si no lo hay, `null`. */
export async function reportForCorrection(actorId: string, reportId: string, ref: CorrectionRef) {
  await requirePermissionForUser(actorId, "catalog.curate");
  const [report] = await db.select().from(catalogReport).where(eq(catalogReport.id, reportId)).limit(1);
  if (!report || report.field === null) return null;
  if (!(CATALOG_REPORT_OPEN_STATUSES as readonly string[]).includes(report.status)) return null;
  const fields = correctionFieldsOf(ref.type).filter((field) => reportCovers(report, ref, field));
  if (fields.length === 0) return null;
  return { id: report.id, field: report.field, details: report.details, sourceUrl: report.sourceUrl, fields };
}

export interface PublicCorrection {
  field: CatalogCorrectionField;
  sourceUrl: string;
}

/**
 * Lo que la ficha pública dice de sus correcciones: qué dato y con qué respaldo, nunca quién ni el valor anterior. La fila
 * ya trae `correctedFields`: sin correcciones no se consulta nada.
 */
export async function publicCorrections(
  type: CatalogCorrectionTarget,
  row: { id: string; correctedFields: string[] },
): Promise<PublicCorrection[]> {
  if (row.correctedFields.length === 0) return [];
  const rows = await db
    .select({ field: catalogCorrection.field, sourceUrl: catalogCorrection.sourceUrl })
    .from(catalogCorrection)
    .where(and(eq(TARGETS[type].column, row.id), isNull(catalogCorrection.removedAt)));
  const order = correctionFieldsOf(type);
  return rows.sort((a, b) => order.indexOf(a.field) - order.indexOf(b.field));
}
