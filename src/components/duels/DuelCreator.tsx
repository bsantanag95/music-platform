"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { ApiError } from "@/lib/api/client";
import { createDuel } from "@/lib/api/duels";
import type { DuelEntityType } from "@/lib/duels";
import { DuelEntitySearch } from "./DuelEntitySearch";

// Creación de un duelo (openspec: add-tournaments-phase1, spec duel-page): un lado fijado y un buscador del mismo tipo para el otro.

export function DuelCreator({ entityType, fixedId }: { entityType: DuelEntityType; fixedId: string }) {
  const t = useTranslations("duels.create");
  const tErrors = useTranslations("errors");
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function choose(otherId: string) {
    if (otherId === fixedId) {
      setError(t("sameEntity"));
      return;
    }
    setPending(true);
    setError(null);
    try {
      const { id } = await createDuel({ entityType, first: fixedId, second: otherId });
      router.push(`/duels/${id}`);
    } catch (caught) {
      setError(tErrors(`${caught instanceof ApiError ? caught.code : "INTERNAL_ERROR"}.description`));
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <DuelEntitySearch entityType={entityType} onPick={(id) => void choose(id)} confirmLabel={t("confirm")} pending={pending} pendingLabel={t("pending")} />
      {error ? <p role="alert" className="font-data text-sm text-danger">{error}</p> : null}
    </div>
  );
}
