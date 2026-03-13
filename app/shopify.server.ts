import {
  ApiVersion,
  AppDistribution,
  shopifyApp,
} from "@shopify/shopify-app-react-router/server";
import "@shopify/shopify-app-react-router/adapters/node";
import { LogSeverity } from "@shopify/shopify-api";
import { restResources } from "@shopify/shopify-api/rest/admin/2025-10";

import { logger } from "./logger.server";
import { sessionStorage as appSessionStorage } from "./services/session";

const shopify = shopifyApp({
  restResources: restResources,
  apiKey: process.env.SHOPIFY_API_KEY,
  apiSecretKey: process.env.SHOPIFY_API_SECRET || "",
  apiVersion: ApiVersion.October25,
  scopes: process.env.SCOPES?.split(","),
  appUrl: process.env.SHOPIFY_APP_URL || "",
  authPathPrefix: "/auth",
  sessionStorage: appSessionStorage,
  distribution: AppDistribution.AppStore,
  useOnlineTokens: true,
  future: {
    expiringOfflineAccessTokens: true,
  },
  logger: {
    level: LogSeverity.Debug,
    log: async (severity, message) => {
      const msg = message.replace(/^\[shopify-\w+\/\w+\]\s*/, "");
      if (severity === LogSeverity.Error) logger.error({ source: "shopify" }, msg);
      else if (severity === LogSeverity.Warning) logger.warn({ source: "shopify" }, msg);
      else logger.debug({ source: "shopify" }, msg);
    },
  },
  ...(process.env.SHOP_CUSTOM_DOMAIN
    ? { customShopDomains: [process.env.SHOP_CUSTOM_DOMAIN] }
    : {}),
});

export default shopify;
export const apiVersion = ApiVersion.October25;
export const addDocumentResponseHeaders = shopify.addDocumentResponseHeaders;
export const authenticate = shopify.authenticate;
export const unauthenticated = shopify.unauthenticated;
export const login = shopify.login;
export const registerWebhooks = shopify.registerWebhooks;
export const sessionStorage = shopify.sessionStorage;
