import { and, desc, eq, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db";
import {
  appUser,
  comment,
  concert,
  contentReport,
  league,
  listenLink,
  liveTournament,
  review,
  tournament,
  userList,
  userRestriction,
  type ListenLinkRow,
} from "@/db/schema";
import type { DuelEntityType } from "@/lib/duels";
import { listenUrl } from "@/lib/listen-links";
import { resolveSides } from "@/services/duels/duels";

export type ReportStatus = "pending" | "resolved" | "dismissed";

// Alias para el usuario reportado: `appUser` ya se usa para el autor del reporte.
const reportedUser = alias(appUser, "reported_user");

export async function listModerationReports(options: {
  status: ReportStatus;
  targetType?: "comment" | "review" | "user" | "concert" | "listen-link";
  page: number;
  pageSize: number;
}) {
  const targetCondition = options.targetType
    ? options.targetType === "comment"
      ? sql`${contentReport.commentId} IS NOT NULL`
      : options.targetType === "review"
        ? sql`${contentReport.reviewId} IS NOT NULL`
        : options.targetType === "concert"
          ? sql`${contentReport.concertId} IS NOT NULL`
          : options.targetType === "listen-link"
            ? sql`${contentReport.listenLinkId} IS NOT NULL`
            : sql`${contentReport.userId} IS NOT NULL`
    : undefined;
  const where = and(
    eq(contentReport.status, options.status),
    targetCondition,
  );
  const rows = await db
    .select({
      id: contentReport.id,
      reason: contentReport.reason,
      reasonCode: contentReport.reasonCode,
      status: contentReport.status,
      createdAt: contentReport.createdAt,
      reporter: {
        id: appUser.id,
        username: appUser.username,
        displayName: appUser.displayName,
      },
      comment: {
        id: comment.id,
        body: comment.body,
        moderationStatus: comment.moderationStatus,
      },
      review: {
        id: review.id,
        title: review.title,
        body: review.body,
        moderationStatus: review.moderationStatus,
      },
      user: {
        id: reportedUser.id,
        username: reportedUser.username,
        displayName: reportedUser.displayName,
      },
      // Concierto compartido reportado (openspec: add-shared-concerts-phase2).
      concert: {
        id: concert.id,
        name: concert.name,
        eventDate: concert.eventDate,
        status: concert.status,
        source: concert.source,
      },
      listenLink,
      tournamentTitle: sql<string | null>`COALESCE(${league.title}, ${liveTournament.title}, ${userList.title})`,
    })
    .from(contentReport)
    .innerJoin(appUser, eq(appUser.id, contentReport.reporterId))
    .leftJoin(comment, eq(comment.id, contentReport.commentId))
    .leftJoin(review, eq(review.id, contentReport.reviewId))
    .leftJoin(reportedUser, eq(reportedUser.id, contentReport.userId))
    .leftJoin(concert, eq(concert.id, contentReport.concertId))
    .leftJoin(listenLink, eq(listenLink.id, contentReport.listenLinkId))
    .leftJoin(league, eq(league.id, listenLink.leagueId))
    .leftJoin(liveTournament, eq(liveTournament.id, listenLink.liveTournamentId))
    .leftJoin(tournament, eq(tournament.id, listenLink.tournamentId))
    .leftJoin(userList, eq(userList.id, tournament.originListId))
    .where(where)
    .orderBy(desc(contentReport.createdAt), desc(contentReport.id))
    .limit(options.pageSize + 1)
    .offset((options.page - 1) * options.pageSize);

  const hasNext = rows.length > options.pageSize;
  const shown = rows.slice(0, options.pageSize);
  const listenLinks = await describeListenLinks(shown.flatMap((row) => (row.listenLink ? [row.listenLink] : [])));
  return {
    reports: shown.map(({ tournamentTitle, listenLink: link, ...row }) => ({
      ...row,
      listenLink: link ? { ...listenLinks.get(link.id)!, tournament: { title: tournamentTitle, href: listenContainerHref(link) } } : null,
      reasonCode: row.reasonCode as "did_not_happen" | "duplicate" | "wrong_data" | null,
      targetType: row.comment?.id ? "comment" : row.review?.id ? "review" : row.concert?.id ? "concert" : link ? "listen-link" : "user",
      createdAt: row.createdAt.toISOString(),
    })),
    status: options.status,
    page: options.page,
    pageSize: options.pageSize,
    hasNext,
  };
}

function listenContainerHref(link: ListenLinkRow): string {
  if (link.leagueId) return `/leagues/${link.leagueId}`;
  return link.liveTournamentId ? `/live/${link.liveTournamentId}` : `/tournaments/${link.tournamentId}`;
}

/** Enlaces «Escuchar» reportados con el nombre de su participante: una consulta por tipo de entidad. */
async function describeListenLinks(links: ListenLinkRow[]) {
  const typeOf = (link: ListenLinkRow): DuelEntityType => (link.artistId ? "artist" : link.releaseGroupId ? "release-group" : "recording");
  const types = [...new Set(links.map(typeOf))];
  const resolved = await Promise.all(types.map((type) => resolveSides(type, links.filter((link) => typeOf(link) === type).map((link) => link.ref!))));
  const sides = new Map(resolved.flatMap((map) => [...map]));
  return new Map(
    links.map((link) => {
      const side = sides.get(link.ref!);
      return [
        link.id,
        { id: link.id, url: listenUrl(link), hidden: link.hiddenAt !== null, replaced: link.removedAt !== null, targetName: side?.name ?? "", targetArtistName: side?.artistName ?? null },
      ];
    }),
  );
}

export async function listSocialRestrictions(userId?: string) {
  const rows = await db
    .select({
      id: userRestriction.id,
      userId: userRestriction.userId,
      scope: userRestriction.scope,
      startsAt: userRestriction.startsAt,
      expiresAt: userRestriction.expiresAt,
      reason: userRestriction.reason,
      revokedAt: userRestriction.revokedAt,
      createdAt: userRestriction.createdAt,
      user: { username: appUser.username, displayName: appUser.displayName },
    })
    .from(userRestriction)
    .innerJoin(appUser, eq(appUser.id, userRestriction.userId))
    .where(userId ? eq(userRestriction.userId, userId) : undefined)
    .orderBy(desc(userRestriction.createdAt));

  return rows.map((row) => ({
    ...row,
    startsAt: row.startsAt.toISOString(),
    expiresAt: row.expiresAt?.toISOString() ?? null,
    revokedAt: row.revokedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
  }));
}