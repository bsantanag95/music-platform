"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useVersusDraft } from "@/components/games/use-versus-draft";
import { VersusCrossings, VersusPool } from "@/components/games/VersusBuilder";
import { VersusDiscs } from "@/components/games/VersusDiscs";
import type { BracketDetail } from "@/lib/api/schemas/laminas";
import { VERSUS_SIDES, versusLanes } from "@/lib/brackets/versus";

// Cambiar los cruces de «Canción por canción» antes de jugar (openspec: add-versus-albums, D6): lo mismo que en el alta, a partir de los guardados.
// Los dos lados no se cambian: serían otro duelo.

export function VersusCrossingsEditor({ bracket, busy, onSave, onCancel }: { bracket: BracketDetail; busy: boolean; onSave: (targetIds: string[]) => Promise<boolean>; onCancel: () => void }) {
  const t = useTranslations("laminas.versus.edit");
  const tLaminas = useTranslations("laminas");
  const [saved] = useState(() => versusLanes(bracket.items.map((item) => item.target.id)));
  const sides = bracket.versus!;
  const draft = useVersusDraft(sides.mode, { a: sides.a.id, b: sides.b.id }, saved);
  const changed = draft.targetIds.join() !== bracket.items.map((item) => item.target.id).join();
  return (
    <div className="flex flex-col gap-8 rounded-xl border border-ink-border p-4 sm:p-6">
      {draft.ready ? <VersusCrossings draft={draft} tones={sides} /> : null}
      <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 sm:gap-7">
        {VERSUS_SIDES.map((side) => (
          <section key={side} aria-label={sides[side].name} className="flex min-w-0 flex-col gap-3">
            <h3 className="font-display text-lg font-semibold text-paper">{sides[side].name}</h3>
            <VersusPool draft={draft} side={side} name={sides[side].name} tone={sides[side]} />
            {sides.mode === "artistSongs" ? <VersusDiscs draft={draft} side={side} artistId={sides[side].id} name={sides[side].name} /> : null}
          </section>
        ))}
      </div>
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          disabled={busy || !draft.ready || !changed}
          onClick={() => void onSave(draft.targetIds)}
          className="min-h-11 rounded bg-amber px-5 font-display text-sm font-medium text-ink transition-colors hover:bg-amber-hover disabled:opacity-50"
        >
          {t("save")}
        </button>
        <button type="button" onClick={onCancel} className="min-h-11 rounded border border-ink-border px-5 font-display text-sm text-paper hover:border-amber">
          {tLaminas("cancel")}
        </button>
      </div>
    </div>
  );
}
