import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";

const BENEFITS = ["rate", "review", "follow"] as const;

// Invitación a crear una cuenta para quien llega sin sesión (redesign-activity-phase3). `rail`: tarjeta del riel con lo que la
// cuenta permite (funciones que ya describe la Ayuda). `compact`: la versión que va dentro del feed por debajo de `lg`, donde el
// riel queda después de la lista. La acción principal (ámbar) es la de la cabecera de la página (fase 1); esta va en el botón
// neutro, para no sumar más ámbar a la pantalla (DESIGN.md, Regla de Rareza).
export async function JoinInvite({ variant }: { variant: "rail" | "compact" }) {
  const t = await getTranslations("feed");
  const action = (
    <Link
      href="/auth/register"
      className="mt-4 inline-flex h-11 w-full items-center justify-center rounded border border-ink-border bg-ink px-4 font-display text-sm font-medium text-paper transition-colors hover:border-amber sm:h-10"
    >
      {t("community.rail.joinAction")}
    </Link>
  );

  if (variant === "compact") {
    return (
      <section className="rounded-lg border border-ink-border bg-ink-surface px-4 py-4">
        <h2 className="font-display text-base text-paper">{t("community.rail.joinTitle")}</h2>
        <p className="mt-1 font-body text-sm text-paper-muted">{t("community.rail.joinDescription")}</p>
        {action}
      </section>
    );
  }

  return (
    <section className="rounded-lg border border-ink-border bg-ink-surface px-4 py-4">
      <h2 className="font-display text-base text-paper">{t("community.rail.joinTitle")}</h2>
      <ul className="mt-3 flex flex-col gap-2 font-body text-sm text-paper-muted">
        {BENEFITS.map((benefit) => (
          <li key={benefit} className="flex gap-2">
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="mt-1 size-4 shrink-0 text-petrol-hover"
            >
              <path d="m5 12 5 5 9-10" />
            </svg>
            {t(`community.rail.joinBenefits.${benefit}`)}
          </li>
        ))}
      </ul>
      {action}
    </section>
  );
}
