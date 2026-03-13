import { useTranslation } from "react-i18next";
import { useState, useEffect, useRef } from "react";
import { boundary } from "@shopify/shopify-app-react-router/server";
import type { LoaderFunctionArgs, ActionFunctionArgs, HeadersFunction } from "react-router";
import { useLoaderData, useActionData, useNavigation, useRevalidator, Form, redirect } from "react-router";

import { i18next } from "../i18n.server";
import { authenticate } from "../shopify.server";

import { AppPage } from "../pages";
import { IconDocument, IconFolder, IconShield, IconMessage } from "../components/icons";
import { Badge, Banner, Button, FeatureCard, FeedbackCard, Hero, LinkButton, Section } from "../components";

import { sessionStorage } from "../services/session";
import { getAuthenticationService } from "../services/oauth";
import { getWebhookEventPublisher } from "../services/webhook.events";
import { getAuthEventPublisher } from "../services/auth.events";

import { URLS } from "../config";

const authService = getAuthenticationService();
const webhookEvents = getWebhookEventPublisher();
const authEvents = getAuthEventPublisher();

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const url = new URL(request.url);
  const t = await i18next.getFixedT(request);

  const userId = await sessionStorage.findUserBySessionId(session.id);
  const { exists: hasTokens } = userId
    ? await authService.tokenExists(userId)
    : { exists: false };

  return {
    success: url.searchParams.get("success") === "true",
    error: url.searchParams.get("error"),
    message: url.searchParams.get("message"),
    shop: session.shop,
    hasTokens,
    userId: userId ?? null,
    connectedMessage: t("banner.connected"),
    disconnectedMessage: t("banner.disconnected"),
  };
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const formData = await request.formData();
  const intent = formData.get("intent");

  const userId = await sessionStorage.findUserBySessionId(session.id);
  if (!userId) return redirect("/app?error=User ID not found");

  if (intent === "connect") {
    try {
      const redirectUri = `${new URL(request.url).origin}/api/oauth`;
      const state = await authService.createOAuthState(userId, redirectUri);
      return { authUrl: authService.buildAuthUrl(state) };
    } catch (error) {
      return { error: error instanceof Error ? error.message : "Failed to initiate OAuth" };
    }
  }

  if (intent === "disconnect") {
    try {
      await authService.deleteToken(userId);
      webhookEvents.publish("auth.disconnected", null, { userId });
      authEvents.publish("disconnected", userId);
      return { disconnected: true };
    } catch (error) {
      return { error: error instanceof Error ? error.message : "Failed to disconnect" };
    }
  }

  return null;
};

export default function Index() {
  const { revalidate } = useRevalidator();
  const loaderData = useLoaderData<typeof loader>();
  const actionData = useActionData<typeof action>();
  const navigation = useNavigation();
  const { t } = useTranslation();

  const revalidateRef = useRef(revalidate);
  revalidateRef.current = revalidate;

  const [error, setError] = useState<string | null>(null);
  const [bannerFading, setBannerFading] = useState(false);
  const [openedAuthUrl, setOpenedAuthUrl] = useState<string | null>(null);

  const {
    success,
    message: loaderMessage,
    error: loaderError,
    hasTokens,
    connectedMessage,
    disconnectedMessage,
  } = loaderData;

  const isNavigating = navigation.state === "submitting" || navigation.state === "loading";
  const isConnecting = isNavigating && navigation.formData?.get("intent") === "connect";
  const isDisconnecting = isNavigating && navigation.formData?.get("intent") === "disconnect";

  const bannerMessage =
    loaderMessage ||
    (success ? (hasTokens ? connectedMessage : disconnectedMessage) : null);
  const displayError = error || loaderError;

  useEffect(() => {
    if (!actionData) return;
    if ("authUrl" in actionData && actionData.authUrl && actionData.authUrl !== openedAuthUrl) {
      setOpenedAuthUrl(actionData.authUrl);
      window.open(actionData.authUrl, "_blank", "noopener,noreferrer");
    }
    if ("error" in actionData && actionData.error) {
      setError(actionData.error);
    }
  }, [actionData, openedAuthUrl]);

  useEffect(() => {
    if (hasTokens) setOpenedAuthUrl(null);
  }, [hasTokens]);

  useEffect(() => {
    const es = new EventSource("/api/onlyoffice/events");
    const handleAuth = () => revalidateRef.current();
    es.addEventListener("auth", handleAuth);
    es.onerror = () => {};
    return () => {
      es.removeEventListener("auth", handleAuth);
      es.close();
    };
  }, []);

  useEffect(() => {
    if (!bannerMessage) return;
    setBannerFading(false);
    const fade = setTimeout(() => setBannerFading(true), 2700);
    return () => clearTimeout(fade);
  }, [bannerMessage]);

  useEffect(() => {
    if (!error) return;
    const timeout = setTimeout(() => setError(null), 5000);
    return () => clearTimeout(timeout);
  }, [error]);

  const connectButtonLabel = isDisconnecting
    ? t("hero.button.disconnecting")
    : isConnecting
    ? t("hero.button.connecting")
    : hasTokens
    ? t("hero.button.disconnect")
    : t("hero.button.connect");

  const features = [
    {
      icon: IconDocument,
      title: t("features.documents.title"),
      description: t("features.documents.description"),
      iconBg: "#e8f0fe",
      iconColor: "#4285f4",
    },
    {
      icon: IconFolder,
      title: t("features.rooms.title"),
      description: t("features.rooms.description"),
      iconBg: "#fff4f0",
      iconColor: "#ff6f3d",
    },
    {
      icon: IconShield,
      title: t("features.security.title"),
      description: t("features.security.description"),
      iconBg: "#e6f7ee",
      iconColor: "#34a853",
    },
  ];

  return (
    <AppPage>
      {bannerMessage && <Banner type="success" message={bannerMessage} fading={bannerFading} />}
      {displayError && <Banner type="error" message={displayError} onDismiss={() => setError(null)} />}

      <Hero
        label={t("hero.label")}
        title={<>{t("hero.title")}</>}
        description={t("hero.description")}
      >
        <div className="hero__connection">
          <Badge variant="connected" dot exiting={!hasTokens}>
            {t("hero.badge")}
          </Badge>
          <Form method="post">
            <input type="hidden" name="intent" value={hasTokens ? "disconnect" : "connect"} />
            <Button variant="white" type="submit" loading={isConnecting || isDisconnecting}>
              {connectButtonLabel}
            </Button>
          </Form>
        </div>
      </Hero>

      <Section heading={t("sections.features")}>
        <div className="features">
          {features.map((f) => (
            <FeatureCard key={f.title} {...f} />
          ))}
        </div>
      </Section>

      <Section heading={t("sections.feedback")}>
        <FeedbackCard
          icon={IconMessage}
          iconBg="#f0f0ff"
          iconColor="#5c6ac4"
          title={t("feedback.title")}
          description={t("feedback.description")}
        >
          <LinkButton variant="primary" href={URLS.uservoice}>
            {t("feedback.links.share")}
          </LinkButton>
          <LinkButton variant="outline" href={URLS.helpCenter}>
            {t("feedback.links.helpCenter")}
          </LinkButton>
          <LinkButton variant="outline" href={URLS.docspace}>
            {t("feedback.links.docspace")}
          </LinkButton>
        </FeedbackCard>
      </Section>
    </AppPage>
  );
}

export const headers: HeadersFunction = (headersArgs) => boundary.headers(headersArgs);
