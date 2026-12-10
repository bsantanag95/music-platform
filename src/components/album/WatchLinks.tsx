import { getTranslations } from "next-intl/server";
import { WATCH_LINKS_VISIBLE, type WatchOfferKind, type WatchProvider } from "@/lib/watch-links";
import { groupWatchLinks, type WatchLinkView } from "@/services/catalog/watch-links";
import { SuggestWatchLinkButton } from "@/components/catalog-reports/SuggestWatchLinkButton";
import { WatchLinksManager } from "./WatchLinksManager";

// «Dónde verlo» de un video de concierto (openspec: add-concert-videos-phase1, capability `watch-links`): enlaces a
// proveedores oficiales agrupados por tipo de oferta. Cada enlace sale por la redirección propia (`/api/out/watch/<id>`),
// que cuenta el clic sin datos personales; la página nunca muestra la URL final. No hay reproductor ni descarga.

function LinkItem({ link, name, label }: { link: WatchLinkView; name: string; label: string }) {
  return (
    <li>
      <a
        href={`/api/out/watch/${link.id}`}
        target="_blank"
        rel="noopener noreferrer nofollow"
        aria-label={label}
        className="inline-flex min-h-10 items-center rounded border border-ink-border px-3 font-display text-sm text-paper hover:border-amber"
      >
        {name}
      </a>
    </li>
  );
}

export async function WatchLinks({
  releaseGroupId,
  title,
  links,
  canSuggest,
  canCurate,
  curatorLinks,
}: {
  releaseGroupId: string;
  title: string;
  links: WatchLinkView[];
  canSuggest: boolean;
  canCurate: boolean;
  /** Con los ocultos y la URL, solo para quien cura. */
  curatorLinks: WatchLinkView[];
}) {
  const t = await getTranslations("catalog.album.watch");
  const groups = groupWatchLinks(links);
  const flat = groups.flatMap((group) => group.links.map((link) => ({ link, offerKind: group.offerKind })));
  const shown = new Set(flat.slice(0, WATCH_LINKS_VISIBLE).map((entry) => entry.link.id));
  const hidden = flat.length - shown.size;

  const render = (visible: boolean) =>
    groups.map((group) => {
      const items = group.links.filter((link) => shown.has(link.id) === visible);
      if (items.length === 0) return null;
      return (
        <div key={`${group.offerKind}-${visible}`} className="flex flex-col gap-1.5">
          <h3 className="font-data text-xs uppercase tracking-wider text-paper-muted">
            {t(`offerKinds.${group.offerKind satisfies WatchOfferKind}`)}
          </h3>
          <ul className="flex flex-wrap gap-2">
            {items.map((link) => (
              <LinkItem
                key={link.id}
                link={link}
                name={t(`providers.${link.provider satisfies WatchProvider}`)}
                label={t("open", { provider: t(`providers.${link.provider}`) })}
              />
            ))}
          </ul>
        </div>
      );
    });

  return (
    <section aria-label={t("heading")} className="flex flex-col gap-3 rounded-lg border border-ink-border bg-ink-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-base text-paper">{t("heading")}</h2>
        <span className="font-data text-xs text-amber">{t("liveVideo")}</span>
      </div>
      {flat.length === 0 ? (
        <p className="font-body text-sm text-paper-muted">
          {t("empty")} {t("emptyPending")}
        </p>
      ) : (
        <>
          {render(true)}
          {hidden > 0 ? (
            <details className="flex flex-col gap-3">
              <summary className="min-h-10 cursor-pointer font-data text-xs text-amber underline underline-offset-4">
                {t("more", { count: hidden })}
              </summary>
              <div className="mt-2 flex flex-col gap-3">{render(false)}</div>
            </details>
          ) : null}
          <p className="font-data text-xs text-paper-muted">{t("availability")}</p>
        </>
      )}
      <div className="flex flex-wrap items-center gap-4">
        {canSuggest ? <SuggestWatchLinkButton releaseGroupId={releaseGroupId} name={title} /> : null}
      </div>
      {canCurate ? <WatchLinksManager releaseGroupId={releaseGroupId} links={curatorLinks} /> : null}
    </section>
  );
}
