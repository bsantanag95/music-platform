"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { Link } from "@/i18n/navigation";
import { ApiError } from "@/lib/api/errors";
import { dismissManualLink } from "@/lib/api/manual-releases";
import { albumHref } from "@/lib/catalog-links";

// Posibles coincidencias de los discos manuales (openspec: add-manual-releases, capability `manual-release-linking`).
// Revisar lleva a la vista previa del disco; "No es el mismo" la descarta para siempre.

export interface LinkCandidateItem {
  manual: { id: string; title: string };
  artist: { id: string; name: string };
  candidate: { id: string; mbid: string; title: string; year: number | null };
}

export function LinkCandidates({ initial }: { initial: LinkCandidateItem[] }) {
  const t = useTranslations("common.curationConsole.candidates");
  const tErrors = useTranslations("errors");
  const [items, setItems] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [errorCode, setErrorCode] = useState<string | null>(null);

  if (items.length === 0) return null;

  async function dismiss(item: LinkCandidateItem) {
    setBusy(true);
    setErrorCode(null);
    try {
      await dismissManualLink(item.manual.id, item.candidate.id);
      setItems((current) => current.filter((other) => other !== item));
    } catch (error) {
      setErrorCode(error instanceof ApiError ? error.code : "INTERNAL_ERROR");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-label={t("title")} className="flex w-full max-w-4xl flex-col gap-3 rounded-lg border border-amber p-4">
      <h2 className="font-display text-base text-paper">{t("title")}</h2>
      <p className="font-body text-sm text-paper-muted">{t("description")}</p>
      <ul className="flex flex-col divide-y divide-ink-border">
        {items.map((item) => (
          <li key={`${item.manual.id}-${item.candidate.id}`} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="min-w-0 font-body text-sm text-paper">
              <Link href={albumHref(item.artist.name, item.manual.title, item.manual.id)} className="underline underline-offset-4">
                {item.manual.title}
              </Link>
              <span className="text-paper-muted"> · {item.artist.name}</span>
              <span className="block font-data text-xs text-paper-muted">
                {t("other")}{" "}
                <Link href={albumHref(item.artist.name, item.candidate.title, item.candidate.id)} className="underline underline-offset-4">
                  {item.candidate.title}
                  {item.candidate.year ? ` (${item.candidate.year})` : ""}
                </Link>
              </span>
            </p>
            <span className="flex shrink-0 gap-2">
              <Link
                href={`/curation/releases/${item.manual.id}?source=${item.candidate.mbid}`}
                className="inline-flex min-h-10 items-center rounded bg-amber px-3 font-display text-sm text-ink hover:bg-amber-hover"
              >
                {t("review")}
              </Link>
              <Button type="button" variant="ghost" disabled={busy} onClick={() => void dismiss(item)}>
                {t("dismiss")}
              </Button>
            </span>
          </li>
        ))}
      </ul>
      {errorCode && (
        <p role="alert" className="font-data text-sm text-danger">
          {tErrors(`${errorCode}.description`)}
        </p>
      )}
    </section>
  );
}
