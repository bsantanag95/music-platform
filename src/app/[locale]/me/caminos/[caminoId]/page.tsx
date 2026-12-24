import type { Metadata } from "next";
import { cache } from "react";
import { notFound } from "next/navigation";
import { requirePageUser } from "@/services/auth/page-auth";
import { getOwnedCamino } from "@/services/camino/camino";
import { ApiError } from "@/lib/api/errors";
import { isValidUuid } from "@/lib/validation";
import { CaminoManager } from "@/components/camino/CaminoManager";
import { ShareAction } from "@/components/share/ShareAction";
import { withClientMessages } from "@/i18n/client-messages";

// Una vez por petición: la usan el título y la página.
const loadOwnedCamino = cache(async (caminoId: string) => {
  if (!isValidUuid(caminoId)) notFound();
  const user = await requirePageUser();
  try {
    return await getOwnedCamino(caminoId, user.id);
  } catch (error) {
    if (error instanceof ApiError && error.code === "CAMINO_NOT_FOUND") notFound();
    throw error;
  }
});

export async function generateMetadata({ params }: { params: Promise<{ caminoId: string }> }): Promise<Metadata> {
  const camino = await loadOwnedCamino((await params).caminoId);
  return { title: camino.title };
}

async function CaminoDetailPage({
  params,
}: {
  params: Promise<{ caminoId: string }>;
}) {
  const { caminoId } = await params;
  const camino = await loadOwnedCamino(caminoId);
  return (
    <main className="flex min-h-screen flex-col items-center gap-6 px-4 py-12">
      <ShareAction kind="camino" refId={caminoId} wrapperClassName="flex w-full max-w-3xl justify-end" />
      <CaminoManager initial={camino} />
    </main>
  );
}

export default withClientMessages("me/caminos/[caminoId]/page", CaminoDetailPage);
