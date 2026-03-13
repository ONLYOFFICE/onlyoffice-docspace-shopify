import type { ActionFunctionArgs, LoaderFunctionArgs } from "react-router";

import { getDocSpaceService } from "../services/docspace";

import { FileSanitizer, ALLOWED_EXTENSIONS } from "../utils/file";
import { json, cors } from "../utils/http";

const docSpaceService = getDocSpaceService();

export const loader = async ({ request }: LoaderFunctionArgs) =>
  request.method === "OPTIONS" ? cors() : json({ error: "Method not allowed" }, 405);

export const action = async ({ request }: ActionFunctionArgs) => {
  if (request.method === "OPTIONS") return cors();

  try {
    const { roomId, title: rawTitle } = await request.json();
    if (!roomId || !rawTitle)
      return json({ error: "roomId and title are required" }, 400);

    const title = FileSanitizer.sanitize(rawTitle);
    if (!FileSanitizer.hasValidExtension(title, ALLOWED_EXTENSIONS))
      return json({ error: "File must be .docx, .xlsx, or .pptx" }, 400);

    const result = await docSpaceService.resolveContext(request);
    if (!result.ok) return json({ error: result.error }, result.status);

    const file = await docSpaceService.withAutoRefresh(result.context, (token, tenant) =>
      docSpaceService.createFile(tenant, roomId, title, token)
    );

    if (!file) return json({ error: "Failed to create file" }, 500);

    return json({ success: true, file });
  } catch {
    return json({ error: "Internal server error" }, 500);
  }
};
