import type { ReactNode } from "react";
import { getTimeZone, getTranslations } from "next-intl/server";
import { CoverThumb } from "@/components/catalog/CoverThumb";
import { BracketCreateForm } from "@/components/laminas/BracketCreateForm";
import { LaminaCreateForm } from "@/components/laminas/LaminaCreateForm";
import { TierListCreateForm } from "@/components/laminas/TierListCreateForm";
import { Link } from "@/i18n/navigation";
import { withClientMessages } from "@/i18n/client-messages";
import { parseLaminaIntent } from "@/lib/laminas/intent";
import { parseListingChoice } from "@/lib/listing";
import { requirePageUser } from "@/services/auth/page-auth";
import { listDiscographyEntries } from "@/services/laminas/discography";
import { getLaminaInspiration, listMyLaminas } from "@/services/laminas/laminas";
import { listYearsWithListens } from "@/services/laminas/year";
import { getTierInspiration } from "@/services/laminas/tiers";
import { getBracketInvitation } from "@/services/tournaments/tournaments";
import { PlayTournamentButton } from "@/components/laminas/PlayTournamentButton";

/** Qué se quiere armar (`?nueva=`, openspec: split-play-hub-phase1): lo piden «Crear» de Torneos y la pestaña de tier lists. */
const NEW_FORMS = ["cuadro", "tier", "top"] as const;
const FORM_LABEL = { cuadro: "bracket", tier: "tier", top: "top" } as const;

// Láminas propias (spec top-laminas): un ranking armado a mano para mostrar y compartir.
async function LaminasPage({ searchParams }: { searchParams?: Promise<{ desde?: string; nueva?: string }> }) {
  const t = await getTranslations("laminas");
  const user = await requirePageUser();
  const query = await searchParams;
  const inspirationId = parseLaminaIntent(query?.desde);
  // `desde` puede ser un Top N o una tier list: cada lectura devuelve `null` si no es de su tipo, no se puede ver o es propia.
  const timeZone = await getTimeZone();
  const [laminas, inspiration, tierInspiration, bracketInvitation, discographies, years] = await Promise.all([
    listMyLaminas(user.id),
    inspirationId ? getLaminaInspiration(inspirationId, user.id) : null,
    inspirationId ? getTierInspiration(inspirationId, user.id) : null,
    // Un cuadro: "Arma la tuya" juega el mismo torneo (add-tournaments-phase2).
    inspirationId ? getBracketInvitation(inspirationId, user.id) : null,
    listDiscographyEntries(user.id),
    listYearsWithListens(user.id, timeZone),
  ]);
  const currentYear = Number(new Intl.DateTimeFormat("en", { year: "numeric", timeZone }).format(new Date()));

  // «Arma la tuya» (`desde`) manda sobre `nueva`.
  const chosen = inspirationId ? undefined : parseListingChoice(query?.nueva, NEW_FORMS);
  const forms: Record<(typeof NEW_FORMS)[number], ReactNode> = {
    cuadro: <BracketCreateForm />,
    tier: <TierListCreateForm inspiration={tierInspiration} />,
    top: <LaminaCreateForm currentYear={currentYear} inspiration={inspiration} />,
  };

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-4xl flex-col gap-6 px-4 py-12">
      <header className="flex flex-col gap-1.5">
        <h1 className="font-display text-2xl text-paper">{t("title")}</h1>
        <p className="font-body text-sm text-paper-muted">{t("description")}</p>
      </header>
      {bracketInvitation ? (
        <section className="flex flex-wrap items-center justify-between gap-4 rounded border border-amber/40 bg-ink-surface p-4">
          <div className="flex min-w-0 flex-col gap-1">
            <h2 className="font-display text-base text-paper">{t("tournament.invitationTitle", { title: bracketInvitation.title })}</h2>
            <p className="font-body text-sm text-paper-muted">{t("tournament.invitationText", { username: bracketInvitation.username })}</p>
          </div>
          {bracketInvitation.ownBracketId ? (
            <Link
              href={`/me/cards/${bracketInvitation.ownBracketId}`}
              className="rounded border border-amber px-4 py-2 font-display text-sm text-amber transition-colors hover:bg-amber hover:text-ink"
            >
              {t("tournament.yourBracket")}
            </Link>
          ) : (
            <PlayTournamentButton
              tournamentId={bracketInvitation.tournamentId}
              title={bracketInvitation.title}
              fromBracketId={bracketInvitation.bracketId}
            />
          )}
        </section>
      ) : null}
      {chosen ? (
        <>
          {forms[chosen]}
          {/* Los demás siguen a mano, plegados: quien llegó a armar una cosa no tiene que pasar por las otras. */}
          {NEW_FORMS.filter((key) => key !== chosen).map((key) => (
            <details key={key} className="group rounded border border-ink-border">
              <summary className="flex min-h-11 cursor-pointer items-center px-4 font-display text-sm text-paper-muted transition-colors hover:text-paper">
                {t(`community.otherForms.${FORM_LABEL[key]}`)}
              </summary>
              {forms[key]}
            </details>
          ))}
        </>
      ) : (
        <>
          {/* Quien llega desde una tier list quiere armar la suya: su formulario va primero. */}
          {tierInspiration ? forms.tier : null}
          {forms.top}
          {tierInspiration ? null : forms.tier}
          {forms.cuadro}
        </>
      )}
      {laminas.length === 0 ? (
        <p className="font-body text-sm text-paper-muted">{t("noLaminas")}</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {laminas.map((lamina) => (
            <li key={lamina.id} className="min-w-0">
              <Link
                href={`/me/cards/${lamina.id}`}
                className="flex items-center gap-3 rounded border border-ink-border bg-ink-surface p-3 transition-colors hover:border-amber"
              >
                <CoverThumb cover={lamina.coverThumbs[0] ?? null} label="" className="size-14 shrink-0 rounded" />
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="truncate font-display text-sm text-paper">{lamina.title}</span>
                  <span className="font-data text-xs text-paper-muted">
                    {lamina.format ? t(`formats.${lamina.format}`) : lamina.size ? t("bracket.format", { size: lamina.size }) : t("formats.tier")} ·{" "}
                    {t(`audience.${lamina.audience}`)} ·{" "}
                    {lamina.kind === "tier" && lamina.entityType !== "artist"
                      ? t(`tier.itemCount.${lamina.entityType}`, { count: lamina.itemCount })
                      : lamina.kind === "bracket"
                        ? t("bracket.itemCount", { count: lamina.itemCount })
                        : t("itemCount", { count: lamina.itemCount })}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {years.length > 0 ? (
        <section className="flex flex-col gap-3">
          <header className="flex flex-col gap-1">
            <h2 className="font-display text-lg text-paper">{t("year.sectionTitle")}</h2>
            <p className="font-body text-sm text-paper-muted">{t("year.sectionDescription")}</p>
          </header>
          <ul className="flex flex-wrap gap-2">
            {years.map((year) => (
              <li key={year}>
                <Link
                  href={`/users/${encodeURIComponent(user.username)}/year/${year}`}
                  className="flex min-h-11 items-center rounded border border-ink-border bg-ink-surface px-4 font-display text-sm text-paper transition-colors hover:border-amber"
                >
                  {year === currentYear ? t("year.inProgressShort", { year }) : year}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {discographies.length > 0 ? (
        <section className="flex flex-col gap-3">
          <header className="flex flex-col gap-1">
            <h2 className="font-display text-lg text-paper">{t("discography.sectionTitle")}</h2>
            <p className="font-body text-sm text-paper-muted">{t("discography.sectionDescription")}</p>
          </header>
          <ul className="grid gap-3 sm:grid-cols-2">
            {discographies.map((entry) => (
              <li key={entry.artistId} className="min-w-0">
                <Link
                  href={`/users/${encodeURIComponent(user.username)}/artist/${entry.artistId}`}
                  className="flex flex-col gap-0.5 rounded border border-ink-border bg-ink-surface p-3 transition-colors hover:border-amber"
                >
                  <span className="truncate font-display text-sm text-paper">{entry.artistName}</span>
                  <span className="font-data text-xs text-paper-muted">{t("discography.rated", { count: entry.discCount })}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </main>
  );
}

export default withClientMessages("me/cards/page", LaminasPage);
