import { CORS_HEADERS, WEBHOOK_CORS_HEADERS } from "./header";

export const json = <T extends object>(data: T, status = 200) =>
  Response.json(data, { status, headers: CORS_HEADERS });

export const cors = () => new Response(null, { status: 204, headers: CORS_HEADERS });

export const webhookJson = <T extends object>(data: T, status = 200) =>
  Response.json(data, { status, headers: WEBHOOK_CORS_HEADERS });

export const webhookCors = () => new Response(null, { status: 204, headers: WEBHOOK_CORS_HEADERS });