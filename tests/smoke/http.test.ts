// HTTP/WebSocket smoke tests against a RUNNING server (npm start / docker:up / shopify app dev).
//   SMOKE_BASE_URL=https://your-app-host npm run test:smoke
// Optional: SMOKE_WEBHOOK_SECRET=<value of DOCSPACE_WEBHOOK_SECRET> enables the
// end-to-end check "signed webhook -> broadcast to /ws/events".
// Without SMOKE_BASE_URL every test here is skipped.
import { test } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import WebSocket from "ws";

const BASE = process.env.SMOKE_BASE_URL?.replace(/\/$/, "");
const SECRET = process.env.SMOKE_WEBHOOK_SECRET;
const skip = BASE ? false : "SMOKE_BASE_URL not set";

test("root without ?shop redirects to apps.shopify.com", { skip }, async () => {
  const r = await fetch(`${BASE}/`, { redirect: "manual" });
  assert.ok(r.status >= 300 && r.status < 400, `status ${r.status}`);
  assert.match(r.headers.get("location") ?? "", /apps\.shopify\.com/);
});

test("DocSpace webhook endpoint is alive", { skip }, async () => {
  const r = await fetch(`${BASE}/api/webhook`);
  assert.equal(r.status, 200);
  assert.equal((await r.json()).status, "ok");
});

test("unsigned webhook is rejected (DOCSPACE_WEBHOOK_SECRET must be set on server)", { skip }, async () => {
  const r = await fetch(`${BASE}/api/webhook`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ event: { trigger: "smoke.unsigned" }, payload: {} }),
  });
  assert.equal(r.status, 401, "server accepts unsigned webhooks — webhook secret is empty");
});

test("API without Shopify session does not leak data", { skip }, async () => {
  const auth = await fetch(`${BASE}/api/onlyoffice/authentication`, { redirect: "manual" });
  assert.equal(auth.status, 401);
  assert.equal((await auth.json()).hasTokens, false);

  const files = await fetch(`${BASE}/api/onlyoffice/files?orderId=1`, { redirect: "manual" });
  assert.notEqual(files.status, 200);
});

test("signed webhook is broadcast to /ws/events", { skip: skip || (SECRET ? false : "SMOKE_WEBHOOK_SECRET not set") }, async () => {
  const ws = new WebSocket(`${BASE!.replace(/^http/, "ws")}/ws/events`);
  await new Promise<void>((ok, fail) => { ws.once("open", () => ok()); ws.once("error", fail); });

  const marker = crypto.randomUUID();
  const received = new Promise<any>((ok, fail) => {
    const t = setTimeout(() => fail(new Error("no WS message within 5s")), 5000);
    ws.on("message", (m) => {
      const evt = JSON.parse(String(m));
      if (evt.payload?.marker === marker) { clearTimeout(t); ok(evt); }
    });
  });

  const body = JSON.stringify({ event: { trigger: "smoke.test" }, payload: { marker } });
  const sig = "sha256=" + crypto.createHmac("sha256", SECRET!).update(body).digest("hex");
  const r = await fetch(`${BASE}/api/webhook`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-docspace-signature-256": sig },
    body,
  });
  assert.equal(r.status, 200);

  const evt = await received;
  assert.equal(evt.trigger, "smoke.test");
  ws.close();
});
