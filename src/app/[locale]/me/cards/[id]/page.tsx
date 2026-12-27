import type { Metadata } from "next";
import { cache } from "react";
import { notFound } from "next/navigation";
import { BracketWorkspace } from "@/components/laminas/BracketWorkspace";
import { VersusWorkspace } from "@/components/laminas/VersusWorkspace";
import { WinnerStaysWorkspace } from "@/components/laminas/WinnerStaysWorkspace";
import { LaminaEditor } from "@/components/laminas/LaminaEditor";
import { TierListEditor } from "@/components/laminas/TierListEditor";
import { SourceAttribution } from "@/components/layout/SourceAttribution";
import { withClientMessages } from "@/i18n/client-messages";
import { ApiError } from "@/lib/api/errors";
import { isValidUuid } from "@/lib/validation";
import { requirePageUser } from "@/services/auth/page-auth";
import { CURATOR_USERNAME } from "@/services/discovery/constants";
import { getOwnedBracket } from "@/services/laminas/brackets";
import { actingBracketOwner } from "@/services/laminas/official";
import { getOwnedLamina, ownedLaminaKind } from "@/services/laminas/laminas";
import { getOwnedTierList } from "@/services/laminas/tiers";
import { communityCrossings } from "@/services/tournaments/tournaments";

// Una Lámina propia de cualquier tipo: el Top N, la tier list y el cuadro tienen cada uno su editor. Un admin abre los torneos
// oficiales (de la cuenta curadora) como si fueran suyos (add-official-tournaments). Una vez por petición: la usan el título y la página.
const loadOwnedLamina = cache(async (id: string) => {
  if (!isValidUuid(id)) notFound();
  const user = await requirePageUser();
  const owner = await actingBracketOwner(user.id, id);
  const loaded = await ownedLaminaKind(id, owner)
    .then(async (kind) =>
      kind === "tier"
        ? ({ kind, tierList: await getOwnedTierList(id, owner) } as const)
        : kind === "bracket"
          ? ({ kind, bracket: await getOwnedBracket(id, owner) } as const)
          : ({ kind, lamina: await getOwnedLamina(id, owner) } as const),
    )
    .catch((error: unknown) => {
      if (error instanceof ApiError) return null;
      throw error;
    });
  if (!loaded) notFound();
  return { user, loaded };
});

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { loaded } = await loadOwnedLamina((await params).id);
  const title = loaded.kind === "tier" ? loaded.tierList.title : loaded.kind === "bracket" ? loaded.bracket.title : loaded.lamina.title;
  return { title };
}

async function LaminaEditorPage({ params }: { params: Promise<{ id: string }> }) {
  const { user, loaded } = await loadOwnedLamina((await params).id);

  // El cuadro necesita el ancho de la página: con 16 participantes tiene siete columnas.
  if (loaded.kind === "bracket") {
    const { bracket } = loaded;
    const Workspace = bracket.layout === "winner_stays" ? WinnerStaysWorkspace : BracketWorkspace;
    const own = { initial: bracket, ownerUsername: bracket.official ? CURATOR_USERNAME : user.username, attribution: <SourceAttribution /> };
    return (
      <main className="mx-auto min-h-screen w-full max-w-[84rem] px-4 py-8 sm:py-10">
        {bracket.versus ? <VersusWorkspace {...own} community={await communityCrossings(bracket.tournamentId)} /> : <Workspace {...own} />}
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-3xl flex-col gap-6 px-4 py-12">
      {loaded.kind === "tier" ? (
        <TierListEditor initial={loaded.tierList} ownerUsername={user.username} />
      ) : (
        <LaminaEditor initial={loaded.lamina} ownerUsername={user.username} />
      )}
    </main>
  );
}

export default withClientMessages("me/cards/[id]/page", LaminaEditorPage);
