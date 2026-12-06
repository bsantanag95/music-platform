"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { Link } from "@/i18n/navigation";
import { listCorrections } from "@/lib/api/catalog-corrections";
import { ApiError } from "@/lib/api/errors";
import type { CorrectionsResponse } from "@/lib/api/schemas/catalog-corrections";
import { CorrectionDetail } from "./CorrectionDetail";
import { targetHref, useCorrectionFormat } from "./correction-format";

// Las correcciones vigentes en /curation (openspec: add-protected-catalog-corrections): primero las que piden decisión.
// Se abre sola cuando hay alguna; el orden lo decide el servidor.

export function CorrectionsSection({ initial }: { initial: CorrectionsResponse }) {
  const t = useTranslations("common.curationConsole.corrections");
  const tConsole = useTranslations("common.curationConsole");
  const tErrors = useTranslations("errors");
  const format = useCorrectionFormat();
  const [data, setData] = useState(initial);
  const [open, setOpen] = useState(initial.attentionTotal > 0);
  const [loading, setLoading] = useState(false);
  const [errorCode, setErrorCode] = useState<string | null>(null);

  async function load(next: { attention: boolean; page: number }) {
    setLoading(true);
    setErrorCode(null);
    try {
      setData(await listCorrections(next));
    } catch (error) {
      setErrorCode(error instanceof ApiError ? error.code : "INTERNAL_ERROR");
    } finally {
      setLoading(false);
    }
  }

  const current = { attention: data.attention, page: data.page };
  const pages = Math.max(1, Math.ceil(data.total / data.pageSize));

  return (
    <details
      className="w-full max-w-4xl rounded-lg border border-ink-border p-4"
      open={open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary className="cursor-pointer font-display text-xl text-paper">
        {t("title")}
        <span className={`ml-3 font-data text-xs ${data.attentionTotal > 0 ? "text-amber" : "text-paper-muted"}`}>
          {t("attentionTotal", { count: data.attentionTotal })}
        </span>
      </summary>
      <div className="mt-4 flex flex-col gap-4">
        <p className="font-body text-sm text-paper-muted">{t("description")}</p>
        <label className="flex min-h-10 items-center gap-2 font-body text-sm text-paper">
          <input
            type="checkbox"
            checked={data.attention}
            disabled={loading}
            onChange={(e) => void load({ attention: e.target.checked, page: 1 })}
          />
          {t("attentionOnly")}
        </label>
        {errorCode && (
          <p role="alert" className="font-data text-sm text-danger">
            {tErrors(`${errorCode}.description`)}
          </p>
        )}
        {data.corrections.length === 0 ? (
          <p className="font-body text-sm text-paper-muted">{t("empty")}</p>
        ) : (
          <ul className="flex flex-col gap-4">
            {data.corrections.map((item) => (
              <li key={item.id}>
                <article
                  aria-label={`${item.target.name}: ${format.field(item.target.type, item.field)}`}
                  className="flex flex-col gap-3 rounded-lg border border-ink-border bg-ink-surface p-4"
                >
                  <header className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="font-body text-sm text-paper">
                      <Link href={targetHref(item.target, item.targetArtist)} className="text-amber underline underline-offset-4">
                        {item.target.name}
                      </Link>
                      {item.targetArtist ? <span className="text-paper-muted"> · {item.targetArtist.name}</span> : null}
                      <span> · {format.field(item.target.type, item.field)}</span>
                    </h3>
                    <Link
                      href={`/curation/corrections/${item.target.type}/${item.target.id}`}
                      className="font-data text-xs text-paper-muted underline underline-offset-4 hover:text-amber"
                    >
                      {t("edit")}
                    </Link>
                  </header>
                  <CorrectionDetail correction={item} onChanged={() => load(current)} />
                </article>
              </li>
            ))}
          </ul>
        )}
        {pages > 1 && (
          <div className="flex items-center justify-between gap-3">
            <Button type="button" variant="secondary" disabled={loading || data.page <= 1} onClick={() => void load({ ...current, page: data.page - 1 })}>
              {tConsole("previous")}
            </Button>
            <span className="font-data text-xs text-paper-muted">{tConsole("page", { page: data.page, pages })}</span>
            <Button type="button" variant="secondary" disabled={loading || data.page >= pages} onClick={() => void load({ ...current, page: data.page + 1 })}>
              {tConsole("next")}
            </Button>
          </div>
        )}
      </div>
    </details>
  );
}
