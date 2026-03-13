import type { ActionFunctionArgs, LoaderFunctionArgs } from "react-router";

import { getDocSpaceService } from "../services/docspace";

import { json, cors } from "../utils/http";

const docSpaceService = getDocSpaceService();

export const loader = async ({ request }: LoaderFunctionArgs) =>
  request.method === "OPTIONS" ? cors() : json({ error: "Method not allowed" }, 405);

export const action = async ({ request }: ActionFunctionArgs) => {
  if (request.method === "OPTIONS") return cors();

  try {
    const formData = await request.formData();
    const roomId = formData.get("roomId") as string;
    const file = formData.get("file");

    if (!roomId) return json({ error: "roomId is required" }, 400);
    if (!file || !(file instanceof File) || file.size === 0)
      return json({ error: "No file provided" }, 400);

    const result = await docSpaceService.resolveContext(request);
    if (!result.ok) return json({ error: result.error }, result.status);

    const uploaded = await docSpaceService.withAutoRefresh(result.context, (token, tenant) =>
      docSpaceService.uploadFile(tenant, roomId, file, token)
    );

    if (!uploaded) return json({ error: "Upload failed" }, 500);

    return json({ success: true, file: uploaded });
  } catch {
    return json({ error: "An unexpected error occurred" }, 500);
  }
};
