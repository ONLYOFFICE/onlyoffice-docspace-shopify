import type { LoaderFunctionArgs } from "react-router";

import { getWebhookEventPublisher } from "../services/webhook.events";
import { getAuthEventPublisher } from "../services/auth.events";
import { getAuthenticationService } from "app/services/oauth";

import { renderTemplate, htmlResponse } from "../utils/template";
import { Optional } from "app/utils/optional";

const authenticationService = getAuthenticationService();
const webhookEventPublisher = getWebhookEventPublisher();
const authEventPublisher = getAuthEventPublisher();

const REDIRECT_TEXTS = {
  successTitle: "Connected to DocSpace",
  errorTitle: "Connection Failed",
  action: "Close",
};

function validateParameters({
  error,
  errorDescription,
  code,
  state,
}: {
  error: Optional<string>;
  errorDescription: Optional<string>;
  code: Optional<string>;
  state: Optional<string>;
}): Optional<string> {
  if (error)
    return errorDescription || error || "OAuth authorization failed";

  if (!code)
    return "No authorization code received";

  if (!state)
    return "Invalid state parameter";

  return null;
}

function renderPage(success: boolean, message: string): Response {
  return htmlResponse(renderTemplate("redirect.html", {
    title: success ? REDIRECT_TEXTS.successTitle : REDIRECT_TEXTS.errorTitle,
    successTitle: REDIRECT_TEXTS.successTitle,
    errorTitle: REDIRECT_TEXTS.errorTitle,
    action: REDIRECT_TEXTS.action,
    message,
    successClass: success ? "status-card__section--visible" : "",
    errorClass: success ? "" : "status-card__section--visible",
  }));
}

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const url = new URL(request.url);
  const { error, errorDescription, code, state } = Object.fromEntries(url.searchParams.entries());
  const validationError = validateParameters({ error, errorDescription, code, state });
  if (validationError) return renderPage(false, validationError);

  try {
    const validatedState = await authenticationService.findUser(state!);
    if (!validatedState.valid)
      return renderPage(false, validatedState.error);

    const { userId } = validatedState;
    const tokenData = await authenticationService.exchangeCode(code!);
    if (!tokenData)
      return renderPage(false, "Failed to exchange authorization code for token");

    await authenticationService.upsertToken({
      userId,
      state: state!,
      accessToken: tokenData.accessToken,
      refreshToken: tokenData.refreshToken,
      expiresAt: tokenData.expiresAt,
      tokenType: tokenData.tokenType,
      scope: tokenData.scope,
    });

    webhookEventPublisher.publish("auth.connected", null, { userId });
    authEventPublisher.publish("connected", userId);

    return renderPage(true, "Successfully connected to DocSpace");
  } catch (err) {
    return renderPage(false, err instanceof Error ? err.message : "Unknown error occurred");
  }
};
