# HANDOVER — ONLYOFFICE DocSpace for Shopify

This file contains no secrets — only where they are stored and who has access.

- Repository: `https://git.onlyoffice.com/ONLYOFFICE/onlyoffice-docspace-shopify`
- Branches: `master` (only `Initial commit`), `develop` (+1 commit `feat: initial project`, 2026-03-13, the whole codebase in one commit). History provides no context.

---

## 0. Project status (read first)

**Development stage — the app is not published and there is no production deployment:**
- The domain hard-coded in `shopify.app.toml` and `extensions/shared/src/constants.js` matches `TUNNEL_URL` in the author's local `.env` — it is the developer's tunnel, not production.
- Things the Shopify App Store requires are missing: compliance webhooks, justified scopes, README. Template leftovers remain.
- No CI, no tests (except the smoke tests added during handover), no versioning, no DB migrations.

The P0 blockers in §6 must be fixed before the first App Store submission.

## 1. Integration type

**Standalone service (embedded Shopify app) plus blocks embedded into Shopify Admin.**

| Part | Location | What it does |
|---|---|---|
| Backend + embedded page `/app` | `app/`, `server.mjs` (React Router 7 + Express, SSR) | DocSpace OAuth, token storage (MySQL, AES-256-GCM), proxy to the DocSpace API, DocSpace webhook receiver, WebSocket `/ws/events` and SSE for live updates, rate limiting (Redis) |
| 3 Admin UI extensions, target `admin.order-details.block.render` | `extensions/onlyoffice-{room,creation,upload}-block` | Blocks on the order details page |
| Shared extension code | `extensions/shared/src` (alias `@shared/*`) | API client, hooks, components |

Infrastructure: Node server + MySQL 8.4 + Redis 7 (`deployment/`, Docker Compose). Shopify talks to `application_url`.

**ONLYOFFICE products: DocSpace only.** Docs/Workspace are not used directly. The `@onlyoffice/document-editor-react` dependency is unused.
- OAuth 2.0 Authorization Code: `https://oauth.onlyoffice.com/oauth2/{authorize,token}` (overridable via `DOCSPACE_AUTHORIZE_URL` / `DOCSPACE_TOKEN_URL`). Scope: `files:write files:read rooms:read accounts.self:read rooms:write`.
- The tenant URL is taken from the access token's `aud` claim (`app/utils/jwt.ts`). If it is not a URL, `https://<aud>.onlyoffice.com` is built.
- REST `api/2.0`: rooms (create a `PublicRoom` tagged `order-<id>`, find by tag/title), files (list, create, upload, delete).
- DocSpace webhooks → `POST /api/webhook` (HMAC-SHA256, header `x-docspace-signature-256`) → broadcast over WebSocket.
- Editing: the file's `webUrl` opens in a new DocSpace tab; there is no embedded editor.

**Versions:**
- Shopify Admin API `October25` (`app/shopify.server.ts`, `.graphqlrc.ts`). Extensions `api_version = "2025-10"`, `@shopify/ui-extensions 2025.10.x`. Webhooks in `shopify.app.toml` use `2026-04` (mismatch, see §6).
- DocSpace: cloud `*.onlyoffice.com` only. There is one OAuth server per deployment and the tenant fallback is `.onlyoffice.com`. Self-hosted would only work as a separate deployment with overridden OAuth URLs and a full URL in `aud`. The minimum DocSpace version and whether self-hosted support is needed are not known.

## 2. Key features

1. **Connect DocSpace** (page `/app`): Connect → OAuth in a new tab → `/api/oauth` stores the tokens → the page refreshes via SSE `/api/onlyoffice/events`. Disconnect deletes the tokens.
   Tokens belong to a **Shopify staff member**, not to the shop (`useOnlineTokens: true`, keyed by `Session.userId`). Each staff member connects their own DocSpace. A room created by one staff member is visible to another only if that person has access to the room in DocSpace (otherwise the block shows "no room").
2. **"ONLYOFFICE Files" block** (`onlyoffice-room-block`): no room → "Create Room" (`Order <id>`, tag `order-<id>`, type `PublicRoom`); room exists → file table (3 per page), open/delete, link to the room. Live updates via webhooks.
3. **File creation block** (`onlyoffice-creation-block`): docx/xlsx/pptx → created in the order's room and opened in DocSpace.
4. **Upload block** (`onlyoffice-upload-block`): drop zone → upload into the order's room.
5. **Rate limiting**: 100 requests per 15 min per Shopify user (falls back to IP), Redis-backed, localized 429 page. Limit is 500 in dev (`RATE_LIMIT_MAX`).
6. **Localization**: 18 languages (`app/locales`, `extensions/*/locales`; the list lives in `app/i18n.ts` and `limiter.server.mjs`).

Blocks 3 and 4 do not create rooms — without a room they show "No room"; block 2 must be used first.

## 3. Build

- Node `>=20.19 <22 || >=22.12` (`engine-strict=true`). Docker uses `node:22-alpine`. Shopify CLI 3.x (verified with 3.90).
- npm workspaces (`extensions/*`), `.npmrc`: `shamefully-hoist=true`. **No private repositories or dependencies** — everything comes from public npm.
- Local dev:
  1. `docker compose -f deployment/docker-compose.common.yml --env-file .env up -d` (MySQL + Redis)
  2. `.env` based on `.env.example`
  3. a tunnel to your own domain, `npm run dev:tunnel` with `TUNNEL_URL`. `automatically_update_urls_on_dev = false`, so URLs in `shopify.app.toml` are edited by hand.
  4. dev command from `shopify.web.toml`: `prisma db push --accept-data-loss` + `react-router dev` on port 4000.
- `npm run build` builds only the web part (`build/`). Extensions are built by Shopify CLI during `dev`/`deploy`.
- **No Prisma migrations** (`prisma/migrations` does not exist). The schema is applied with `prisma db push` (dev and the prod compose file). The `setup` script (`prisma migrate deploy`) effectively does nothing.
- Non-standard: a custom `server.mjs` (Express) instead of `react-router-serve`, for WebSocket, rate limiting and CORS. In dev the same logic is duplicated as plugins in `vite.config.ts`. Change both.
- `npm run typecheck` passes. `npm run lint` reports 67 errors on the original code (baseline).
- `npm run test:smoke` — smoke tests (see §8). No CI.
- A comment in `shopify.app.toml` refers to `npm run setup:shopify-toml`. This is an unfinished generator of the toml from `.env`: the script does not exist, `scripts/` is empty, and the comment is uncommitted. For now the toml is edited by hand.

## 4. Marketplace publishing

Not yet submitted to any marketplace (see §0).

### Where access and secrets are stored
| What | Where | Access |
|---|---|---|
| `SHOPIFY_API_KEY` / `SHOPIFY_API_SECRET` | Shopify Partners → Apps → the app whose `client_id` is in `shopify.app.toml` → Client credentials; locally in the author's `.env` | Partner account owner (not known) |
| `DOCSPACE_CLIENT_ID` / `DOCSPACE_CLIENT_SECRET` | The DocSpace tenant where the OAuth app is registered (Settings → Developer Tools → OAuth); locally in `.env` | Not known which tenant / whose account |
| `ENCRYPTION_KEY` | only the author's `.env` (+ `deployment/.env`) | author only. **Losing the key makes every stored token and session unreadable** |
| `DOCSPACE_WEBHOOK_SECRET` | `.env` | author only |
| MySQL/Redis passwords | `.env` / `deployment/.env` | author only |

No secrets are in the repository (`.env` is in `.gitignore`). The project has no secret store (Vault etc.). **Handover action:** move the values from the author's `.env` into the corporate password manager and grant the successor access.

Shopify apps: `.shopify/project.json` lists two apps. The current one is the `client_id` in `shopify.app.toml` (it matches `SHOPIFY_API_KEY` in `.env`). The other is an older or second test app, linked to the same dev store. For production, create a separate app (or a separate `shopify.app.<env>.toml` via `npm run config:link`).

### Shopify App Store
Process (general Shopify practice — there is no project-specific submission experience yet):
1. Fix the P0 items in §6.
2. Deploy the production server on a permanent domain; set it in `shopify.app.toml` and `extensions/shared/src/constants.js`.
3. `shopify app deploy` — a new app version (config + extensions) in Partners.
4. Partners → App → Distribution → Public → fill in the listing: 1200×1200 icon, description, screenshots, **screencast of installation and usage**, privacy policy and support links.
5. Request Protected Customer Data access only if `read_orders` / `read_customers` remain.
6. Give reviewers a **test DocSpace account** and instructions — the app is useless without an external account.
7. Submit for review. Typically several business days to a couple of weeks; each round of feedback is a new cycle.

Likely rejection reasons for this project:
- missing compliance webhooks `customers/data_request`, `customers/redact`, `shop/redact`;
- excessive scopes without justification (the code currently makes no Admin API calls at all);
- reviewers cannot complete the flow: no test DocSpace, no instructions, DocSpace webhook not configured;
- install/OAuth errors, redirects outside Shopify, broken UI in embedded mode;
- template names (`issue-tracker-action`, `Issue Tracker`, `React Router`).

### ONLYOFFICE marketplace / onlyoffice.com
ONLYOFFICE integrations are usually listed on the onlyoffice.com connectors page and in the Help Center (the UI already links to `helpcenter.onlyoffice.com/docspace`). Ask marketing/PM who owns the page and what materials are needed.

### Server deployment
No production deployment exists. Docker Compose is prepared: `npm run docker:up:d` (builds the image, runs `prisma db push`, starts `node server.mjs` on 4000). TLS termination and the reverse proxy are outside the repository. The proxy must pass WebSocket `/ws/events` and must not buffer SSE.

### Release procedure
Order matters: the extensions call the server via the hard-coded `APP_URL`, so **the server goes first**. Every external or irreversible step (server deploy, `shopify app deploy`/`release`, App Store submission, push/tag) needs an explicit go-ahead.

1. **Pre-checks:** clean `git status`; `npm ci`; `npm run typecheck` (0 errors); `npm run test:smoke` (all pass); `npm run lint` (not above the 67-error baseline); `npm run build`.
2. **Config:** no dev/tunnel domain left in `shopify.app.toml` or `extensions/shared/src/constants.js`: `application_url`, `[auth].redirect_urls` and `APP_URL` point to the production domain. `api_version` values are aligned. `scopes` in the toml match `SCOPES` in the production env.
3. **Version:** there is no versioning yet — bump `version` in the root and `extensions/*/package.json`, add a `CHANGELOG.md` entry.
4. **Server** (on the production host):
   - back up MySQL (`docker compose exec mysql mysqldump -uroot -p shopify_onlyoffice > backup-$(date +%F).sql`);
   - check the production `.env`: all keys from `.env.example`, `NODE_ENV=production`, non-empty `DOCSPACE_WEBHOOK_SECRET`, and the **same** `ENCRYPTION_KEY` as before;
   - `git pull` → `npm run docker:up:d`. If `prisma/schema.prisma` changed, review the diff first — `db push` can drop columns;
   - `npm run docker:logs` should show a clean start;
   - run `SMOKE_BASE_URL=https://<prod-host> SMOKE_WEBHOOK_SECRET=<from password manager> npm run test:smoke` — 13 tests should pass.
5. **Shopify app version:** `npm run config:use` (if several configs exist) → `npm run deploy -- --no-release` → check on the dev store → `npx shopify app release --version=<name>` (or Release in Partners → App → Versions).
6. **Manual check:** checklist in §8 (at least items 1–7 and 10) on a dev store connected to the production server.
7. **App Store** (first submission or listing changes): steps above, done manually in Partners. Record reviewer feedback in this section.
8. **ONLYOFFICE:** notify whoever owns the onlyoffice.com integration page / Help Center about the new version.
9. **Wrap-up:** merge into `master`, tag `vX.Y.Z`, push. Update this file if the process, access or known issues changed.

## 5. Implicit knowledge (do not touch without a reason)

- **Room tag `order-<numeric order id>`** (`app/utils/order.ts`) plus the fallback title search `Order <id>` (`docspace.ts:findRoom`) is the only link between an order and its room. Changing the format "loses" every existing room.
- **`decryptWithFallback` / `SessionStorage.decrypt`** return the raw string when decryption fails (compatibility with old unencrypted rows). As a result, changing `ENCRYPTION_KEY` does not crash anything visibly — it silently breaks tokens.
- **`withAutoRefresh`**: any failure (`null`), not only a 401, triggers a token refresh and a retry. `api.onlyoffice.files.tsx` does the retries by hand.
- **`globalThis.__wss`** passes the WebSocket server from `server.mjs` / the Vite plugin to route code. Events and SSE are in-memory, so **only one instance can run**.
- **`export { getUserIdFromRequest }` in `app/entry.server.tsx`** is required by `server.mjs`, which loads it from `build/server/index.js` to key the rate limiter. Do not remove it.
- **`logger.server.mjs`** in production suppresses everything on stdout that is not JSON (Prisma/Shopify noise). If logs "disappear", look here.
- **`app/routes/app.tsx`** renders `<Loader/>` until mounted — a workaround for App Bridge hydration issues.
- **`vite.config.ts`**: replaces `HOST` with `SHOPIFY_APP_URL` (a workaround from the Shopify template). HMR goes through port 8002 / client port 443 when tunnelling.
- **`?version=` is stripped from `webUrl`** on the server and in the blocks; otherwise an old revision opens.
- **The blocks' `APP_URL` is hard-coded** in `extensions/shared/src/constants.js`: UI extensions have no `process.env` at runtime, so the fallback always applies. Edit it by hand before a release.
- **The file-name sanitizer is duplicated** in `app/utils/file.ts` and `extensions/shared/src/helpers.js`; keep them identical (a smoke test checks this).
- **The DocSpace webhook is not registered by code.** It is configured manually in DocSpace (Settings → Developer Tools → Webhooks): URL `https://<app>/api/webhook`, secret = `DOCSPACE_WEBHOOK_SECRET`. Without it everything works except live updates.
- `.serena/` is a local Serena MCP config, not part of the project.

## 6. Known issues and tech debt

Every item is confirmed by reading the code.

**P0 — publishing blockers / security**
1. `/ws/events` has no authentication and broadcasts **every** webhook to **every** client — events from any shop/tenant are visible to all. `useFiles` does not filter `file.*` by `roomId`, so a file from another room appears in a different order's list.
2. `/api/onlyoffice/events` (SSE) has no authentication and sends the `userId` of every connection.
3. Missing compliance webhooks `customers/data_request`, `customers/redact`, `shop/redact`.
4. Scopes `read_products, write_products, read_files, write_files, read_customers, read_orders, write_orders` with zero Admin API usage — reduce to the minimum.
5. The developer's tunnel domain is hard-coded in `shopify.app.toml` and `extensions/shared/src/constants.js`.
6. A single webhook secret for the whole app, which would have to be shared with merchants. With an empty `DOCSPACE_WEBHOOK_SECRET`, signatures are not checked at all.
7. Template leftovers: `package.json` name `issue-tracker-action`, metafield `product.metafields.app.issues "Issue Tracker"` in `shopify.app.toml`, `name = "React Router"` in `shopify.web.toml`, no README.

**P1 — bugs**
8. The files block requests `count=100`, the server caps `count ≤ 10`, so at most 10 files are shown (`api.onlyoffice.files.tsx` vs `extensions/shared/src/constants.js:FETCH_LIMIT`).
9. `app/uninstalled` deletes sessions but not `DocSpaceToken` / `DocSpaceState`.
10. CORS `Access-Control-Allow-Origin: *` together with `Allow-Credentials: true`.
11. API version mismatch (webhooks `2026-04`, app and extensions `2025-10`). `restResources` are wired in but unused.

**P2 — tech debt**
12. No Prisma migrations; `db push` in production. Before changing the schema, set up `prisma migrate` with a baseline.
13. In-memory events prevent horizontal scaling (Redis pub/sub needed).
14. No CI. Lint has 67 errors.
15. Unused dependency `@onlyoffice/document-editor-react`.
16. No versioning or CHANGELOG (extensions are `1.0.0`, the root `package.json` has no version).
17. Stale `onlyoffice-block.js` and `onlyoffice-manager-block.js` in `extensions/onlyoffice-room-block/dist/` (not tracked by git).

**Branches and unfinished work:** stash is empty; no local-only branches. `develop` is 1 commit ahead of `master` and not merged. Uncommitted: the comment in `shopify.app.toml` (see §3) and the handover files (this file, `CLAUDE.md`, `tests/smoke`, the `test:smoke` script).

## 7. Plans and commitments

The repository has no roadmap, issues, or mentions of commitments to customers/partners or deadlines. The issue tracker is unknown. Ask the PM / team lead:
- is there a deadline for the Shopify App Store submission, and who was it promised to;
- are there pilot merchants or partners;
- is self-hosted DocSpace needed, and blocks on other pages (product, customer — targets are listed in `shopify.extension.toml`).

A sensible plan based on the code: P0 from §6 → production deployment → App Store submission → P1 → P2.

## 8. Verification

### Automated smoke tests (`tests/smoke/`)
```bash
npm run test:smoke                                   # unit: no DB, Redis, Shopify or DocSpace needed
SMOKE_BASE_URL=https://<host> npm run test:smoke     # + HTTP checks against a running server
SMOKE_BASE_URL=... SMOKE_WEBHOOK_SECRET=... npm run test:smoke   # + webhook → WebSocket
```
They cover: room tag format, server ↔ extension consistency (orderId, sanitizer), JWT → tenant URL, webhook signature, token encryption, `?version=` stripping. Against a running server: `/` redirect, live `/api/webhook`, rejection of unsigned webhooks, no data without a session, webhook delivery to `/ws/events`.
Runner: `vite-node` (already present via `@react-router/dev`), tests use `node:test`, no new dependencies.

### Manual checklist (needs a Shopify dev store + DocSpace)
Cannot be automated: requires logging into Shopify Admin and OAuth into a real DocSpace.

1. [ ] Install: the app installs on the dev store, `/app` opens without errors and without redirect loops.
2. [ ] Connect DocSpace: an OAuth tab opens → after consent, "Connected to DocSpace" → the app page switches to "Connected" by itself (SSE).
3. [ ] "ONLYOFFICE Files" block on an order without a room: "No room" + "Create Room" → room `Order <id>` tagged `order-<id>` appears in DocSpace.
4. [ ] Creation block: docx, xlsx, pptx — the file is created and opens in the DocSpace editor. Invalid characters in the name are stripped.
5. [ ] Upload block: upload a file → success message → the file is in the room.
6. [ ] Live updates (with the DocSpace webhook configured): create/delete a file in DocSpace → the table in Shopify updates without a reload.
7. [ ] Opening a file from the table opens the latest revision. Deleting from the table deletes the file in DocSpace.
8. [ ] The "Open in DocSpace" icon leads to the room.
9. [ ] Pagination with more than 3 files. (Known bug: more than 10 files are not shown.)
10. [ ] Disconnect → all three blocks show "Connect your DocSpace account".
11. [ ] Expired access token: wait for expiry (or corrupt `expiresAt`/the token in the DB) → operations succeed thanks to the refresh.
12. [ ] Rate limit: exceeding it returns a localized 429 page/JSON; blocks show "Too many requests".
13. [ ] Localization: switching the admin language (e.g. de, ja) translates the app page and the blocks.
14. [ ] Uninstall: the `app/uninstalled` webhook deletes the shop's sessions.
