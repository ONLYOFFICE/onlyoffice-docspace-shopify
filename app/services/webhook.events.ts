import { WebhookEvent } from "../types/events";

type WebhookEventPublisher = {
  publish: (trigger: string, roomId: string | number | null, payload: Record<string, unknown>) => void;
};

export const getWebhookEventPublisher = (): WebhookEventPublisher => {
  return Object.freeze({
    publish(
      trigger: string,
      roomId: string | number | null,
      payload: Record<string, unknown>,
    ): WebhookEvent {
      const evt: WebhookEvent = {
        trigger,
        roomId,
        payload,
        timestamp: Date.now(),
      };

      const websocket = (globalThis as any).__wss;
      if (websocket) {
        const message = JSON.stringify(evt);
        for (const client of websocket.clients) {
          if (client.readyState === 1) {
            try { client.send(message); } catch {
            }
          }
        }
      }

      return evt;
    },
  });
};
