import type { ActionFunctionArgs, LoaderFunctionArgs } from "react-router";

import { getWebhookEventPublisher } from "../services/webhook.events";

import { SignatureVerifier } from "../utils/signature";
import { webhookJson as json, webhookCors as cors } from "../utils/http";

const webhookEventPublisher = getWebhookEventPublisher();

type WebhookPayload = Record<string, unknown>;

const getRoomId = (trigger: string, payload: WebhookPayload): string | number | null => {
  if (trigger.startsWith("file.")) return (payload.folderId ?? payload.rootId ?? null) as string | number | null;
  if (trigger.startsWith("room.")) return (payload.id ?? null) as string | number | null;
  return null;
};

export const loader = async ({ request }: LoaderFunctionArgs) =>
  request.method === "OPTIONS"
    ? cors()
    : json({ status: "ok", message: "DocSpace webhook endpoint is active" });

export const action = async ({ request }: ActionFunctionArgs) => {
  if (request.method !== "POST")
    return json({ error: "Method not allowed" }, 405);

  const rawBody = await request.text();

  if (!SignatureVerifier.verify(request, rawBody))
    return json({ error: "Invalid signature" }, 401);

  let body: WebhookPayload;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return json({ error: "Invalid JSON" }, 400);
  }

  const event = body.event as WebhookPayload | undefined;
  const trigger = (event?.trigger as string) || "unknown";
  const payload = (body.payload || {}) as WebhookPayload;

  const roomId = getRoomId(trigger, payload);
  webhookEventPublisher.publish(trigger, roomId, payload);

  return json({ received: true });
};
