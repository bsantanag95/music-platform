import { render, type RenderResult } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";

import commonEs from "../../messages/es/common.json";
import catalogEs from "../../messages/es/catalog.json";
import errorsEs from "../../messages/es/errors.json";
import commonEn from "../../messages/en/common.json";
import catalogEn from "../../messages/en/catalog.json";
import errorsEn from "../../messages/en/errors.json";
import authEs from "../../messages/es/auth.json";
import authEn from "../../messages/en/auth.json";
import usersEs from "../../messages/es/users.json";
import usersEn from "../../messages/en/users.json";
import diaryEs from "../../messages/es/diary.json";
import diaryEn from "../../messages/en/diary.json";
import feedEs from "../../messages/es/feed.json";
import feedEn from "../../messages/en/feed.json";
import collectionEs from "../../messages/es/collection.json";
import collectionEn from "../../messages/en/collection.json";
import listsEs from "../../messages/es/lists.json";
import listsEn from "../../messages/en/lists.json";
import favoritesEs from "../../messages/es/favorites.json";
import favoritesEn from "../../messages/en/favorites.json";
import wantToListenEs from "../../messages/es/wantToListen.json";
import wantToListenEn from "../../messages/en/wantToListen.json";
import ratingsEs from "../../messages/es/ratings.json";
import ratingsEn from "../../messages/en/ratings.json";
import artistJourneyEs from "../../messages/es/artistJourney.json";
import artistJourneyEn from "../../messages/en/artistJourney.json";
import caminoEs from "../../messages/es/camino.json";
import caminoEn from "../../messages/en/camino.json";
import quickActionsEs from "../../messages/es/quickActions.json";
import quickActionsEn from "../../messages/en/quickActions.json";
import onboardingEs from "../../messages/es/onboarding.json";
import onboardingEn from "../../messages/en/onboarding.json";
import awardsEs from "../../messages/es/awards.json";
import awardsEn from "../../messages/en/awards.json";
import notificationsEs from "../../messages/es/notifications.json";
import notificationsEn from "../../messages/en/notifications.json";
import laminasEs from "../../messages/es/laminas.json";
import laminasEn from "../../messages/en/laminas.json";
import shareEs from "../../messages/es/share.json";
import shareEn from "../../messages/en/share.json";
import concertsEs from "../../messages/es/concerts.json";
import concertsEn from "../../messages/en/concerts.json";
import duelsEs from "../../messages/es/duels.json";
import duelsEn from "../../messages/en/duels.json";
import homeEs from "../../messages/es/home.json";
import homeEn from "../../messages/en/home.json";

const messagesByLocale = {
  es: {
    common: commonEs,
    home: homeEs,
    catalog: catalogEs,
    errors: errorsEs,
    auth: authEs,
    users: usersEs,
    diary: diaryEs,
    feed: feedEs,
    collection: collectionEs,
    lists: listsEs,
    favorites: favoritesEs,
    wantToListen: wantToListenEs,
    ratings: ratingsEs,
    artistJourney: artistJourneyEs,
    camino: caminoEs,
    quickActions: quickActionsEs,
    onboarding: onboardingEs,
    awards: awardsEs,
    notifications: notificationsEs,
    share: shareEs,
    concerts: concertsEs,
    duels: duelsEs,
    laminas: laminasEs,
  },
  en: {
    common: commonEn,
    home: homeEn,
    catalog: catalogEn,
    errors: errorsEn,
    auth: authEn,
    users: usersEn,
    diary: diaryEn,
    feed: feedEn,
    collection: collectionEn,
    lists: listsEn,
    favorites: favoritesEn,
    wantToListen: wantToListenEn,
    ratings: ratingsEn,
    artistJourney: artistJourneyEn,
    camino: caminoEn,
    quickActions: quickActionsEn,
    onboarding: onboardingEn,
    awards: awardsEn,
    notifications: notificationsEn,
    share: shareEn,
    concerts: concertsEn,
    duels: duelsEn,
    laminas: laminasEn,
  },
};

/** Envuelve `ui` con el proveedor de i18n; sirve también para `rerender` (que no conserva el de `renderWithIntl`). */
export function withIntl(
  ui: ReactNode,
  locale: "es" | "en" = "es",
  options: { timeZone?: string } = {},
): ReactNode {
  return (
    <NextIntlClientProvider
      locale={locale}
      timeZone={options.timeZone}
      messages={messagesByLocale[locale]}
    >
      {ui}
    </NextIntlClientProvider>
  );
}

export function renderWithIntl(
  ui: ReactNode,
  locale: "es" | "en" = "es",
  options: { timeZone?: string } = {},
): RenderResult {
  return render(withIntl(ui, locale, options));
}
