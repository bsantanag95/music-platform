import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { ShellLink } from "./ShellLink";
import type { AuthUser } from "@/lib/api/schemas/auth";
import {
  CONTACT_EMAIL,
  COVER_TAKEDOWN_EMAIL,
  DATA_SOURCE_URLS,
  SOCIAL_LINKS,
} from "@/lib/site-links";
import { Logo } from "./Logo";
import { SETTINGS_DEFAULT_HREF } from "@/components/settings/settings-screens";

interface FooterProps {
  user?: Pick<AuthUser, "id" | "username" | "displayName"> | null;
  exploreEnabled?: boolean;
  /**
   * `minimal` (pantallas de foco, p. ej. el onboarding): solo la atribución de fuentes y los
   * enlaces legales. La atribución de MusicBrainz / Cover Art Archive no se omite en ninguna
   * variante: es lo que cumple la licencia en las páginas que muestran sus datos y carátulas
   * (docs/03-data/data-licensing.md).
   */
  variant?: "full" | "minimal";
}

// Pie de página global. Server Component: no necesita estado ni interactividad
// (el selector de idioma vive solo en el Header; "volver arriba" es un ancla).
// La variante logueado/anónimo se resuelve con el mismo `user` que recibe el
// Header, sin una segunda consulta de sesión.
export async function Footer({ user = null, exploreEnabled = false, variant = "full" }: FooterProps) {
  const t = await getTranslations("footer");
  const tCommon = await getTranslations("common");
  const tExplore = await getTranslations("catalog.explore");
  const appName = tCommon("appName");
  const year = String(new Date().getFullYear());
  const minimal = variant === "minimal";

  return (
    // En móvil (por debajo de `md`) el pie es compacto (openspec: compact-mobile-footer): márgenes menores,
    // enlaces de cada grupo en dos columnas con 40 px de área táctil, títulos de grupo solo para lectores de
    // pantalla y sin la tagline. Desde `md` no cambia.
    <footer className="w-full overflow-x-clip border-t border-ink-border bg-ink px-4 py-8 font-data text-sm md:py-12">
      <div className={`mx-auto flex flex-col gap-6 md:gap-10 ${minimal ? "max-w-3xl" : "max-w-6xl"}`}>
        {minimal ? null : (
        <div className="grid gap-6 md:grid-cols-2 md:gap-8 lg:grid-cols-[1.6fr_1fr_1fr_1.2fr]">
          {/* Identidad */}
          <div className="flex flex-col gap-2 md:gap-3">
            <div className="flex items-center gap-2">
              <Logo />
              <span className="font-display text-base font-bold text-paper">
                {appName}
              </span>
            </div>
            {/* En móvil queda solo la frase de abajo, que lleva la aclaración de que no es streaming. */}
            <p className="hidden font-body text-paper-muted md:block">{tCommon("tagline")}</p>
            <p className="max-w-xs font-body text-xs text-paper-muted">
              {t("mission")}
            </p>
          </div>

          {/* Explorar */}
          <FooterNav label={t("explore.label")}>
            <FooterLink href="/">{t("explore.home")}</FooterLink>
            {exploreEnabled ? (
              <FooterLink href="/explore">{tExplore("navLabel")}</FooterLink>
            ) : null}
            <FooterLink href="/search">{t("explore.search")}</FooterLink>
            <FooterLink href="/users">{t("explore.people")}</FooterLink>
          </FooterNav>

          {/* Cuenta */}
          <FooterNav label={t("account.label")}>
            {user ? (
              <>
                <FooterLink href={`/users/${encodeURIComponent(user.username)}`}>
                  {t("account.profile")}
                </FooterLink>
                <FooterLink href="/me/diary">{t("account.diary")}</FooterLink>
                <FooterLink href={SETTINGS_DEFAULT_HREF}>{t("account.settings")}</FooterLink>
              </>
            ) : (
              <>
                <FooterLink href="/auth/login">{t("account.login")}</FooterLink>
                <FooterLink href="/auth/register">
                  {t("account.register")}
                </FooterLink>
              </>
            )}
          </FooterNav>

          {/* Recursos + Conectar */}
          <div className="flex flex-col gap-6 md:gap-8">
            <FooterNav label={t("resources.label")}>
              <FooterLink href="/about">{t("resources.about")}</FooterLink>
              <FooterLink href="/help">{t("resources.help")}</FooterLink>
            </FooterNav>

            <nav aria-label={t("connect.label")} className="flex flex-col md:gap-2">
              <h2 className={GROUP_HEADING_CLASS}>{t("connect.label")}</h2>
              <a
                href={`mailto:${CONTACT_EMAIL}`}
                className={`text-paper-muted transition-colors hover:text-paper ${TAP_TARGET_CLASS}`}
              >
                {t("connect.contact")}: {CONTACT_EMAIL}
              </a>
              <ul className="flex flex-wrap gap-x-4 md:gap-y-2">
                {SOCIAL_LINKS.map((link) => (
                  <li key={link.id}>
                    <a
                      href={link.href}
                      target="_blank"
                      rel="noopener noreferrer me"
                      aria-label={`${t(`connect.social.${link.id}`)} (${t("newTab")})`}
                      className={`text-paper-muted transition-colors hover:text-amber ${TAP_TARGET_CLASS}`}
                    >
                      {t(`connect.social.${link.id}`)}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          </div>
        </div>
        )}

        {/* Atribución de las fuentes: una línea corta que cumple la licencia en cada página. El detalle
            (qué viene de dónde, licencias, límites) vive en `/about/data-sources`, que no se enlaza desde acá. */}
        <section
          aria-label={t("attribution.label")}
          className={`flex flex-col gap-2 font-body text-sm text-paper-muted ${minimal ? "" : "border-t border-ink-border pt-5 md:pt-6"}`}
        >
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
        </section>

        {/* Barra inferior */}
        {/* En móvil, copyright y "volver arriba" comparten la primera línea y las políticas van debajo. */}
        <div className="flex flex-wrap items-center justify-between gap-x-4 border-t border-ink-border pt-5 text-xs text-paper-muted sm:flex-nowrap sm:gap-3 md:pt-6">
          <p>{t("bottom.copyright", { year, appName })}</p>
          <nav aria-label={t("bottom.label")} className="order-last w-full sm:order-none sm:w-auto">
            <ul className="flex flex-wrap gap-x-4 md:gap-y-1">
              <FooterLink href="/terms">{t("bottom.terms")}</FooterLink>
              <FooterLink href="/privacy">{t("bottom.privacy")}</FooterLink>
              <FooterLink href="/cookies">{t("bottom.cookies")}</FooterLink>
              <FooterLink href="/guidelines">{t("bottom.guidelines")}</FooterLink>
            </ul>
          </nav>
          {minimal ? null : (
            <a href="#top" className={`w-fit transition-colors hover:text-paper ${TAP_TARGET_CLASS}`}>
              {t("backToTop")} ↑
            </a>
          )}
        </div>
      </div>
    </footer>
  );
}

/** Área táctil de 40 px por debajo de `md`; desde `md`, el enlace vuelve a su alto de texto. */
const TAP_TARGET_CLASS = "flex min-h-10 items-center md:inline md:min-h-0";

/** Título de grupo: encabezado real siempre; en móvil solo para lectores de pantalla. */
const GROUP_HEADING_CLASS =
  "sr-only font-display text-xs font-bold uppercase tracking-wide text-paper md:not-sr-only";

function FooterNav({ label, children }: { label: string; children: ReactNode }) {
  return (
    <nav aria-label={label} className="flex flex-col md:gap-2">
      <h2 className={GROUP_HEADING_CLASS}>{label}</h2>
      {/* En móvil, dos columnas: el grupo ocupa la mitad de filas. */}
      <ul className="grid grid-cols-2 gap-x-4 md:flex md:flex-col md:gap-1.5">{children}</ul>
    </nav>
  );
}

function FooterLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <li>
      <ShellLink
        href={href}
        className={`text-paper-muted transition-colors hover:text-paper ${TAP_TARGET_CLASS}`}
      >
        {children}
      </ShellLink>
    </li>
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
