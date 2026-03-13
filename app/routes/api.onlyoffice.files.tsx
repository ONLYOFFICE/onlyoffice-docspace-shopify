import type { LoaderFunctionArgs, ActionFunctionArgs, HeadersFunction } from "react-router";

import { getDocSpaceService } from "../services/docspace";

import { json, cors } from "../utils/http";
import { parseOrder } from "../utils/order";
import { CORS_HEADERS } from "../utils/header";

const docSpaceService = getDocSpaceService();

export const loader = async ({ request }: LoaderFunctionArgs) => {
  if (request.method === "OPTIONS") return cors();

  try {
    const url = new URL(request.url);
    const orderId = url.searchParams.get("orderId");
    const page = Math.max(0, parseInt(url.searchParams.get("page") || "0", 10));
    const count = Math.min(10, Math.max(1, parseInt(url.searchParams.get("count") || "10", 10)));

    if (!orderId) return json({ files: [], error: "Order ID is required" }, 400);

    const result = await docSpaceService.resolveContext(request);
    if (!result.ok) return json({ files: [], error: result.error }, result.status);

    const { context } = result;
    const { orderIdShort, roomTag } = parseOrder(orderId);

    let roomExists = await docSpaceService.tagExists(context.tenantUrl, roomTag, context.accessToken);
    if (!roomExists && await context.refreshToken()) {
      roomExists = await docSpaceService.tagExists(context.tenantUrl, roomTag, context.accessToken);
    }

    let room = roomExists
      ? await docSpaceService.findRoom(context.tenantUrl, roomTag, `Order ${orderIdShort}`, context.accessToken)
      : null;

    if (!room && roomExists && await context.refreshToken()) {
      room = await docSpaceService.findRoom(context.tenantUrl, roomTag, `Order ${orderIdShort}`, context.accessToken);
    }

    const roomId = room?.id ?? null;
    let files: Awaited<ReturnType<typeof docSpaceService.getFiles>>["files"] = [];
    let total = 0;

    if (roomId) {
      const startIndex = page * count;
      let filesResult = await docSpaceService.getFiles(context.tenantUrl, roomId, context.accessToken, { startIndex, count });

      if (filesResult.files.length === 0 && filesResult.total === 0 && await context.refreshToken()) {
        filesResult = await docSpaceService.getFiles(context.tenantUrl, roomId, context.accessToken, { startIndex, count });
      }

      files = filesResult.files;
      total = filesResult.total;
    }

    const totalPages = Math.ceil(total / count);

    return json({
      files,
      roomExists,
      roomId,
      roomTag,
      tenantUrl: context.tenantUrl,
      pagination: { page, count, total, totalPages },
      message: roomExists ? `Room [${roomTag}] exists` : `Room [${roomTag}] not found`,
    });
  } catch (error) {
    if (error instanceof Response) throw error;
    return json(
      { files: [], error: error instanceof Error ? error.message : "Failed to fetch files" },
      500,
    );
  }
};

export const action = async ({ request }: ActionFunctionArgs) => {
  if (request.method === "OPTIONS") return cors();
  if (request.method === "DELETE") {
    try {
      const body = await request.json();
      const fileId = body.fileId;

      if (!fileId || typeof fileId !== "number") {
        return json({ error: "fileId is required and must be a number" }, 400);
      }

      const result = await docSpaceService.resolveContext(request);
      if (!result.ok) return json({ error: result.error }, result.status);

      const { context } = result;

      let deleted = await docSpaceService.deleteFile(context.tenantUrl, fileId, context.accessToken);

      if (!deleted && await context.refreshToken()) {
        deleted = await docSpaceService.deleteFile(context.tenantUrl, fileId, context.accessToken);
      }

      if (!deleted) {
        return json({ error: "Failed to delete file" }, 500);
      }

      return json({ success: true, fileId });
    } catch (error) {
      if (error instanceof Response) throw error;
      return json(
        { error: error instanceof Error ? error.message : "Failed to delete file" },
        500,
      );
    }
  }

  return json({ error: "Method not allowed" }, 405);
};

export const headers: HeadersFunction = () => CORS_HEADERS;
