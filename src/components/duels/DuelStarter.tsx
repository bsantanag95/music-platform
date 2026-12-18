"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { DUEL_ENTITY_TYPES, type DuelEntityType } from "@/lib/duels";
import { duelCreateHref } from "@/lib/laminas/intent";
import { SEGMENT_GROUP, SEGMENT_OPTION } from "@/components/ui/segmented";
import { DuelEntitySearch } from "./DuelEntitySearch";

// Primer paso de «Enfrentamientos» del menú Crear (openspec: separate-game-editors, spec duels): elegir el tipo y el primer lado. Después sigue
// `/duels/new?a=<tipo>:<id>`, que ya pide el otro.

export function DuelStarter() {
  const t = useTranslations("duels.create");
  const router = useRouter();
  const [entityType, setEntityType] = useState<DuelEntityType>("artist");
  const [pending, setPending] = useState(false);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <span id="duel-start-type" className="font-display text-sm text-paper">{t("start.type")}</span>
        <div role="group" aria-labelledby="duel-start-type" className={SEGMENT_GROUP}>
          {DUEL_ENTITY_TYPES.map((type) => (
            <button
              key={type}
              type="button"
              aria-pressed={entityType === type}
              disabled={pending}
              onClick={() => setEntityType(type)}
              className={`${SEGMENT_OPTION} [@media(pointer:coarse)]:min-h-11`}
            >
              {t(`start.types.${type}`)}
            </button>
          ))}
        </div>
      </div>
      <DuelEntitySearch
        entityType={entityType}
        onPick={(id) => {
          setPending(true);
          router.push(duelCreateHref(entityType, id));
        }}
        confirmLabel={t("start.choose")}
        pending={pending}
        pendingLabel={t("start.pending")}
      />
    </div>
  );
}
