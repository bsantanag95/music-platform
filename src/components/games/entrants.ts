import type { TargetCandidate } from "@/components/quick-actions/use-target-search";
import type { GameEntrant } from "@/lib/api/schemas/games";
import { duelSideColor, nameInitials, type DuelEntityType } from "@/lib/duels";

/** Un participante en las altas de juegos. `resolved`: ya llegaron su imagen y su nota. */
export interface Entrant {
  id: string;
  title: string;
  /** Lo que lo distingue de otro con el mismo nombre. */
  subtitle: string | null;
  face: GameEntrant["face"];
  score: GameEntrant["score"];
  resolved: boolean;
}

export const PICKER: Record<DuelEntityType, "artist" | "album" | "song"> = { artist: "artist", "release-group": "album", recording: "song" };

/** Sin imagen todavía: sus iniciales sobre su color, como en el juego. */
export function plainFace(id: string, title: string, imageUrl: string | null = null): Entrant["face"] {
  return { imageUrl, imageCredit: null, imageKind: "cover", initials: nameInitials(title), color: duelSideColor(id) };
}

export function fromCandidate(candidate: TargetCandidate): Entrant {
  const subtitle = [candidate.subtitle, candidate.context?.albumTitle, candidate.year].filter(Boolean).join(" · ") || null;
  return { id: candidate.id, title: candidate.title, subtitle, face: plainFace(candidate.id, candidate.title, candidate.coverThumbUrl), score: null, resolved: false };
}

export function fromDetails(details: GameEntrant): Entrant {
  return { id: details.id, title: details.title, subtitle: details.artistName, face: details.face, score: details.score, resolved: true };
}

/** Suma la imagen y la nota que ya llegaron; el nombre y lo que lo distingue no cambian. */
export function withDetails(entrant: Entrant, details: GameEntrant | undefined): Entrant {
  if (entrant.resolved || !details) return entrant;
  return { ...entrant, face: details.face.imageUrl ? details.face : entrant.face, score: details.score, resolved: true };
}
