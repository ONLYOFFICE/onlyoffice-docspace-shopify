import type { IncomingMessage } from "node:http";

import { authenticate } from "./shopify.server";
import { sessionStorage } from "./services/session";

export async function getUserIdFromRequest(
  req: IncomingMessage
): Promise<string | null> {
  try {
    const url = `http://${req.headers.host ?? "localhost"}${req.url ?? "/"}`;
    const request = new Request(url, {
      method: req.method,
      headers: req.headers as HeadersInit,
    });
    const { session } = await authenticate.admin(request);
    const userId = await sessionStorage.findUserBySessionId(session.id);
    return userId ?? null;
  } catch {
    return null;
  }
}
