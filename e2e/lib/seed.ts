// Siembra y limpieza de los datos de los E2E, directo con los servicios de la app (sin red: el catálogo es
// sintético y queda marcado como ya sincronizado para que ninguna página intente pedirle nada a MusicBrainz).

import {
  ALBUM_TITLE,
  ARTIST_NAME,
  CROSS_ALBUMS_PER_SOUND,
  CROSS_SEED,
  GROUP_ARTISTS,
  GROUPS_BRACKET_TITLE,
  IDS,
  LIST_TITLE,
  RIVAL_ALBUM,
  RIVAL_BRACKET_TITLE,
  RIVAL_TIER_TITLE,
  TRACK_TITLES,
  USER,
  groupArtistMbid,
} from "./fixtures";

export async function cleanupE2eData(): Promise<void> {
  const { db } = await import("../../src/db");
  const schema = await import("../../src/db/schema");
  const { inArray, like, or, sql } = await import("drizzle-orm");

  // Los usuarios primero: su borrado en cascada limpia valoraciones, listas, escuchas y marcas.
  await db.delete(schema.appUser).where(inArray(schema.appUser.username, [USER.username, USER.otherUsername, USER.guestUsername, USER.a11yUsername]));
  // Los duelos entre canciones sembradas (F6) y los partidos de las ligas de artistas sembrados (F11) impiden borrarlos: fuera antes,
  // con sus comentarios. Las ligas primero (sus partidos referencian los duelos con RESTRICT).
  const recordings = db.select({ id: schema.recording.id }).from(schema.recording).where(like(sql`${schema.recording.mbid}::text`, "e2e00000-%"));
  const artists = db.select({ id: schema.artist.id }).from(schema.artist).where(like(sql`${schema.artist.mbid}::text`, "e2e00000-%"));
  // El recorrido de accesibilidad arma además una liga y un cuadro con los discos sembrados.
  const releaseGroups = db.select({ id: schema.releaseGroup.id }).from(schema.releaseGroup).where(like(sql`${schema.releaseGroup.mbid}::text`, "e2e00000-%"));
  await db
    .delete(schema.league)
    .where(
      inArray(
        schema.league.id,
        db
          .select({ id: schema.leagueSeason.leagueId })
          .from(schema.leagueSeason)
          .innerJoin(schema.leagueEntry, sql`${schema.leagueEntry.seasonId} = ${schema.leagueSeason.id}`)
          .where(or(inArray(schema.leagueEntry.artistId, artists), inArray(schema.leagueEntry.releaseGroupId, releaseGroups))),
      ),
    );
  // Los torneos en vivo (F12, y los «Canción por canción» en vivo de F16), igual que las ligas: sus cruces referencian los duelos con RESTRICT.
  await db
    .delete(schema.liveTournament)
    .where(
      inArray(
        schema.liveTournament.id,
        db.select({ id: schema.liveEntry.tournamentId }).from(schema.liveEntry).where(or(inArray(schema.liveEntry.artistId, artists), inArray(schema.liveEntry.recordingId, recordings))),
      ),
    );
  const ofSeed = or(
    inArray(schema.duel.aRecordingId, recordings),
    inArray(schema.duel.bRecordingId, recordings),
    inArray(schema.duel.aArtistId, artists),
    inArray(schema.duel.bArtistId, artists),
    inArray(schema.duel.aReleaseGroupId, releaseGroups),
    inArray(schema.duel.bReleaseGroupId, releaseGroups),
  );
  await db.delete(schema.comment).where(inArray(schema.comment.duelId, db.select({ id: schema.duel.id }).from(schema.duel).where(ofSeed)));
  await db.delete(schema.duel).where(ofSeed);
  // Los torneos de los cuadros sembrados (F8, F10) sobreviven a sus cuadros y referencian canciones y artistas con RESTRICT.
  await db
    .delete(schema.tournament)
    .where(
      inArray(
        schema.tournament.id,
        db
          .select({ id: schema.tournamentEntry.tournamentId })
          .from(schema.tournamentEntry)
          .where(or(inArray(schema.tournamentEntry.recordingId, recordings), inArray(schema.tournamentEntry.artistId, artists), inArray(schema.tournamentEntry.releaseGroupId, releaseGroups))),
      ),
    );
  await db.delete(schema.releaseGroup).where(like(sql`${schema.releaseGroup.mbid}::text`, "e2e00000-%"));
  // Los géneros del cruce (F17), después de los discos que los llevan (RESTRICT).
  await db.delete(schema.genre).where(like(sql`${schema.genre.mbid}::text`, "e2e00000-%"));
  await db.delete(schema.recording).where(like(sql`${schema.recording.mbid}::text`, "e2e00000-%"));
  await db.delete(schema.artist).where(like(sql`${schema.artist.mbid}::text`, "e2e00000-%"));
}

export interface SeededData {
  userId: string;
  releaseGroupId: string;
  artistId: string;
  /** Cuadro público de la otra persona, para «Arma la tuya» (F8). */
  rivalBracketId: string;
  rivalTournamentId: string;
  a11y: { artistId: string; albumId: string; recordingId: string; duelId: string; albumIds: string[] };
}

export async function seedE2eData(): Promise<SeededData> {
  const { db } = await import("../../src/db");
  const schema = await import("../../src/db/schema");
  const { eq } = await import("drizzle-orm");
  const { registerUser } = await import("../../src/services/auth/users");
  const { createList } = await import("../../src/services/lists/lists");
  const { createBracket, setBracketPicks, updateBracket } = await import("../../src/services/laminas/brackets");
  const { createDuel } = await import("../../src/services/duels/duels");

  await cleanupE2eData();

  const now = new Date();
  const [artist] = await db
    .insert(schema.artist)
    .values({
      mbid: IDS.artist,
      type: "group",
      name: ARTIST_NAME,
      discographySyncedAt: now,
      discographyCompleteAt: now,
      discographyCheckedAt: now,
      membershipsSyncedAt: now,
      lineupSyncedAt: now,
      profileSyncedAt: now,
      wikimediaSyncedAt: now,
      concertsSyncedAt: now,
    })
    .returning();
  if (!artist) throw new Error("No se pudo crear el artista de prueba");

  const [releaseGroup] = await db
    .insert(schema.releaseGroup)
    .values({
      mbid: IDS.releaseGroup,
      title: ALBUM_TITLE,
      category: "studio",
      primaryType: "Album",
      secondaryTypes: [],
      firstReleaseDate: "2020-05-17",
      firstReleaseYear: 2020,
      editionsSyncedAt: now,
      genresSyncedAt: now,
      coverCheckedAt: now,
    })
    .returning();
  if (!releaseGroup) throw new Error("No se pudo crear el álbum de prueba");
  await db.insert(schema.credit).values({ artistId: artist.id, releaseGroupId: releaseGroup.id, position: 0, role: "primary" });

  const [release] = await db
    .insert(schema.release)
    .values({
      mbid: IDS.release,
      releaseGroupId: releaseGroup.id,
      releaseDate: "2020-05-17",
      isRepresentative: true,
      creditsSyncedAt: now,
      personnelSyncedAt: now,
      worksSyncedAt: now,
    })
    .returning();
  if (!release) throw new Error("No se pudo crear la edición de prueba");

  const recordingIds: string[] = [];
  for (const [i, title] of TRACK_TITLES.entries()) {
    const [recording] = await db
      .insert(schema.recording)
      .values({ mbid: IDS.recording(i + 1), title, durationSec: 180 + i * 7 })
      .returning();
    if (!recording) throw new Error(`No se pudo crear la grabación ${title}`);
    recordingIds.push(recording.id);
    await db.insert(schema.track).values({ releaseId: release.id, recordingId: recording.id, discNumber: 1, position: i + 1 });
    await db.insert(schema.credit).values({ artistId: artist.id, recordingId: recording.id, position: 0, role: "primary" });
  }

  // F16: el disco rival, con su intro.
  const synced = { discographySyncedAt: now, discographyCompleteAt: now, discographyCheckedAt: now, membershipsSyncedAt: now, lineupSyncedAt: now, profileSyncedAt: now, wikimediaSyncedAt: now, concertsSyncedAt: now };
  const [rivalArtist] = await db.insert(schema.artist).values({ mbid: RIVAL_ALBUM.artistMbid, type: "person", name: RIVAL_ALBUM.artist, ...synced }).returning();
  const [rivalAlbum] = await db
    .insert(schema.releaseGroup)
    .values({ mbid: RIVAL_ALBUM.releaseGroupMbid, title: RIVAL_ALBUM.title, category: "studio", primaryType: "Album", secondaryTypes: [], firstReleaseDate: "2021-03-01", firstReleaseYear: 2021, editionsSyncedAt: now, genresSyncedAt: now, coverCheckedAt: now })
    .returning();
  if (!rivalArtist || !rivalAlbum) throw new Error("No se pudo crear el disco rival de prueba");
  await db.insert(schema.credit).values({ artistId: rivalArtist.id, releaseGroupId: rivalAlbum.id, position: 0, role: "primary" });
  const [rivalRelease] = await db
    .insert(schema.release)
    .values({ mbid: RIVAL_ALBUM.releaseMbid, releaseGroupId: rivalAlbum.id, releaseDate: "2021-03-01", isRepresentative: true, creditsSyncedAt: now, personnelSyncedAt: now, worksSyncedAt: now })
    .returning();
  const rivalRecordingIds: string[] = [];
  for (const [i, title] of RIVAL_ALBUM.tracks.entries()) {
    const [recording] = await db.insert(schema.recording).values({ mbid: RIVAL_ALBUM.recordingMbid(i + 1), title, durationSec: i === 0 ? 40 : 200 }).returning();
    rivalRecordingIds.push(recording!.id);
    await db.insert(schema.track).values({ releaseId: rivalRelease!.id, recordingId: recording!.id, discNumber: 1, position: i + 1 });
    await db.insert(schema.credit).values({ artistId: rivalArtist.id, recordingId: recording!.id, position: 0, role: "primary" });
  }

  // F17: discos con carátula (local: ningún test sale a internet) y género para el cruce de Explorar.
  const crossAlbumIds: string[] = [];
  for (const cross of CROSS_SEED) {
    const [genre] = await db.insert(schema.genre).values({ mbid: cross.genreMbid, slug: cross.slug, name: cross.slug.replaceAll("-", " ") }).returning({ id: schema.genre.id });
    await db.insert(schema.genreFamilyMember).values({ genreId: genre!.id, familyKey: cross.family });
    for (let n = 1; n <= CROSS_ALBUMS_PER_SOUND; n++) {
      const [author] = await db.insert(schema.artist).values({ mbid: cross.artistMbid(n), type: "person", name: `Autora ${cross.family} E2E ${n}`, ...synced }).returning({ id: schema.artist.id });
      const [album] = await db
        .insert(schema.releaseGroup)
        .values({ mbid: cross.albumMbid(n), title: `Disco ${cross.family} E2E ${n}`, category: "studio", primaryType: "Album", secondaryTypes: [], firstReleaseDate: `195${n}-01-01`, firstReleaseYear: 1950 + n, coverThumbUrl: "/hero/wall.webp", editionsSyncedAt: now, genresSyncedAt: now, coverCheckedAt: now })
        .returning({ id: schema.releaseGroup.id });
      crossAlbumIds.push(album!.id);
      await db.insert(schema.credit).values({ artistId: author!.id, releaseGroupId: album!.id, position: 0, role: "primary" });
      await db.insert(schema.releaseGroupGenreSeed).values({ releaseGroupId: album!.id, genreId: genre!.id, position: 0 });
      await db.insert(schema.release).values({ mbid: cross.albumMbid(0x100 + n), releaseGroupId: album!.id, releaseDate: `195${n}-01-01`, isRepresentative: true, creditsSyncedAt: now, personnelSyncedAt: now, worksSyncedAt: now });
    }
  }

  // Usuarios: el de las pruebas y una persona pública para el flujo de perfil de terceros.
  const user = await registerUser({ username: USER.username, email: USER.email, password: USER.password });
  const other = await registerUser({ username: USER.otherUsername, email: USER.otherEmail, password: USER.password });
  // F14: alguien que juega sin sesión y después entra a guardar.
  const guest = await registerUser({ username: USER.guestUsername, email: USER.guestEmail, password: USER.password });
  const accessible = await registerUser({ username: USER.a11yUsername, email: USER.a11yEmail, password: USER.password });
  if (!user || !other || !guest || !accessible) throw new Error("No se pudieron crear los usuarios de prueba");
  // Sin onboarding pendiente: de lo contrario el login redirige a /welcome y ensucia los flujos.
  // Con 60 días de antigüedad: crear un torneo en vivo pide 30 (F12).
  const createdAt = new Date(now.getTime() - 60 * 24 * 60 * 60_000);
  for (const id of [user.id, other.id, guest.id, accessible.id]) {
    await db.update(schema.appUser).set({ onboardedAt: now, createdAt }).where(eq(schema.appUser.id, id));
  }

  // Con todos los roles: el recorrido de accesibilidad también abre administración, curaduría y moderación.
  await db.insert(schema.userRole).values((["admin", "moderator", "editorial_curator"] as const).map((role) => ({ userId: accessible.id, role })));

  await createList({ theme: "recommendations", ownerId: user.id, entityType: "release-group", title: LIST_TITLE });

  // F8: la otra persona publica un cuadro jugado a mano con las cuatro canciones; el usuario de prueba juega el mismo torneo.
  const rival = await createBracket(other.id, { title: RIVAL_BRACKET_TITLE, entityType: "recording", size: 4, source: { type: "picked", targetIds: recordingIds } });
  const [s1, , s3] = rival.items.map((item) => item.id) as [string, string, string, string];
  await setBracketPicks(rival.id, other.id, [
    { round: 1, slot: 0, winner: s1 },
    { round: 1, slot: 1, winner: s3 },
    { round: 2, slot: 0, winner: s3 },
  ]);
  await updateBracket(rival.id, other.id, { audience: "public" });

  // F9: una tier list pública de la otra persona, con dos canciones ubicadas.
  const [rivalTier] = await db
    .insert(schema.userList)
    .values({ ownerId: other.id, entityType: "recording", title: RIVAL_TIER_TITLE, audience: "public", kind: "tier", tierLabels: ["S", "A", "B", "C", "D", "E", "F"], theme: "personal_ranking" })
    .returning();
  if (!rivalTier) throw new Error("No se pudo crear la tier list de prueba");
  await db.insert(schema.userListItem).values(recordingIds.slice(0, 2).map((recordingId, i) => ({ listId: rivalTier.id, recordingId, position: i + 1, tier: i })));

  // F9: un duelo entre la tercera y la cuarta canción con el voto de la otra persona, para Torneos e Inicio. F6 usa la primera y
  // la segunda: no chocan.
  const [, , third, fourth] = recordingIds as [string, string, string, string];
  const playDuel = await createDuel(other.id, { entityType: "recording", first: third, second: fourth });
  await db.insert(schema.duelVote).values({ duelId: playDuel.id, userId: other.id, side: "a" });

  // F10: un cuadro de grupos de ocho artistas, privado y sin elecciones, para jugarlo en el editor.
  const soloists = await db
    .insert(schema.artist)
    .values(GROUP_ARTISTS.map((name, index) => ({ mbid: groupArtistMbid(index + 1), type: "person", name })))
    .returning({ id: schema.artist.id });
  // F13: el primero toca la guitarra en la banda sembrada, así hay al menos una sugerencia también en una base vacía.
  const [lineup] = await db.insert(schema.membership).values({ personId: soloists[0]!.id, groupId: artist.id }).returning({ id: schema.membership.id });
  await db.insert(schema.membershipPeriod).values({ membershipId: lineup!.id, instruments: ["guitar"] });
  await createBracket(user.id, {
    title: GROUPS_BRACKET_TITLE,
    entityType: "artist",
    size: 8,
    layout: "groups",
    source: { type: "picked", targetIds: soloists.map((row) => row.id) },
  });

  return {
    userId: user.id,
    releaseGroupId: releaseGroup.id,
    artistId: artist.id,
    rivalBracketId: rival.id,
    rivalTournamentId: rival.tournamentId,
    a11y: { artistId: rivalArtist.id, albumId: rivalAlbum.id, recordingId: rivalRecordingIds[1]!, duelId: playDuel.id, albumIds: crossAlbumIds },
  };
}
