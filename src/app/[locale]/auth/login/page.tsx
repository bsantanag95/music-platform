import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { redirect } from "@/i18n/navigation";
import { LoginPanel } from "@/components/auth/LoginPanel";
import { resolveSession } from "@/services/auth/sessions";
import { withClientMessages } from "@/i18n/client-messages";
import { termsLinkTags } from "@/components/auth/terms-links";
import { buildIntentAuthHref, buildIntentDestination, parseBuildIntent } from "@/lib/laminas/intent";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("auth");
  return { title: t("loginTitle") };
}

async function LoginPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams?: Promise<{ reset?: string; lamina?: string; discografia?: string; anio?: string; tier?: string; comentar?: string; duelo?: string; enfrentar?: string; torneo?: string }>;
}) {
  const { locale } = await params;
  const { reset, ...intentParams } = (await searchParams) ?? {};
  const intent = parseBuildIntent(intentParams);
  const session = await resolveSession();
  if (session) redirect({ href: intent ? buildIntentDestination(intent, session.user.username) : "/", locale });
  const t = await getTranslations("auth");
  return (
    <main className="mx-auto flex min-h-[70vh] max-w-md flex-col justify-center gap-8 px-4 py-12">
      <div>
        <h1 className="font-display text-3xl text-paper">{t("loginTitle")}</h1>
        <p className="mt-2 font-body text-paper-muted">{t("loginDescription")}</p>
      </div>
      {reset === "1" && (
        <p role="status" className="rounded-md border border-ink-border bg-ink-surface px-3 py-2 font-data text-sm text-paper">
          {t("resetSuccess")}
        </p>
      )}
      <div className="flex flex-col gap-6">
        <LoginPanel
          locale={locale}
          googleLabel={t("continueWithGoogle")}
          separator={t("orSeparator")}
          intent={intent}
          googleNotice={t.rich("googleTermsLogin", termsLinkTags(t("newTab")))}
          passwordAside={
            <Link
              href="/auth/forgot-password"
              className="font-data text-sm text-accent underline-offset-4 transition-colors duration-150 hover:text-accent-hover hover:underline"
            >
              {t("forgotPassword")}
            </Link>
          }
        />
      </div>
      <p className="border-t border-ink-border pt-6 font-data text-sm text-paper-muted">
        {t("noAccount")}{" "}
        <Link
          href={buildIntentAuthHref("/auth/register", intent)}
          className="text-accent underline-offset-4 transition-colors duration-150 hover:text-accent-hover hover:underline"
        >
          {t("register")}
        </Link>
      </p>
    </main>
  );
}

export default withClientMessages("auth/login/page", LoginPage);
