import crypto from "node:crypto";

import { CONFIG } from "../config.server";

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12;
const AUTH_TAG_LENGTH = 16;

function getKey(): Buffer {
  const raw = CONFIG.encryptionKey;
  if (!raw || raw.length < 16) {
    throw new Error(
      "ENCRYPTION_KEY must be set and at least 16 characters (use a long random string)"
    );
  }
  
  return crypto.createHash("sha256").update(raw, "utf8").digest();
}

export type EncryptionService = {
  encrypt: (plaintext: string) => string;
  decrypt: (ciphertext: string) => string | null;
};

export function getEncryptionService(): EncryptionService {
  const key = getKey();

  return {
    encrypt(plaintext: string): string {
      const iv = crypto.randomBytes(IV_LENGTH);
      const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
      const enc = Buffer.concat([
        cipher.update(plaintext, "utf8"),
        cipher.final(),
      ]);
      const tag = cipher.getAuthTag();
      return Buffer.concat([iv, tag, enc]).toString("base64");
    },

    decrypt(ciphertext: string): string | null {
      try {
        const buf = Buffer.from(ciphertext, "base64");
        if (buf.length < IV_LENGTH + AUTH_TAG_LENGTH) return null;
        const iv = buf.subarray(0, IV_LENGTH);
        const tag = buf.subarray(IV_LENGTH, IV_LENGTH + AUTH_TAG_LENGTH);
        const enc = buf.subarray(IV_LENGTH + AUTH_TAG_LENGTH);
        const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
        decipher.setAuthTag(tag);
        return decipher.update(enc).toString("utf8") + decipher.final("utf8");
      } catch {
        return null;
      }
    },
  };
}
