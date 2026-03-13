import type { LoaderFunctionArgs, HeadersFunction } from "react-router";

import { authenticate } from "../shopify.server";
import { sessionStorage } from "../services/session";
import { getAuthenticationService } from "../services/oauth";
import { getDocSpaceService } from "../services/docspace";

import { json, cors } from "../utils/http";
import { CORS_HEADERS } from "../utils/header";

const authenticationService = getAuthenticationService();
const docSpaceService = getDocSpaceService();

export const loader = async ({ request }: LoaderFunctionArgs) => {
  if (request.method === "OPTIONS") return cors();

  try {
    const { session } = await authenticate.admin(request);
    const userId = await sessionStorage.findUserBySessionId(session.id);
    const { exists: hasTokens } = userId
      ? await authenticationService.tokenExists(userId)
      : { exists: false };

    let tenantUrl: string | null = null;
    if (hasTokens && userId) {
      const token = await authenticationService.getToken(userId);
      if (token?.accessToken) {
        tenantUrl = docSpaceService.extractTenantUrl(token.accessToken) ?? null;
      }
    }

    return json({ hasTokens, userId: userId ?? null, tenantUrl });
  } catch (error) {
    return json({
      hasTokens: false,
      userId: null,
      tenantUrl: null,
      error: error instanceof Error ? error.message : "Authentication failed",
    }, 401);
  }
};

export const headers: HeadersFunction = () => CORS_HEADERS;
