// Los enlaces «Escuchar» que edita quien creó el torneo (openspec: add-tournament-listen-links, ADR 0091). Uno vigente por participante.
// Cambiarlo no toca la fila: la retira y crea otra, para que un reporte siga apuntando a lo reportado; si nadie la reportó ni la retiró
// moderación, se borra. Nunca toca votos, cruces ni resultados.

import { and, asc, desc, eq, exists, inArray, isNotNull, isNull, not, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  contentReport,
  league,
  leagueDivision,
  leagueEntry,
  leagueSeason,
  listenLink,
  liveEntry,
  liveTournament,
  tournament,
  tournamentEntry,
  userList,
} from "@/db/schema";
import { ApiError } from "@/lib/api/errors";
import type { DuelEntityType } from "@/lib/duels";
import { LISTEN_LIMITS, acceptsListenMedia, listenUrl, parseListenUrl, type ListenContainer, type ListenProvider } from "@/lib/listen-links";
import { consumeAuthAttempt } from "@/services/auth/rate-limit";
import { resolveSides } from "@/services/duels/duels";

/** Un participante en el editor de su creador. */
export interface ListenLinkItem {
  targetId: string;
  name: string;
  artistName: string | null;
  /** El enlace puesto, también si moderación lo retiró (`hidden`); `null` sin enlace. */
  link: { id: string; provider: ListenProvider; url: string; hidden: boolean } | null;
}

interface Container {
  type: ListenContainer;
  id: string;
  entityType: DuelEntityType;
}

const CONTAINER_COLUMN = { tournament: "tournamentId", league: "leagueId", live: "liveTournamentId" } as const;
const ENTITY_COLUMN = { artist: "artistId", "release-group": "releaseGroupId", recording: "recordingId" } as const;

/** El torneo, si existe y quien pide lo creó. En un cuadro, crear es tener el cuadro de origen: «Arma la tuya» no edita. */
async function requireOwnContainer(userId: string, type: ListenContainer, id: string): Promise<Container> {
  const [row] =
    type === "tournament"
      ? await db
          .select({ entityType: tournament.entityType, ownerId: userList.ownerId })
          .from(tournament)
          .leftJoin(userList, eq(userList.id, tournament.originListId))
          .where(eq(tournament.id, id))
          .limit(1)
      : type === "league"
        ? await db
            .select({ entityType: league.entityType, ownerId: league.ownerId })
            .from(league)
            .where(and(eq(league.id, id), eq(league.moderationStatus, "visible")))
            .limit(1)
        : await db
            .select({ entityType: liveTournament.entityType, ownerId: liveTournament.ownerId })
            .from(liveTournament)
            .where(and(eq(liveTournament.id, id), eq(liveTournament.moderationStatus, "visible")))
            .limit(1);
  if (!row) throw new ApiError("INVALID_TARGET", 404, "El torneo no existe");
  if (row.ownerId !== userId) throw new ApiError("PERMISSION_DENIED", 403, "Solo quien creó el torneo pone enlaces");
  return { type, id, entityType: row.entityType };
}

/** Participantes en su orden. En una liga, los de todas sus temporadas, la última primero y sin repetir. */
async function participants({ type, id }: Container): Promise<string[]> {
  const rows =
    type === "tournament"
      ? await db.select({ ref: tournamentEntry.ref }).from(tournamentEntry).where(eq(tournamentEntry.tournamentId, id)).orderBy(asc(tournamentEntry.seed))
      : type === "live"
        ? await db.select({ ref: liveEntry.ref }).from(liveEntry).where(eq(liveEntry.tournamentId, id)).orderBy(asc(liveEntry.position))
        : await db
            .select({ ref: leagueEntry.ref })
            .from(leagueEntry)
            .innerJoin(leagueDivision, eq(leagueDivision.id, leagueEntry.divisionId))
            .innerJoin(leagueSeason, eq(leagueSeason.id, leagueDivision.seasonId))
            .where(eq(leagueSeason.leagueId, id))
            .orderBy(desc(leagueSeason.number), asc(leagueDivision.level), asc(leagueEntry.position));
  return [...new Set(rows.map((row) => row.ref!))];
}

async function readItems(container: Container, ids: string[]): Promise<ListenLinkItem[]> {
  const [sides, rows] = await Promise.all([
    resolveSides(container.entityType, ids),
    db
      .select()
      .from(listenLink)
      .where(and(eq(listenLink.containerRef, container.id), inArray(listenLink.ref, ids), isNull(listenLink.removedAt))),
  ]);
  const links = new Map(rows.map((row) => [row.ref!, row]));
  return ids.flatMap((targetId) => {
    const side = sides.get(targetId);
    const row = links.get(targetId);
    if (!side) return [];
    return [
      {
        targetId,
        name: side.name,
        artistName: side.artistName,
        link: row ? { id: row.id, provider: row.provider, url: listenUrl(row), hidden: row.hiddenAt !== null } : null,
      },
    ];
  });
}

/** Los participantes con su enlace, para el editor. En «El que gana sigue», por nombre: el orden de entrada es sorpresa también para quien lo creó. */
export async function listListenLinks(userId: string, type: ListenContainer, id: string): Promise<{ entityType: DuelEntityType; items: ListenLinkItem[] }> {
  const container = await requireOwnContainer(userId, type, id);
  const items = await readItems(container, await participants(container));
  const [own] = type === "tournament" ? await db.select({ format: tournament.format }).from(tournament).where(eq(tournament.id, container.id)).limit(1) : [];
  if (own?.format === "winner_stays") items.sort((a, b) => a.name.localeCompare(b.name));
  return { entityType: container.entityType, items };
}

/** Pone, cambia o quita (`url: null`) el enlace de un participante. El llamador verificó sesión y suspensión social. */
export async function setListenLink(
  userId: string,
  input: { container: ListenContainer; id: string; targetId: string; url: string | null },
): Promise<ListenLinkItem> {
  const id = input.id.toLowerCase();
  const targetId = input.targetId.toLowerCase();
  const container = await requireOwnContainer(userId, input.container, id);
  if (!(await participants(container)).includes(targetId)) throw new ApiError("INVALID_TARGET", 404, "No participa en este torneo");
  const media = input.url === null ? null : parseListenUrl(input.url);
  if (input.url !== null && !media) throw new ApiError("LISTEN_LINK_NOT_ALLOWED", 400, "El enlace no es de un contenido de YouTube o Spotify");
  if (media && !acceptsListenMedia(container.entityType, media)) {
    throw new ApiError("LISTEN_LINK_WRONG_TYPE", 400, "Ese contenido no corresponde a este participante");
  }
  if (!(await consumeAuthAttempt([`listen-link:user:${userId}`], LISTEN_LIMITS.edit))) {
    throw new ApiError("RATE_LIMITED", 429, "Cambiaste muchos enlaces en poco tiempo");
  }

  const ofTarget = and(eq(listenLink.containerRef, id), eq(listenLink.ref, targetId));
  await db.transaction(async (tx) => {
    // Dos guardados a la vez del mismo participante van en orden.
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${`listen-link:${id}:${targetId}`}, 0))`);
    const [current] = await tx.select().from(listenLink).where(and(ofTarget, isNull(listenLink.removedAt))).limit(1);
    if (media) {
      const same = and(eq(listenLink.provider, media.provider), eq(listenLink.mediaType, media.mediaType), eq(listenLink.mediaId, media.mediaId));
      const [blocked] = await tx.select({ id: listenLink.id }).from(listenLink).where(and(ofTarget, same, isNotNull(listenLink.hiddenAt))).limit(1);
      if (blocked) throw new ApiError("LISTEN_LINK_REMOVED", 409, "Moderación retiró ese enlace de este participante");
      if (current && current.provider === media.provider && current.mediaType === media.mediaType && current.mediaId === media.mediaId) return;
    }
    if (current) {
      const reports = tx.select({ one: sql`1` }).from(contentReport).where(eq(contentReport.listenLinkId, listenLink.id));
      const [deleted] = await tx
        .delete(listenLink)
        .where(and(eq(listenLink.id, current.id), isNull(listenLink.hiddenAt), not(exists(reports))))
        .returning({ id: listenLink.id });
      if (!deleted) await tx.update(listenLink).set({ removedAt: new Date() }).where(eq(listenLink.id, current.id));
    }
    if (media) {
      await tx.insert(listenLink).values({ ...media, [CONTAINER_COLUMN[container.type]]: id, [ENTITY_COLUMN[container.entityType]]: targetId });
    }
  });
  return (await readItems(container, [targetId]))[0]!;
}
