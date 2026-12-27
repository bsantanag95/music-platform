import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { GameCreateShell } from "@/components/games/GameCreateShell";
import { VersusCreateForm, type PresetSide } from "@/components/games/VersusCreateForm";
import { withClientMessages } from "@/i18n/client-messages";
import { VERSUS_MODES, versusSideType, type VersusMode } from "@/lib/brackets/versus";
import { isValidUuid } from "@/lib/validation";
import { requirePageUser } from "@/services/auth/page-auth";
import { getDuelCandidate } from "@/services/duels/duels";

// Alta de «Canción por canción» (openspec: add-versus-albums y add-versus-artists, spec versus-duels). `?a=&b=` trae puestos los dos discos, o los dos artistas con
// `?mode=artistSongs|artistAlbums`, desde «Enfrentar con…» de una ficha; uno que no existe o repetido se ignora y se elige a mano.

interface NewVersusPageProps {
  searchParams: Promise<{ mode?: string | string[]; a?: string | string[]; b?: string | string[] }>;
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("duels.gameForm.titles");
  return { title: t("versus"), robots: { index: false } };
}

async function presetSide(mode: VersusMode, id: string | string[] | undefined): Promise<PresetSide | null> {
  if (typeof id !== "string" || !isValidUuid(id)) return null;
  const side = await getDuelCandidate(versusSideType(mode), id.toLowerCase());
  return side && { id: side.id, name: side.name, artistName: side.artistName };
}

async function NewVersusPage({ searchParams }: NewVersusPageProps) {
  await requirePageUser();
  const query = await searchParams;
  const mode = VERSUS_MODES.find((value) => value === query.mode) ?? "albumSongs";
  const [a, b] = await Promise.all([presetSide(mode, query.a), presetSide(mode, query.b)]);
  return (
    <GameCreateShell kind="versus">
      <VersusCreateForm mode={mode} preset={{ a, b: b?.id === a?.id ? null : b }} />
    </GameCreateShell>
  );
}

export default withClientMessages("versus/new/page", NewVersusPage);
