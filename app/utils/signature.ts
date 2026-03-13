import crypto from "crypto";
import { CONFIG } from "../config.server";

const createHmacSignature = (secret: string, payload: string): string =>
  `sha256=${crypto.createHmac("sha256", secret).update(payload).digest("hex")}`;

const timingSafeCompare = (a: string, b: string): boolean => {
  if (a.length !== b.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
  } catch {
    return false;
  }
};

export const SignatureVerifier = {
  verify(request: Request, body: string): boolean {
    const secret = CONFIG.docspace.webhookSecret;
    if (!secret) return true;

    const signature = request.headers.get("x-docspace-signature-256");
    if (!signature) return false;

    const expected = createHmacSignature(secret, body);
    return timingSafeCompare(signature.toLowerCase(), expected.toLowerCase());
  },
};
