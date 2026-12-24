"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { createTierList } from "@/lib/api/laminas";
import type { BracketDetail } from "@/lib/api/schemas/laminas";
import { TIER_LIST_MAX_ITEMS } from "@/lib/laminas/tiers";

// «Ordénalos en una tier list» al completar un cuadro (openspec: split-play-hub-phase3, spec bracket-laminas, design D7): los mismos
// participantes, cada uno en el nivel de la nota de su dueño. El resultado del cuadro no decide niveles. Uno de 64 no entra en una, así que no
// lo ofrece. Desde add-tier-list-kinds un cuadro de artistas arma una tier list de artistas, y uno de músicos, una de músicos del mismo
// instrumento (sin nota: todos a la bandeja).

export function TierFromBracketButton({ bracket }: { bracket: BracketDetail }) {
  const t = useTranslations("laminas.bracket");
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const { entityType, instrument } = bracket;
  if (bracket.items.length > TIER_LIST_MAX_ITEMS) return null;

  async function build(type: "release-group" | "recording" | "artist") {
    setPending(true);
    setFailed(false);
    try {
      const created = await createTierList({
        title: bracket.title,
        entityType: type,
        instrument: type === "artist" ? instrument : null,
        source: { type: "picked", targetIds: bracket.items.map((item) => item.target.id) },
      });
      router.push(`/me/cards/${created.id}`);
    } catch {
      setFailed(true);
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col items-start gap-1">
      <button
        type="button"
        disabled={pending}
        onClick={() => void build(entityType)}
        className="inline-flex min-h-10 items-center rounded border border-ink-border px-4 font-display text-sm text-paper transition-colors hover:border-amber hover:text-amber disabled:opacity-50 [@media(pointer:coarse)]:min-h-11"
      >
        {pending ? t("toTierPending") : t("toTier")}
      </button>
      {failed ? (
        <p role="alert" className="font-data text-xs text-danger">
          {t("toTierFailed")}
        </p>
      ) : null}
    </div>
  );
}
