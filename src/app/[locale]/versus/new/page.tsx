import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { GameCreateShell } from "@/components/games/GameCreateShell";
import { VersusCreateForm, type PresetAlbum } from "@/components/games/VersusCreateForm";
import { withClientMessages } from "@/i18n/client-messages";
import { isValidUuid } from "@/lib/validation";
import { requirePageUser } from "@/services/auth/page-auth";
import { getDuelCandidate } from "@/services/duels/duels";

// Alta de «Canción por canción» (openspec: add-versus-albums, spec versus-duels). `?a=<disco>&b=<disco>` los trae puestos desde «Enfrentar con…»
// de una ficha; uno que no existe o repetido se ignora y se elige a mano.

interface NewVersusPageProps {
  searchParams: Promise<{ a?: string | string[]; b?: string | string[] }>;
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("duels.gameForm.titles");
  return { title: t("versus"), robots: { index: false } };
}

async function presetAlbum(id: string | string[] | undefined): Promise<PresetAlbum | null> {
  if (typeof id !== "string" || !isValidUuid(id)) return null;
  const album = await getDuelCandidate("release-group", id.toLowerCase());
  return album && { id: album.id, name: album.name, artistName: album.artistName };
}

async function NewVersusPage({ searchParams }: NewVersusPageProps) {
  await requirePageUser();
  const query = await searchParams;
  const [a, b] = await Promise.all([presetAlbum(query.a), presetAlbum(query.b)]);
  return (
    <GameCreateShell kind="versus">
      <VersusCreateForm preset={{ a, b: b?.id === a?.id ? null : b }} />
    </GameCreateShell>
  );
}

export default withClientMessages("versus/new/page", NewVersusPage);
