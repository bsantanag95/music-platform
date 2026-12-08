import { cache } from "react";
import { resolveImageUrl } from "@/services/storage/avatar-urls";

/**
 * Foto de perfil de quien tiene la sesión, una vez por petición: la usan el menú del Header (layout raíz) y el formulario de
 * comentarios de artista, álbum y canción (openspec: redesign-comment-box-phase2, D4).
 */
export const getSessionAvatarUrl = cache((avatarImageId: string | null | undefined): Promise<string | null> => resolveImageUrl(avatarImageId));

/** Quien escribe un comentario, tal como lo muestra el formulario. */
export interface CommentViewer {
  username: string;
  name: string | null;
  avatarUrl: string | null;
}

/** Datos del formulario de comentarios para la sesión, o `undefined` sin sesión. */
export async function loadCommentViewer(
  user: { username: string; displayName: string | null; avatarImageId: string | null } | null | undefined,
): Promise<CommentViewer | undefined> {
  if (!user) return undefined;
  return { username: user.username, name: user.displayName, avatarUrl: await getSessionAvatarUrl(user.avatarImageId) };
}
