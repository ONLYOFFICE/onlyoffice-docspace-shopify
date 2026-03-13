import { resolve } from "node:path";
import Backend from "i18next-fs-backend/cjs";
import { RemixI18Next } from "remix-i18next/server";

import { i18nConfig } from "./i18n";

export const i18next = new RemixI18Next({
  detection: {
    supportedLanguages: i18nConfig.supportedLngs,
    fallbackLanguage: i18nConfig.fallbackLng,
    searchParamKey: "locale",
  },
  i18next: {
    ...i18nConfig,
    backend: {
      loadPath: resolve("./app/locales/{{lng}}.json"),
    },
  },
  plugins: [Backend],
});
