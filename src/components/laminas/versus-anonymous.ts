import { browserStorage, readAnonymousPlay, readAnonymousTie } from "@/lib/brackets/anonymous-play";
import { versusState, type VersusChoice } from "@/lib/brackets/versus";

/** Lo elegido por quien jugó sin sesión, si terminó; se lee del navegador (openspec: add-versus-albums, D9). */
export function versusSongsFinished(tournamentId: string, songIds: string[]): VersusChoice[] | null {
  const storage = browserStorage();
  if (!storage) return null;
  const state = versusState(songIds, readAnonymousPlay(storage, tournamentId, songIds), readAnonymousTie(storage, tournamentId));
  return state.finished ? state.choices : null;
}
