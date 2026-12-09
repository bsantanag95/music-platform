"use client";

import { useState, type SyntheticEvent } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { fieldClass, labelClass } from "@/components/catalog-reports/ReportDialog";
import { addWatchLink, removeWatchLink } from "@/lib/api/catalog-reports";
import { ApiError } from "@/lib/api/errors";
import { WATCH_LINK_URL_MAX, WATCH_OFFER_KINDS, type WatchOfferKind } from "@/lib/watch-links";

// «Gestionar enlaces» de quien cura (openspec: add-concert-videos-phase1): agregar uno con su tipo de oferta y quitar o
// ver los ocultos. Solo se monta con `catalog.curate`.

interface ManagedLink {
  id: string;
  provider: string;
  offerKind: WatchOfferKind;
  url: string | null;
  hidden: boolean;
}

export function WatchLinksManager({ releaseGroupId, links }: { releaseGroupId: string; links: ManagedLink[] }) {
  const t = useTranslations("catalog.album.watch");
  const tErrors = useTranslations("errors");
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [errorCode, setErrorCode] = useState<string | null>(null);

  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setErrorCode(null);
    try {
      await action();
      router.refresh();
    } catch (error) {
      setErrorCode(error instanceof ApiError ? error.code : "INTERNAL_ERROR");
    } finally {
      setBusy(false);
    }
  }

  async function submit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const offerKind = String(data.get("offerKind") ?? "");
    await run(async () => {
      await addWatchLink(releaseGroupId, {
        url: String(data.get("url") ?? ""),
        ...(offerKind ? { offerKind: offerKind as WatchOfferKind } : {}),
      });
      form.reset();
    });
  }

  return (
    <details className="border-t border-ink-border pt-3">
      <summary className="min-h-10 cursor-pointer font-data text-xs text-amber underline underline-offset-4">{t("manage.title")}</summary>
      <div className="mt-3 flex flex-col gap-3">
        <ul className="flex flex-col gap-1.5">
          {links.map((link) => (
            <li key={link.id} className="flex flex-wrap items-center gap-2 font-data text-xs text-paper">
              <span className="font-medium">{t(`providers.${link.provider as "youtube"}`)}</span>
              <span className="text-paper-muted">· {t(`offerKinds.${link.offerKind}`)}</span>
              {link.hidden ? <span className="text-paper-muted">· {t("manage.hidden")}</span> : null}
              {link.url ? (
                <a href={link.url} target="_blank" rel="noopener noreferrer nofollow" className="max-w-xs truncate underline underline-offset-4">
                  {link.url}
                </a>
              ) : null}
              {!link.hidden ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void run(() => removeWatchLink(releaseGroupId, link.id))}
                  className="min-h-8 text-danger underline underline-offset-4"
                >
                  {t("manage.remove")}
                </button>
              ) : null}
            </li>
          ))}
        </ul>
        <form onSubmit={(event) => void submit(event)} className="flex flex-col gap-2">
          <label className={labelClass}>
            {t("manage.url")}
            <input type="url" name="url" required maxLength={WATCH_LINK_URL_MAX} placeholder="https://" className={fieldClass} disabled={busy} />
          </label>
          <label className={labelClass}>
            {t("manage.offerKind")}
            <select name="offerKind" defaultValue="" className={fieldClass} disabled={busy}>
              <option value="">{t("manage.default")}</option>
              {WATCH_OFFER_KINDS.map((kind) => (
                <option key={kind} value={kind}>
                  {t(`offerKinds.${kind}`)}
                </option>
              ))}
            </select>
          </label>
          {errorCode ? (
            <p role="alert" className="font-data text-xs text-danger">
              {tErrors(`${errorCode}.description`)}
            </p>
          ) : null}
          <div>
            <Button type="submit" disabled={busy}>
              {busy ? t("manage.adding") : t("manage.add")}
            </Button>
          </div>
        </form>
      </div>
    </details>
  );
}
