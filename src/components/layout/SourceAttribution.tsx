import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { COVER_TAKEDOWN_EMAIL, DATA_SOURCE_URLS } from "@/lib/site-links";

// Atribución de MusicBrainz y Cover Art Archive, con el correo para pedir retiros: la exige la licencia en cada pantalla que muestra sus
// datos y carátulas (docs/03-data/data-licensing.md). Va en el pie y en las pantallas que lo tapan (jugar un cuadro).
//
// Del servidor: importar `next-intl` aquí metería código de cliente de Inicio en el layout común (`layout-client-imports.test.ts`).
export async function SourceAttribution() {
  const t = await getTranslations("footer");
  const appName = (await getTranslations("common"))("appName");
  return (
    <>
      <p>
        {t.rich("attribution.summary", {
          appName,
          musicbrainz: (chunks) => (
            <ExternalLink href={DATA_SOURCE_URLS.musicbrainz} newTabLabel={t("newTab")}>
              {chunks}
            </ExternalLink>
          ),
          coverart: (chunks) => (
            <ExternalLink href={DATA_SOURCE_URLS.coverArtArchive} newTabLabel={t("newTab")}>
              {chunks}
            </ExternalLink>
          ),
          metabrainz: (chunks) => (
            <ExternalLink href={DATA_SOURCE_URLS.metabrainz} newTabLabel={t("newTab")}>
              {chunks}
            </ExternalLink>
          ),
        })}
      </p>
      {COVER_TAKEDOWN_EMAIL ? (
        <p>
          {t("attribution.takedown.before")}{" "}
          <a
            href={`mailto:${COVER_TAKEDOWN_EMAIL}`}
            className="text-paper underline decoration-ink-border underline-offset-2 transition-colors hover:text-amber"
          >
            {COVER_TAKEDOWN_EMAIL}
          </a>
          {t("attribution.takedown.after")}
        </p>
      ) : null}
    </>
  );
}

function ExternalLink({
  href,
  newTabLabel,
  children,
}: {
  href: string;
  newTabLabel: string;
  children: ReactNode;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="text-paper underline decoration-ink-border underline-offset-2 transition-colors hover:text-amber"
    >
      {children}
      <span className="sr-only"> ({newTabLabel})</span>
    </a>
  );
}
