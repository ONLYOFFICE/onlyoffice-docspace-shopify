// Smoke tests for logic that silently breaks existing installs when changed.
// Run: npm run test:smoke   (no DB, Redis, Shopify or DocSpace needed)
import { test } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";

// config.server.ts throws on missing env — provide dummy values BEFORE importing it.
process.env.ENCRYPTION_KEY ??= "smoke-test-encryption-key-0123456789";
process.env.DOCSPACE_CLIENT_ID ??= "smoke-client";
process.env.DOCSPACE_CLIENT_SECRET ??= "smoke-secret";
process.env.DOCSPACE_REDIRECT_URI ??= "https://example.test/api/oauth";
process.env.DOCSPACE_WEBHOOK_SECRET = "smoke-webhook-secret";

const { parseOrder } = await import("app/utils/order");
const { FileSanitizer, ALLOWED_EXTENSIONS } = await import("app/utils/file");
const { JwtDecoder } = await import("app/utils/jwt");
const { SignatureVerifier } = await import("app/utils/signature");
const { getEncryptionService } = await import("app/services/encryption");
const shared = await import("../../extensions/shared/src/helpers.js");

const jwt = (payload: object) =>
  ["e30", Buffer.from(JSON.stringify(payload)).toString("base64url"), "sig"].join(".");

test("room tag format: order-<numeric id> (changing it orphans existing rooms)", () => {
  assert.deepEqual(parseOrder("gid://shopify/Order/5551234"), {
    orderIdShort: "5551234",
    roomTag: "order-5551234",
  });
  assert.equal(parseOrder("42").roomTag, "order-42");
});

test("server and extension agree on order id extraction", () => {
  const gid = "gid://shopify/Order/77";
  assert.equal(shared.extractOrderId({ selected: [{ id: gid }] }), gid);
  assert.equal(shared.extractOrderId(null), null);
  assert.equal(parseOrder(shared.extractOrderId({ selected: [{ id: gid }] })!).roomTag, "order-77");
});

test("file name sanitizer: server and extension behave identically", () => {
  const cases = ['  ..inv<o>ice:"1"?.docx ', "", "a/b\\c|d.xlsx", "x".repeat(300)];
  for (const c of cases) assert.equal(FileSanitizer.sanitize(c), shared.sanitizeFilename(c));
  assert.equal(FileSanitizer.sanitize(""), "Untitled");
  assert.equal(FileSanitizer.sanitize("a/b.docx"), "ab.docx");
});

test("only docx/xlsx/pptx can be created", () => {
  assert.deepEqual([...ALLOWED_EXTENSIONS], ["docx", "xlsx", "pptx"]);
  assert.ok(FileSanitizer.hasValidExtension("Report.DOCX", ALLOWED_EXTENSIONS));
  assert.ok(!FileSanitizer.hasValidExtension("evil.exe", ALLOWED_EXTENSIONS));
});

test("tenant URL is derived from access token aud", () => {
  assert.equal(JwtDecoder.extractTenant(jwt({ aud: "acme" })), "https://acme.onlyoffice.com");
  assert.equal(JwtDecoder.extractTenant(jwt({ aud: "https://docs.acme.io" })), "https://docs.acme.io");
  assert.equal(JwtDecoder.extractTenant(jwt({ aud: ["https://a.example", "x"] })), "https://a.example");
  assert.throws(() => JwtDecoder.extractTenant("not-a-jwt"));
});

test("webhook signature: sha256=<hmac hex> in x-docspace-signature-256", () => {
  const body = JSON.stringify({ event: { trigger: "file.created" } });
  const sig = "sha256=" + crypto.createHmac("sha256", "smoke-webhook-secret").update(body).digest("hex");
  const req = (h?: string) =>
    new Request("https://x.test/api/webhook", {
      method: "POST",
      headers: h ? { "x-docspace-signature-256": h } : {},
    });
  assert.ok(SignatureVerifier.verify(req(sig), body));
  assert.ok(SignatureVerifier.verify(req(sig.toUpperCase().replace("SHA256", "sha256")), body));
  assert.ok(!SignatureVerifier.verify(req(), body));
  assert.ok(!SignatureVerifier.verify(req(sig), body + " "));
});

test("token encryption round-trips; foreign ciphertext is rejected", () => {
  const enc = getEncryptionService();
  const c = enc.encrypt("access-token-value");
  assert.notEqual(c, "access-token-value");
  assert.equal(enc.decrypt(c), "access-token-value");
  assert.equal(enc.decrypt("plain-legacy-value"), null); // callers fall back to raw value
});

test("webUrl loses ?version= so the latest file revision opens", () => {
  assert.equal(
    shared.stripVersionParam("https://t.onlyoffice.com/doceditor?fileid=1&version=3"),
    "https://t.onlyoffice.com/doceditor?fileid=1",
  );
});
