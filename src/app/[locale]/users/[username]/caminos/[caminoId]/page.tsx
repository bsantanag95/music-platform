import { rethrowUnexpected } from "@/lib/api/expected-error";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import { resolveSession } from "@/services/auth/sessions";
import { getProfileByUsername } from "@/services/social/profiles";
import { audiencesForProfile } from "@/services/social/visibility";
import { getUserCaminoDetail } from "@/services/camino/camino";
import { savedStateFor } from "@/services/lists/saved-lists";
import { listenedReleaseGroupIds } from "@/services/journeys/progress";
import { isValidUuid } from "@/lib/validation";
import { redirectIfRenamed } from "@/services/profiles/renamed-redirect";
import { buildShareMetadata } from "@/services/share/metadata";
import { CaminoReadView } from "@/components/camino/CaminoReadView";
import { ShareAction } from "@/components/share/ShareAction";
import { ApiError } from "@/lib/api/errors";
import { withClientMessages } from "@/i18n/client-messages";

interface PageProps {
  params: Promise<{ username: string; caminoId: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { caminoId } = await params;
  return isValidUuid(caminoId) ? buildShareMetadata("camino", caminoId, await getLocale(), { withTitle: true }) : {};
}

// Lectura de un Camino ajeno visible (openspec: add-camino). Ruta propia,
// separada de `/users/[username]/lists/[listId]`: un Camino no vive detrás
// de los endpoints de `lists` (Requirement "Exclusión de toda superficie
// que lea listas genéricamente" de la capability `camino`).
async function UserCaminoDetailPage({ params }: PageProps) {
  const { username, caminoId } = await params;
  if (!isValidUuid(caminoId)) notFound();

  const session = await resolveSession();
  const viewerId = session?.user.id ?? null;

  let profile;
  try {
    profile = await getProfileByUsername(username, viewerId);
  } catch (error) {
    rethrowUnexpected(error);
    await redirectIfRenamed(username, `/caminos/${caminoId}`);
    notFound();
  }

  if (profile.relation === "self") {
    redirect(`/${await getLocale()}/me/caminos/${caminoId}`);
  }

  const audiences = audiencesForProfile(profile);

  let camino;
  try {
    camino = await getUserCaminoDetail(caminoId, profile.id, audiences);
  } catch (error) {
    if (error instanceof ApiError && error.code === "CAMINO_NOT_FOUND") notFound();
    throw error;
  }

  const savedState = viewerId ? (await savedStateFor(viewerId, [caminoId])).get(caminoId) : undefined;
  const tracking = savedState?.tracking ?? false;
  const trackingListenedIds =
    viewerId && tracking
      ? [...(await listenedReleaseGroupIds(viewerId, camino.albums.map((a) => a.id)))]
      : [];

  return (
    <main className="flex min-h-screen flex-col items-center gap-6 px-4 py-12">
      <ShareAction kind="camino" refId={caminoId} wrapperClassName="flex w-full max-w-3xl justify-end" />
      <CaminoReadView
        camino={camino}
        owner={{ username: profile.username, displayName: profile.displayName }}
        tracking={tracking}
        trackingListenedIds={trackingListenedIds}
        canTrack={Boolean(viewerId)}
      />
    </main>
  );
}

export default withClientMessages("users/[username]/caminos/[caminoId]/page", UserCaminoDetailPage);
