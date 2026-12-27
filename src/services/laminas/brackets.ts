// Cuadro personal de eliminación directa (openspec: add-tournaments-phase1, tramo B; spec bracket-laminas; ADR 0082): una Lámina de
// autor sobre user_list / user_list_item con kind = 'bracket' (migración 0113), como el Top N y la tier list. La posición del ítem es
// su siembra (1 = favorito) y `lamina_format` el tamaño (b4 … b64). Las elecciones van en `bracket_pick`, una por cruce; las reglas
// (siembra estándar, qué cruce está listo, qué se borra al cambiar una elección) son las funciones puras de `src/lib/brackets/seed.ts`,
// que el cliente usa para jugar y este servicio para validar con la lista bloqueada.
//
// Elegir nunca escribe valoraciones ni vota en duelos. Nace "Solo yo": sus fuentes pueden traer favoritos, listas o notas privadas.
//
// Torneo (add-tournaments-phase2, ADR 0083): todo cuadro pertenece a uno, con participantes fijos. Crear un cuadro crea su torneo;
// "Arma la tuya" (`joinTournament`) crea otro cuadro en el mismo, a lo sumo uno por cuenta. Cada elección guarda si fue automática
// ("Resolver por mis notas", "No conozco a ninguno"): las hechas a mano son los votos del resultado de la comunidad. Los triggers de
// 0114 marcan el resultado como viejo en la misma transacción; aquí solo se programa el recálculo.
//
// Formato (add-tournaments-phase4, ADR 0084): eliminación directa (`b4`…`b64`) o grupos de 4 + eliminación (`g8`…`g64`). Las elecciones
// de grupo van en `bracket_pick` con ronda 0; las reglas reciben el formato. El torneo lo copia y "Arma la tuya" lo hereda.
//
// Pases directos (add-bracket-byes): el tamaño sale de cuántos participantes hay (`fittingBracketSize`); en eliminación directa los lugares
// que sobran son pases directos, que se deducen y no se guardan. Antes de jugar, el dueño del torneo puede cambiar sus participantes
// (`setBracketParticipants`) si nadie más lo jugó.
//
// «El que gana sigue» (add-winner-stays-format, ADR 0098): el mismo cuadro con formato `w4`…`w64`. La posición es el orden de entrada, que se
// decide al crear (`entry_order`) y es igual para todo el torneo: no hay siembra que reordenar.
//
// «Canción por canción» (add-versus-albums, ADR 0099): `v3`…`v20`, dos discos (o dos artistas, add-versus-artists) que se enfrentan en varios cruces independientes. Los participantes
// van de a pares y son los del torneo: no hay siembra que reordenar. Saltar un cruce se guarda como elección automática, y con empate la persona
// dice con quién se queda (`tie_side`), que no es un voto.
//
// Músicos (add-musician-tournaments, ADR 0090): un cuadro de artistas cuyo torneo tiene instrumento. Solo personas; la nota de artista no
// siembra ni se devuelve, porque no dice cómo toca cada uno.

import { and, asc, count, eq, inArray, isNull, ne } from "drizzle-orm";
import { db } from "@/db";
import { appUser, artist, bracketPick, editorialAction, listenLink, rating, recording, release, releaseGroup, tournament, tournamentEntry, tournamentSide, track, userList, userListItem } from "@/db/schema";
import { isUniqueViolation } from "@/db/errors";
import { scheduleBackground } from "@/lib/background";
import { ApiError } from "@/lib/api/errors";
import {
  applyPick,
  BRACKET_MAX_SIZE,
  bracketFormat,
  bracketLayoutOf,
  bracketSizeOf,
  layoutSizes,
  fittingBracketSize,
  livePicks,
  ratingKey,
  type BracketFormat,
  type BracketLayout,
  type BracketPick,
  type BracketSize,
} from "@/lib/brackets/seed";
import { proposeSeeds } from "@/lib/brackets/proposed-seeds";
import { VERSUS_MAX, VERSUS_MIN, versusEntryType, versusSideType, versusState, type VersusMode, type VersusSide } from "@/lib/brackets/versus";
import { entrySequence, WINNER_STAYS_MAX, type EntryOrder } from "@/lib/brackets/winner-stays";
import { duelSideColor, nameInitials } from "@/lib/duels";
import type { Instrument } from "@/lib/musicians";
import { compareByYear } from "@/services/catalog/artist-discography-view";
import { scheduleArtistProfileRefresh } from "@/services/catalog/artist-profile-sync";
import { findOrIngestOwnDiscography, readArtistDiscography } from "@/services/catalog/ingest-discography";
import { musicianBands } from "@/services/catalog/musicians";
import { isMainDisc } from "@/services/laminas/discography";
import { resolveSides, type DuelSideView } from "@/services/duels/duels";
import { findVisibleLamina, notFound, type LaminaRow, type LaminaScore } from "@/services/laminas/laminas";
import { listenLinksOf, type ListenLinkView } from "@/services/listen-links/read";
import { isCuratorAccount } from "@/services/laminas/official-account";
import { listItems, normalizeTitle, type UserListItemEntry } from "@/services/lists/lists";
import { applyItemPlacements } from "@/services/lists/reorder";
import { recomputeTournament } from "@/services/tournaments/recompute";
import { requireVersusEntries, storedVersusSides, versusSidesOf, type VersusSides } from "@/services/tournaments/versus";
import { resolveNewContentAudience } from "@/services/social/default-audience";
import type { Audience } from "@/services/social/types";

export type BracketEntityType = "artist" | "release-group" | "recording";

/** Cara de un participante: foto de Commons con su crédito o carátula de 250 px; sin imagen, iniciales sobre un color. */
export type BracketFace = Pick<DuelSideView, "imageUrl" | "imageCredit" | "imageKind" | "initials" | "color">;

export type BracketItem = UserListItemEntry & { seed: number; score: LaminaScore | null; face: BracketFace; /** En un cuadro de músicos, hasta dos bandas donde toca el instrumento. */ bands: string[]; listen: ListenLinkView | null };

/** Una elección como la manda el editor: `automatic` si salió de "Resolver por mis notas" o "No conozco a ninguno". */
export type BracketPickInput = BracketPick & { automatic?: boolean };

/** Una elección guardada: las automáticas no cuentan como voto del torneo. */
export type BracketPickView = BracketPick & { automatic: boolean };

export interface BracketDetail {
  id: string;
  kind: "bracket";
  title: string;
  entityType: BracketEntityType;
  /** Solo en un cuadro de músicos. Es del torneo, así que todos sus cuadros comparten el mismo. */
  instrument: Instrument | null;
  size: number;
  /** Eliminación directa, grupos + eliminación, «El que gana sigue» o «Canción por canción». */
  layout: BracketLayout;
  /** Solo en «El que gana sigue»: cómo entran. */
  entryOrder: EntryOrder | null;
  /** Torneo del cuadro: los que lo juegan con "Arma la tuya" comparten participantes y suman al resultado de la comunidad. */
  tournamentId: string;
  /** El dueño creó este torneo: puede poner los enlaces «Escuchar» (ADR 0091). «Arma la tuya» no, ni la lectura ajena. */
  editsListenLinks: boolean;
  /** Además, sin elecciones y sin otros cuadros en el torneo: puede cambiar los participantes (add-bracket-byes). */
  editsParticipants: boolean;
  /** Torneo oficial de la página (add-official-tournaments): su dueño es la cuenta curadora. */
  official: boolean;
  /** Torneo oficial retirado: privado después de haberse publicado (su rastro tiene un `publish`). Siempre `false` fuera de los oficiales. */
  withdrawn: boolean;
  audience: Audience;
  updatedAt: string;
  /** Participantes en orden de siembra. La nota del dueño solo la ve el dueño (para "Resolver por mis notas"). */
  items: BracketItem[];
  /** Elecciones vigentes: `winner` es el id del ítem. */
  picks: BracketPickView[];
  /** Solo en «Canción por canción»: los dos discos y con cuál se quedó la persona si empató. `items` va de a pares (A, B, A, B…). */
  versus: (VersusSides & { tieSide: VersusSide | null }) | null;
}

/**
 * De dónde sale un cuadro: los discos principales de un artista, o lo elegido en la vista previa de tus valoraciones, favoritos o una lista,
 * o con el buscador (`picked`, de cualquier tipo). Con más participantes que el tamaño se quedan los mejor valorados por el dueño.
 */
export type BracketSource = { type: "discography"; artistId: string } | { type: "picked"; targetIds: string[] };

function invalid(message: string): ApiError {
  return new ApiError("VALIDATION_ERROR", 400, message);
}

const RATING_COLUMN = {
  artist: rating.artistId,
  "release-group": rating.releaseGroupId,
  recording: rating.recordingId,
} as const;

const ITEM_COLUMN = {
  artist: "artistId",
  "release-group": "releaseGroupId",
  recording: "recordingId",
} as const;

/** Notas vigentes del dueño por id del objetivo. */
export async function scoresOf(ownerId: string, entityType: BracketEntityType, targetIds: readonly string[]): Promise<Map<string, LaminaScore>> {
  if (targetIds.length === 0) return new Map();
  const column = RATING_COLUMN[entityType];
  const rows = await db
    .select({ targetId: column, stars: rating.stars, detailedScore: rating.detailedScore })
    .from(rating)
    .where(and(eq(rating.userId, ownerId), inArray(column, [...targetIds])));
  return new Map(rows.flatMap((row) => (row.targetId ? [[row.targetId, { stars: row.stars, detailedScore: row.detailedScore }] as const] : [])));
}

export async function discographyTargets(artistId: string): Promise<string[]> {
  const [row] = await db.select().from(artist).where(eq(artist.id, artistId)).limit(1);
  if (!row) throw invalid("El artista no existe");
  // Si ya está sincronizada se lee tal cual: armar un cuadro no dispara una resincronización.
  const rows = row.discographySyncedAt ? await readArtistDiscography(artistId) : await findOrIngestOwnDiscography(row);
  return rows
    .filter(isMainDisc)
    .map((disc) => ({ id: disc.id, title: disc.title, year: disc.firstReleaseYear }))
    .sort(compareByYear)
    .map((disc) => disc.id);
}

/** Las canciones de los discos principales de un artista, en el orden de sus discos y de sus pistas, sin repetir. */
export async function discographySongs(artistId: string): Promise<string[]> {
  const discs = await discographyTargets(artistId);
  if (discs.length === 0) return [];
  const rows = await db
    .select({ releaseGroupId: release.releaseGroupId, recordingId: track.recordingId })
    .from(release)
    .innerJoin(track, eq(track.releaseId, release.id))
    .where(and(eq(release.isRepresentative, true), inArray(release.releaseGroupId, discs)))
    .orderBy(asc(track.discNumber), asc(track.position));
  const order = new Map(discs.map((id, index) => [id, index]));
  const sorted = rows.map((row, index) => ({ row, index })).sort((a, b) => order.get(a.row.releaseGroupId)! - order.get(b.row.releaseGroupId)! || a.index - b.index);
  return [...new Set(sorted.map(({ row }) => row.recordingId))];
}

/** Los participantes de un cuadro de músicos existen y son personas, o artistas cuyo tipo todavía no se conoce (stubs). */
async function requireMusicians(targetIds: readonly string[]) {
  const rows = await db
    .select({
      id: artist.id,
      type: artist.type,
      mbid: artist.mbid,
      photoUrl: artist.photoUrl,
      profileSyncedAt: artist.profileSyncedAt,
      lineupSyncedAt: artist.lineupSyncedAt,
      wikimediaSyncedAt: artist.wikimediaSyncedAt,
    })
    .from(artist)
    .where(inArray(artist.id, [...targetIds]));
  if (rows.length !== targetIds.length) throw invalid("Algún participante no existe o no es del tipo del cuadro");
  if (rows.some((row) => row.type !== "person" && row.type !== "unknown")) throw invalid("Un cuadro de músicos solo admite personas, no grupos");
  return rows;
}

async function assertTargets(entityType: BracketEntityType, targetIds: readonly string[]): Promise<void> {
  const table = entityType === "artist" ? artist : entityType === "recording" ? recording : releaseGroup;
  const rows = await db.select({ id: table.id }).from(table).where(inArray(table.id, [...targetIds]));
  const found = new Set(rows.map((row) => row.id));
  if (targetIds.some((id) => !found.has(id.toLowerCase()))) throw invalid("Algún participante no existe o no es del tipo del cuadro");
}

async function requireOwnedBracket(id: string, ownerId: string): Promise<LaminaRow> {
  const [row] = await db
    .select()
    .from(userList)
    .where(and(eq(userList.id, id), eq(userList.ownerId, ownerId), eq(userList.kind, "bracket")))
    .limit(1);
  if (!row) throw notFound();
  return row;
}

async function readPicks(listId: string): Promise<BracketPickView[]> {
  const rows = await db
    .select({ round: bracketPick.round, slot: bracketPick.slot, winner: bracketPick.winnerItemId, automatic: bracketPick.automatic })
    .from(bracketPick)
    .where(eq(bracketPick.listId, listId))
    .orderBy(asc(bracketPick.round), asc(bracketPick.slot));
  return rows;
}

function faceOf(side: DuelSideView | undefined, target: { id: string; title: string }): BracketFace {
  if (!side) return { imageUrl: null, imageCredit: null, imageKind: "photo", initials: nameInitials(target.title), color: duelSideColor(target.id) };
  return { imageUrl: side.imageUrl, imageCredit: side.imageCredit, imageKind: side.imageKind, initials: side.initials, color: side.color };
}

/** El cuadro se publicó alguna vez con la acción editorial (torneos oficiales): privado y con un `publish`, está retirado. */
async function everPublished(listId: string): Promise<boolean> {
  const [row] = await db
    .select({ id: editorialAction.id })
    .from(editorialAction)
    .where(and(eq(editorialAction.listId, listId), eq(editorialAction.action, "publish")))
    .limit(1);
  return Boolean(row);
}

async function buildBracketDetail(row: LaminaRow, { forOwner }: { forOwner: boolean }): Promise<BracketDetail> {
  const entityType = row.entityType as BracketEntityType;
  const [items, picks, [own], official] = await Promise.all([
    listItems(row.id),
    readPicks(row.id),
    db.select({ instrument: tournament.instrument, entryOrder: tournament.entryOrder, originListId: tournament.originListId }).from(tournament).where(eq(tournament.id, row.tournamentId!)).limit(1),
    isCuratorAccount(row.ownerId),
  ]);
  const instrument = own?.instrument ?? null;
  const targetIds = items.map((item) => item.target.id);
  const layout = bracketLayoutOf(row.laminaFormat as BracketFormat);
  const [scores, bands, sides, listen, albums] = await Promise.all([
    forOwner && !instrument ? scoresOf(row.ownerId, entityType, targetIds) : new Map<string, LaminaScore>(),
    instrument ? musicianBands(instrument, targetIds) : new Map<string, string[]>(),
    // Las reglas de licencia de las imágenes son las de los duelos: foto solo con autor y licencia, y nada retirado.
    resolveSides(entityType, targetIds),
    listenLinksOf(row.tournamentId!),
    layout === "versus" ? versusSidesOf([row.tournamentId!]) : new Map<string, VersusSides>(),
  ]);
  const ids = items.map((item) => item.id);
  const versus = albums.get(row.tournamentId!);
  const origin = forOwner && own?.originListId === row.id;
  const editsParticipants = origin && picks.length === 0 && !(await othersInTournament(row.tournamentId!, row.id));
  const withdrawn = official && row.audience !== "public" && (await everPublished(row.id));
  const automatic = new Set(picks.filter((pick) => pick.automatic).map((pick) => pickKey(pick)));
  return {
    id: row.id,
    kind: "bracket",
    title: row.title,
    entityType,
    instrument,
    size: bracketSizeOf(row.laminaFormat as BracketFormat),
    layout,
    entryOrder: own?.entryOrder ?? null,
    tournamentId: row.tournamentId!,
    editsListenLinks: origin,
    editsParticipants,
    official,
    withdrawn,
    audience: row.audience as Audience,
    updatedAt: row.updatedAt.toISOString(),
    items: items.map((item, index) => ({
      ...item,
      seed: index + 1,
      score: scores.get(item.target.id) ?? null,
      face: faceOf(sides.get(item.target.id), item.target),
      bands: bands.get(item.target.id) ?? [],
      listen: listen.get(item.target.id) ?? null,
    })),
    // Solo las que llegan a su cruce: una fila vieja que ya no vale no se muestra.
    picks: livePicks(ids, picks, layout).map((pick) => ({ ...pick, automatic: automatic.has(pickKey(pick)) })),
    versus: versus ? { ...versus, tieSide: row.tieSide } : null,
  };
}

const pickKey = (pick: { round: number; slot: number }) => `${pick.round}:${pick.slot}`;

/** Si otro cuadro, además de `listId`, juega el torneo. */
async function othersInTournament(tournamentId: string, listId: string, tx: Pick<typeof db, "select"> = db): Promise<boolean> {
  const [row] = await tx
    .select({ total: count() })
    .from(userList)
    .where(and(eq(userList.tournamentId, tournamentId), ne(userList.id, listId)));
  return (row?.total ?? 0) > 0;
}

/** Recalcula el resultado de la comunidad sin demorar a quien elige; si se descarta, la página del torneo lo recalcula. */
function scheduleRecompute(tournamentId: string): void {
  try {
    scheduleBackground("tournament-recompute", () => recomputeTournament(tournamentId));
  } catch {
    // Fuera de una petición de Next (scripts, tests) no hay `after()`: el resultado queda marcado como viejo y se recalcula al
    // abrir la página del torneo.
  }
}

/** Los participantes en su orden de entrada; las notas de quien crea solo se leen para «los fuertes al final». */
async function entryOrderOf(ownerId: string, entityType: BracketEntityType, targetIds: readonly string[], order: EntryOrder): Promise<string[]> {
  const scores = order === "strong_last" ? await scoresOf(ownerId, entityType, targetIds) : new Map<string, LaminaScore>();
  return entrySequence(targetIds, order, (id) => ratingKey(scores.get(id) ?? null));
}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Inserta el cuadro con sus participantes en orden de siembra. */
async function insertBracket(
  tx: Tx,
  ownerId: string,
  values: {
    title: string;
    entityType: BracketEntityType;
    size: number;
    layout: BracketLayout;
    tournamentId: string;
    targetIds: readonly string[];
    audience: Audience;
  },
): Promise<LaminaRow> {
  const [row] = await tx
    .insert(userList)
    .values({
      ownerId,
      entityType: values.entityType,
      title: normalizeTitle(values.title),
      audience: values.audience,
      kind: "bracket",
      laminaFormat: bracketFormat(values.size, values.layout),
      theme: "personal_ranking",
      tournamentId: values.tournamentId,
    })
    .returning();
  if (!row) throw new ApiError("INTERNAL_ERROR", 500, "No se pudo crear el cuadro");
  await tx
    .insert(userListItem)
    .values(values.targetIds.map((targetId, index) => ({ listId: row.id, position: index + 1, [ITEM_COLUMN[values.entityType]]: targetId })));
  return row;
}

export async function createBracket(
  ownerId: string,
  params: {
    title: string;
    entityType: BracketEntityType;
    instrument?: Instrument;
    /** «Canción por canción» tiene su propia alta (`createVersus`). */
    layout?: Exclude<BracketLayout, "versus">;
    /** Solo en «El que gana sigue»: al azar si no se dice. */
    entryOrder?: EntryOrder;
    source: BracketSource;
    /** Tope de participantes para scripts y tests; la ruta no lo pasa: el tamaño sale de cuántos hay. */
    size?: BracketSize;
  },
): Promise<BracketDetail> {
  const { entityType, source } = params;
  const layout = params.layout ?? "knockout";
  const instrument = params.instrument ?? null;
  const chain = layout === "winner_stays";
  if (params.entryOrder && !chain) throw invalid("Solo «El que gana sigue» tiene orden de entrada");
  if (instrument && chain) throw invalid("«El que gana sigue» no se juega por instrumento");
  if (instrument && entityType !== "artist") throw invalid("Solo un cuadro de artistas lleva instrumento");
  if (source.type === "discography" && entityType === "artist") throw invalid("La discografía arma cuadros de discos o de canciones");
  const targetIds = [
    ...new Set(
      source.type === "picked"
        ? source.targetIds
        : entityType === "recording"
          ? await discographySongs(source.artistId)
          : await discographyTargets(source.artistId),
    ),
  ];
  // Aquí nadie queda fuera en silencio: el orden de entrada decide mucho.
  if (chain && targetIds.length > WINNER_STAYS_MAX) throw invalid(`«El que gana sigue» admite hasta ${WINNER_STAYS_MAX} participantes`);
  const musicians = instrument ? await requireMusicians(targetIds) : [];
  if (source.type === "picked" && !instrument) await assertTargets(entityType, targetIds);
  const size = fittingBracketSize(Math.min(targetIds.length, params.size ?? BRACKET_MAX_SIZE), layout);
  if (!size) throw invalid(`Un cuadro ${layout === "groups" ? "de grupos " : ""}necesita al menos ${layoutSizes(layout)[0]} participantes`);
  // En eliminación directa entran todos (hasta el tope) y los lugares que sobran son pases directos; en grupos, los que llenan el cuadro.
  const take = layout === "groups" ? size : Math.min(targetIds.length, params.size ?? BRACKET_MAX_SIZE);
  const entryOrder = chain ? (params.entryOrder ?? "random") : null;
  // Músicos: el orden en que se eligieron.
  const seeds = entryOrder
    ? await entryOrderOf(ownerId, entityType, targetIds.slice(0, take), entryOrder)
    : instrument
      ? targetIds.slice(0, take)
      : proposeSeeds(targetIds, await scoresOf(ownerId, entityType, targetIds), take);

  // El cuadro crea su torneo con los mismos participantes y la misma siembra (spec tournaments).
  const created = await db.transaction(async (tx) => {
    const [made] = await tx.insert(tournament).values({ entityType, size, format: layout, instrument, entryOrder }).returning({ id: tournament.id });
    if (!made) throw new ApiError("INTERNAL_ERROR", 500, "No se pudo crear el torneo");
    await tx
      .insert(tournamentEntry)
      .values(seeds.map((targetId, index) => ({ tournamentId: made.id, seed: index + 1, [ITEM_COLUMN[entityType]]: targetId })));
    // Nace privado siempre: una fuente puede traer favoritos, listas o notas privadas, y publicarlo publica la página del torneo.
    const row = await insertBracket(tx, ownerId, {
      title: params.title,
      entityType,
      size,
      layout,
      tournamentId: made.id,
      targetIds: seeds,
      audience: "private",
    });
    await tx.update(tournament).set({ originListId: row.id }).where(eq(tournament.id, made.id));
    return row;
  });
  // Su ficha trae la foto y las bandas. Se pide después de responder y se descarta bajo carga: el cuadro se juega igual con iniciales.
  for (const musician of musicians) if (!musician.photoUrl && seeds.includes(musician.id)) scheduleArtistProfileRefresh(musician);
  return buildBracketDetail(created, { forOwner: true });
}

/**
 * Crea un duelo «Canción por canción» entre dos discos (add-versus-albums) o dos artistas (add-versus-artists), que también pueden competir disco por
 * disco. `targetIds` son los participantes de a pares (A, B, A, B…), ya armados por quien crea: aquí solo se comprueba que cada uno sea de su lado.
 * Nace privado, como cualquier cuadro.
 */
export async function createVersus(ownerId: string, params: { title: string; mode: VersusMode; sides: Record<VersusSide, string>; targetIds: readonly string[] }): Promise<BracketDetail> {
  const sides = { a: params.sides.a.toLowerCase(), b: params.sides.b.toLowerCase() };
  const targetIds = params.targetIds.map((targetId) => targetId.toLowerCase());
  if (sides.a === sides.b) throw invalid("Un duelo necesita dos lados distintos");
  const entityType = versusEntryType(params.mode);
  const sideKey = versusSideType(params.mode) === "artist" ? "artistId" : "releaseGroupId";
  const size = versusSize(targetIds);
  await requireVersusEntries(params.mode, sides, targetIds);
  const created = await db.transaction(async (tx) => {
    const [made] = await tx.insert(tournament).values({ entityType, size, format: "versus" }).returning({ id: tournament.id });
    if (!made) throw new ApiError("INTERNAL_ERROR", 500, "No se pudo crear el torneo");
    await tx.insert(tournamentSide).values([
      { tournamentId: made.id, side: "a", [sideKey]: sides.a },
      { tournamentId: made.id, side: "b", [sideKey]: sides.b },
    ]);
    await tx.insert(tournamentEntry).values(targetIds.map((targetId, index) => ({ tournamentId: made.id, seed: index + 1, [ITEM_COLUMN[entityType]]: targetId })));
    const row = await insertBracket(tx, ownerId, { title: params.title, entityType, size, layout: "versus", tournamentId: made.id, targetIds, audience: "private" });
    await tx.update(tournament).set({ originListId: row.id }).where(eq(tournament.id, made.id));
    return row;
  });
  return buildBracketDetail(created, { forOwner: true });
}

/** Los participantes de un duelo canción por canción, comprobados: sin repetidos y de 3 a 20 cruces completos. */
function versusSize(targetIds: readonly string[]): number {
  if (new Set(targetIds).size !== targetIds.length) throw invalid("Un participante no puede repetirse");
  const size = fittingBracketSize(targetIds.length, "versus");
  if (!size) throw invalid(`Un duelo tiene de ${VERSUS_MIN} a ${VERSUS_MAX} cruces, cada uno con un participante de cada lado`);
  return size;
}

/** El cuadro de una cuenta en un torneo, si ya lo jugó. */
export async function ownBracketInTournament(ownerId: string, tournamentId: string): Promise<string | null> {
  const [row] = await db
    .select({ id: userList.id })
    .from(userList)
    .where(and(eq(userList.ownerId, ownerId), eq(userList.tournamentId, tournamentId)))
    .limit(1);
  return row?.id ?? null;
}

/**
 * "Arma la tuya" (spec tournaments): un cuadro propio en el torneo de `tournamentId`, con sus participantes y su siembra de origen,
 * sin elecciones y con la audiencia por defecto de la cuenta. Si la cuenta ya tiene uno, lo devuelve (`existing: true`). Quien llama ya comprobó que puede ver el
 * cuadro o la página del torneo desde el que llega. El título es el del cuadro desde el que llega.
 *
 * `picks` son las elecciones hechas sin sesión (openspec: add-anonymous-tournament-play), con el ganador por participante del torneo (el id
 * del artista, disco o canción): los ítems del cuadro todavía no existen. Se aplican con las reglas de `setBracketPicks`; si no encajan (el
 * torneo cambió), el cuadro queda sin elecciones y `picksDropped` lo dice. Un cuadro que ya existía no se toca.
 */
export async function joinTournament(
  ownerId: string,
  tournamentId: string,
  title: string,
  picks: readonly BracketPickInput[] = [],
  tieSide: VersusSide | null = null,
): Promise<{ bracket: BracketDetail; existing: boolean; picksDropped?: boolean }> {
  const existing = await ownBracketInTournament(ownerId, tournamentId);
  if (existing) return { bracket: await getOwnedBracket(existing, ownerId), existing: true };
  const [row] = await db.select().from(tournament).where(eq(tournament.id, tournamentId)).limit(1);
  if (!row) throw notFound();
  const entries = await db
    .select({ ref: tournamentEntry.ref })
    .from(tournamentEntry)
    .where(eq(tournamentEntry.tournamentId, tournamentId))
    .orderBy(asc(tournamentEntry.seed));
  const targetIds = entries.map((entry) => entry.ref!);
  // Nace con la audiencia por defecto de la cuenta y, sin preferencia, con la de las listas (openspec: add-bracket-default-audience): los
  // participantes son los del torneo, que quien lo juega ya puede ver. Se resuelve antes de la transacción (ADR 0063).
  const audience = await resolveNewContentAudience(ownerId, "list");
  try {
    const created = await db.transaction((tx) =>
      insertBracket(tx, ownerId, {
        title,
        entityType: row.entityType,
        size: row.size,
        layout: row.format,
        tournamentId,
        targetIds,
        audience,
      }),
    );
    const bracket = await buildBracketDetail(created, { forOwner: true });
    if (picks.length === 0) return { bracket, existing: false };
    return { ...(await applyAnonymousPicks(bracket, ownerId, picks, tieSide)), existing: false };
  } catch (error) {
    // Dos toques a la vez: el índice único (dueño, torneo) deja uno; el otro devuelve ese.
    if (!isUniqueViolation(error)) throw error;
    const raced = await ownBracketInTournament(ownerId, tournamentId);
    if (!raced) throw error;
    return { bracket: await getOwnedBracket(raced, ownerId), existing: true };
  }
}

/** Traduce el participante de cada elección al ítem del cuadro recién creado y las aplica; si alguna no encaja, no aplica ninguna. */
async function applyAnonymousPicks(
  bracket: BracketDetail,
  ownerId: string,
  picks: readonly BracketPickInput[],
  tieSide: VersusSide | null,
): Promise<{ bracket: BracketDetail; picksDropped: boolean }> {
  const itemOf = new Map(bracket.items.map((item) => [item.target.id, item.id]));
  const translated = picks.map((pick) => ({ ...pick, winner: itemOf.get(pick.winner.toLowerCase()) }));
  if (translated.some((pick) => !pick.winner)) return { bracket, picksDropped: true };
  const own = translated as BracketPickInput[];
  // Una respuesta de empate que ya no corresponde no cuesta la partida: se ignora.
  const answer = tieSide && versusState(bracket.items.map((item) => item.id), own, tieSide).tieSide;
  try {
    return { bracket: await setBracketPicks(bracket.id, ownerId, own, answer ?? undefined), picksDropped: false };
  } catch (error) {
    if (error instanceof ApiError && error.code === "VALIDATION_ERROR") return { bracket, picksDropped: true };
    throw error;
  }
}

export async function getOwnedBracket(id: string, ownerId: string): Promise<BracketDetail> {
  return buildBracketDetail(await requireOwnedBracket(id, ownerId), { forOwner: true });
}

/** Lectura ajena de un cuadro, con las reglas de la página pública de las Láminas (audiencia, moderación). */
export async function getUserBracket(username: string, id: string, viewerId: string | null): Promise<BracketDetail> {
  const { row, forOwner } = await findVisibleLamina(username, id, viewerId);
  if (row.kind !== "bracket") throw notFound();
  return buildBracketDetail(row, { forOwner });
}

/** Dueño de un cuadro por su id, sin mirar quién lo ve: la lectura que sigue aplica las reglas de visibilidad. */
export async function bracketOwnerUsername(id: string): Promise<string | null> {
  const [row] = await db
    .select({ username: appUser.username })
    .from(userList)
    .innerJoin(appUser, eq(appUser.id, userList.ownerId))
    .where(and(eq(userList.id, id), eq(userList.kind, "bracket")))
    .limit(1);
  return row?.username ?? null;
}

export async function updateBracket(id: string, ownerId: string, changes: { title?: string; audience?: Audience }): Promise<BracketDetail> {
  await requireOwnedBracket(id, ownerId);
  // Un torneo oficial se publica y se retira con su propia acción, que deja rastro (add-official-tournaments).
  if (changes.audience && (await isCuratorAccount(ownerId))) throw invalid("Un torneo oficial se publica o se retira, no cambia de audiencia");
  await db
    .update(userList)
    .set({
      ...(changes.title !== undefined ? { title: normalizeTitle(changes.title) } : {}),
      ...(changes.audience ? { audience: changes.audience } : {}),
    })
    .where(and(eq(userList.id, id), eq(userList.ownerId, ownerId), eq(userList.kind, "bracket")));
  return getOwnedBracket(id, ownerId);
}

async function lockBracket(tx: Parameters<Parameters<typeof db.transaction>[0]>[0], id: string, ownerId: string): Promise<LaminaRow> {
  const [row] = await tx
    .select()
    .from(userList)
    .where(and(eq(userList.id, id), eq(userList.ownerId, ownerId), eq(userList.kind, "bracket")))
    .for("update")
    .limit(1);
  if (!row) throw notFound();
  return row;
}

/**
 * Reordena la siembra: `itemIds` trae exactamente los participantes en el orden nuevo. Si el orden cambia, el cuadro vuelve a la
 * primera ronda (las elecciones se borran; la interfaz lo avisa antes de guardar).
 */
export async function setBracketSeeds(id: string, ownerId: string, itemIds: string[]): Promise<BracketDetail> {
  let scheduled: string | null = null;
  await db.transaction(async (tx) => {
    const row = await lockBracket(tx, id, ownerId);
    // El orden es del torneo: cambiarlo en una sola partida haría otra cosa de la que juegan los demás.
    const layout = bracketLayoutOf(row.laminaFormat as BracketFormat);
    if (layout === "versus") throw invalid("Los cruces son los del torneo y no se cambian con el orden");
    if (layout === "winner_stays") throw invalid("El orden de entrada es el del torneo y no se cambia");
    const current = await tx
      .select({ id: userListItem.id })
      .from(userListItem)
      .where(eq(userListItem.listId, id))
      .orderBy(asc(userListItem.position), asc(userListItem.id));
    const known = new Set(current.map((item) => item.id));
    if (itemIds.length !== known.size || new Set(itemIds).size !== known.size || itemIds.some((item) => !known.has(item))) {
      throw invalid("La siembra no coincide con los participantes del cuadro");
    }
    if (itemIds.every((itemId, index) => current[index]?.id === itemId)) return;
    await applyItemPlacements(
      tx,
      id,
      itemIds.map((itemId, index) => ({ itemId, position: index + 1 })),
    );
    await tx.delete(bracketPick).where(eq(bracketPick.listId, id));
    // Toca `updated_at` por el trigger.
    await tx.update(userList).set({ title: row.title }).where(eq(userList.id, id));
    scheduled = row.tournamentId;
  });
  if (scheduled) scheduleRecompute(scheduled);
  return getOwnedBracket(id, ownerId);
}

/**
 * Guarda elecciones en orden, en una transacción con el cuadro bloqueado: cada una debe llegar a su cruce con las anteriores
 * aplicadas (si no, `VALIDATION_ERROR` y no se guarda nada). Cambiar una elección borra las posteriores que dependían de ella.
 *
 * En «Canción por canción», `tieSide` responde con quién se queda la persona: solo vale con todos los cruces resueltos y el marcador igualado, y
 * se borra sola si un cambio rompe el empate.
 */
/** Elecciones de un cuadro completo de 64 en grupos: 96 de grupos y 31 de eliminación. Los demás formatos tienen menos. */
const MAX_PICKS = 127;

export async function setBracketPicks(id: string, ownerId: string, picks: BracketPickInput[], tieSide?: VersusSide): Promise<BracketDetail> {
  if ((picks.length === 0 && !tieSide) || picks.length > MAX_PICKS) throw invalid("Las elecciones no son válidas");
  const tournamentId = await db.transaction(async (tx) => {
    const row = await lockBracket(tx, id, ownerId);
    const items = (
      await tx
        .select({ id: userListItem.id })
        .from(userListItem)
        .where(eq(userListItem.listId, id))
        .orderBy(asc(userListItem.position), asc(userListItem.id))
    ).map((item) => item.id);
    const format = row.laminaFormat as BracketFormat;
    const layout = bracketLayoutOf(format);
    if (fittingBracketSize(items.length, layout) !== bracketSizeOf(format)) throw invalid("El cuadro no está completo");
    const stored = await tx
      .select({ round: bracketPick.round, slot: bracketPick.slot, winner: bracketPick.winnerItemId, automatic: bracketPick.automatic })
      .from(bracketPick)
      .where(eq(bracketPick.listId, id));
    // De dónde salió cada elección: la que se reescribe toma el origen nuevo (elegir a mano lo automático pasa a contar).
    const automatic = new Map(stored.map((pick) => [pickKey(pick), pick.automatic]));
    let current = livePicks(items, stored, layout);
    for (const pick of picks) {
      // Un cruce saltado se guarda siempre igual, con la canción del lado A: no es un voto de nadie.
      const winner = layout === "versus" && pick.automatic ? (items[pick.slot * 2] ?? pick.winner) : pick.winner;
      const result = applyPick(items, current, { round: pick.round, slot: pick.slot, winner }, layout);
      if (!result) throw invalid("El ganador no llega a ese cruce");
      current = result.picks;
      automatic.set(pickKey(pick), pick.automatic ?? false);
    }
    const saved = current.map((pick) => ({ ...pick, automatic: automatic.get(pickKey(pick)) ?? false }));
    if (tieSide && !(layout === "versus" && versusState(items, saved).tied)) throw invalid("No hay un empate que resolver");
    await tx.delete(bracketPick).where(eq(bracketPick.listId, id));
    await tx
      .insert(bracketPick)
      .values(saved.map((pick) => ({ listId: id, round: pick.round, slot: pick.slot, winnerItemId: pick.winner, automatic: pick.automatic })));
    await tx
      .update(userList)
      .set({ title: row.title, tieSide: layout === "versus" ? versusState(items, saved, tieSide ?? row.tieSide).tieSide : null })
      .where(eq(userList.id, id));
    return row.tournamentId!;
  });
  scheduleRecompute(tournamentId);
  return getOwnedBracket(id, ownerId);
}

/**
 * Cambia los participantes de un cuadro antes de jugarlo (add-bracket-byes): `targetIds` en orden de siembra. Solo el cuadro de origen
 * de su torneo, sin elecciones y sin que otro cuadro juegue el torneo. El tamaño se recalcula; en grupos debe quedar el mismo número. En
 * «El que gana sigue» el orden se decide de nuevo como al crear: al azar se vuelve a sortear. En «Canción por canción» son las canciones de
 * los cruces nuevos, de a pares, y puede haber más o menos cruces.
 */
export async function setBracketParticipants(id: string, ownerId: string, targetIds: string[]): Promise<BracketDetail> {
  const given = targetIds.map((targetId) => targetId.toLowerCase());
  if (new Set(given).size !== given.length) throw invalid("Un participante no puede repetirse");
  // Los participantes se validan antes de abrir la transacción (ADR 0063): el tipo y el instrumento no cambian en un cuadro.
  const owned = await requireOwnedBracket(id, ownerId);
  const [kind] = await db.select({ instrument: tournament.instrument, entryOrder: tournament.entryOrder }).from(tournament).where(eq(tournament.id, owned.tournamentId!)).limit(1);
  const musicians = kind?.instrument ? await requireMusicians(given) : [];
  if (!kind?.instrument) await assertTargets(owned.entityType as BracketEntityType, given);
  if (bracketLayoutOf(owned.laminaFormat as BracketFormat) === "versus") {
    versusSize(given);
    const { mode, sides } = await storedVersusSides(owned.tournamentId!);
    await requireVersusEntries(mode, sides, given);
  }
  const ids = kind?.entryOrder ? await entryOrderOf(ownerId, owned.entityType as BracketEntityType, given, kind.entryOrder) : given;
  const added = await db.transaction(async (tx) => {
    const row = await lockBracket(tx, id, ownerId);
    const entityType = row.entityType as BracketEntityType;
    const format = row.laminaFormat as BracketFormat;
    const layout = bracketLayoutOf(format);
    const [own] = await tx
      .select({ originListId: tournament.originListId })
      .from(tournament)
      .where(eq(tournament.id, row.tournamentId!))
      .for("update")
      .limit(1);
    if (own?.originListId !== row.id) throw invalid("Solo quien creó el torneo cambia sus participantes");
    const [played] = await tx.select({ total: count() }).from(bracketPick).where(eq(bracketPick.listId, id));
    if ((played?.total ?? 0) > 0) throw invalid("El cuadro ya tiene elecciones: vuelve a empezar para cambiar los participantes");
    if (await othersInTournament(row.tournamentId!, id, tx)) throw invalid("Otra persona ya juega este torneo");
    const size = fittingBracketSize(ids.length, layout);
    if (!size) throw invalid(`Un cuadro ${layout === "groups" ? "de grupos " : ""}necesita al menos ${layoutSizes(layout)[0]} participantes`);
    if (layout === "groups" && ids.length !== bracketSizeOf(format)) throw invalid("En grupos solo se puede reemplazar a un participante");

    const before = await tx.select({ ref: tournamentEntry.ref }).from(tournamentEntry).where(eq(tournamentEntry.tournamentId, row.tournamentId!));
    const previous = new Set(before.map((entry) => entry.ref!));
    const kept = new Set(ids);
    const removed = [...previous].filter((ref) => !kept.has(ref));
    const column = ITEM_COLUMN[entityType];
    await tx.delete(userListItem).where(eq(userListItem.listId, id));
    await tx.insert(userListItem).values(ids.map((targetId, index) => ({ listId: id, position: index + 1, [column]: targetId })));
    await tx.delete(tournamentEntry).where(eq(tournamentEntry.tournamentId, row.tournamentId!));
    await tx.insert(tournamentEntry).values(ids.map((targetId, index) => ({ tournamentId: row.tournamentId!, seed: index + 1, [column]: targetId })));
    await tx.update(tournament).set({ size }).where(eq(tournament.id, row.tournamentId!));
    // Toca `updated_at` por el trigger.
    await tx.update(userList).set({ laminaFormat: bracketFormat(size, layout) }).where(eq(userList.id, id));
    // El enlace «Escuchar» de quien sale ya no tiene a quién acompañar.
    if (removed.length > 0) {
      await tx
        .update(listenLink)
        .set({ removedAt: new Date() })
        .where(and(eq(listenLink.tournamentId, row.tournamentId!), inArray(listenLink.ref, removed), isNull(listenLink.removedAt)));
    }
    return musicians.filter((musician) => !previous.has(musician.id) && !musician.photoUrl);
  });
  for (const musician of added) scheduleArtistProfileRefresh(musician);
  return getOwnedBracket(id, ownerId);
}

/** Borra todas las elecciones: el cuadro vuelve a la primera ronda. */
export async function resetBracketPicks(id: string, ownerId: string): Promise<BracketDetail> {
  const row = await requireOwnedBracket(id, ownerId);
  await db.transaction(async (tx) => {
    await tx.delete(bracketPick).where(eq(bracketPick.listId, id));
    if (row.tieSide) await tx.update(userList).set({ tieSide: null }).where(eq(userList.id, id));
  });
  scheduleRecompute(row.tournamentId!);
  return getOwnedBracket(id, ownerId);
}
