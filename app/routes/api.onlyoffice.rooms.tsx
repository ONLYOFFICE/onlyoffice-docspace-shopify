import type { ActionFunctionArgs, LoaderFunctionArgs } from "react-router";

import { getDocSpaceService } from "../services/docspace";
import { getWebhookEventPublisher } from "../services/webhook.events";

import { json, cors } from "../utils/http";
import { parseOrder } from "../utils/order";

import { RoomType } from "../types/docspace";

const docSpaceService = getDocSpaceService();
const webhookEventPublisher = getWebhookEventPublisher();

export const loader = async ({ request }: LoaderFunctionArgs) =>
  request.method === "OPTIONS" ? cors() : json({ error: "Method not allowed" }, 405);

export const action = async ({ request }: ActionFunctionArgs) => {
  if (request.method === "OPTIONS") return cors();

  try {
    const { orderId } = await request.json();
    if (!orderId) return json({ error: "Order ID is required" }, 400);

    const result = await docSpaceService.resolveContext(request);
    if (!result.ok) return json({ error: result.error }, result.status);

    const { orderIdShort, roomTag } = parseOrder(orderId);

    const room = await docSpaceService.withAutoRefresh(result.context, (token, tenant) =>
      docSpaceService.createRoom(tenant, {
        title: `Order ${orderIdShort}`,
        roomType: RoomType.PublicRoom,
        tags: [roomTag],
      }, token)
    );

    if (!room) return json({ error: "Failed to create room" }, 500);

    webhookEventPublisher.publish("room.created", room.id, { roomId: room.id, roomTag });

    return json({ success: true, roomId: room.id, roomTag, message: `Room [${roomTag}] created` });
  } catch {
    return json({ error: "Internal server error" }, 500);
  }
};
