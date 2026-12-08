import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { buildIntentAuthHref, type CommentIntentTarget } from "@/lib/laminas/intent";

const TAP = "[@media(pointer:coarse)]:min-h-11";

interface CommentsInviteProps {
  page: CommentIntentTarget;
  targetId: string;
  /** Sin comentarios: el bloque dice además que todavía no hay y ocupa el lugar del estado vacío. */
  empty: boolean;
}

/**
 * Invitación a comentar sin sesión (openspec: redesign-comment-box-phase2, spec comment-box, D5): un solo bloque con «Iniciar sesión»
 * y «Crear cuenta», que llevan la intención de volver a comentar en esta página (ADR 0076).
 */
export function CommentsInvite({ page, targetId, empty }: CommentsInviteProps) {
  const t = useTranslations("catalog.social.invite");
  const intent = { kind: "comment", target: page, id: targetId } as const;
  return (
    <div
      data-comments-invite
      data-comments-empty={empty ? "" : undefined}
      className="flex flex-col gap-4 rounded-xl border border-dashed border-ink-border px-4 py-4 sm:flex-row sm:items-center sm:gap-6 sm:px-5"
    >
      <p className="min-w-0 flex-1 font-body text-[0.95rem] leading-relaxed text-paper-muted">
        <span className="block font-display text-base font-semibold text-paper">{empty ? t("emptyTitle") : t("title")}</span>
        {empty ? t("emptyText") : t("text")}
      </p>
      <div className="flex gap-2">
        <Link
          href={buildIntentAuthHref("/auth/login", intent)}
          className={`inline-flex flex-1 items-center justify-center rounded border border-ink-border px-4 py-2 font-display text-sm text-paper transition-colors hover:border-amber sm:flex-none ${TAP}`}
        >
          {t("login")}
        </Link>
        <Link
          href={buildIntentAuthHref("/auth/register", intent)}
          className={`inline-flex flex-1 items-center justify-center rounded bg-amber px-4 py-2 font-display text-sm font-medium text-ink transition-colors hover:bg-amber-hover sm:flex-none ${TAP}`}
        >
          {t("register")}
        </Link>
      </div>
    </div>
  );
}
