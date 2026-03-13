import type { LoaderFunctionArgs } from "react-router";

import { getAuthEventPublisher } from "../services/auth.events";

import { SSE_HEADERS } from "../utils/header";

import type { AuthEvent } from "app/types/events";

const authEventPublisher = getAuthEventPublisher();
const encoder = new TextEncoder();
const HEARTBEAT_INTERVAL = 30_000;

const formatSSE = (event: string, data: unknown) =>
  `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;

export const loader = ({ request }: LoaderFunctionArgs) => {
  const stream = new ReadableStream({
    start(controller) {
      const send = (msg: string) => controller.enqueue(encoder.encode(msg));
      const safeSend = (event: string, data: unknown) => {
        try { send(formatSSE(event, data)); } catch { cleanup(); }
      };

      send(formatSSE("connected", { message: "stream established" }));

      const heartbeat = setInterval(() => safeSend("heartbeat", { ts: Date.now() }), HEARTBEAT_INTERVAL);
      const unsubscribe = authEventPublisher.subscribe((event: AuthEvent) => safeSend("auth", event));

      const cleanup = () => {
        clearInterval(heartbeat);
        unsubscribe();
        try { controller.close(); } catch {}
      };

      request.signal.addEventListener("abort", cleanup);
    },
  });

  return new Response(stream, { headers: SSE_HEADERS });
};
