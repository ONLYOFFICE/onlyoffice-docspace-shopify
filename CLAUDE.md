# CLAUDE.md

Embedded Shopify app + 3 Admin UI extensions that link Shopify orders to ONLYOFFICE DocSpace rooms.
Details, design decisions, tech debt, publishing and the release procedure are in `HANDOVER.md`.

## Commands
```bash
npm install                      # Node >=20.19 <22 || >=22.12 (engine-strict)
docker compose -f deployment/docker-compose.common.yml --env-file .env up -d   # MySQL + Redis for dev
npm run dev:tunnel               # shopify app dev through your own tunnel (TUNNEL_URL in .env)
npm run typecheck                # must be clean
npm run test:smoke               # smoke tests (unit); add SMOKE_BASE_URL=... for HTTP checks
npm run lint                     # 67 errors baseline — do not add new ones
npm run build                    # web part only → build/
npm start                        # production server server.mjs (needs build/)
npm run docker:up:d              # production stack in Docker
```

## Structure
- `server.mjs` — production Express server: rate limiting (Redis), CORS, WebSocket `/ws/events`, React Router handler.
  `vite.config.ts` repeats the same for dev — **change one, change the other**.
- `app/routes/` — flat routes. `api.onlyoffice.*` — API for the blocks, `api.oauth` — DocSpace OAuth callback,
  `api.webhook` — DocSpace webhooks, `webhooks.app.*` — Shopify webhooks, `app._index` — settings page.
- `app/services/` — `docspace.ts` (DocSpace REST), `oauth.ts` (tokens), `session.ts` (Shopify sessions, encryption), `encryption.ts`.
- `extensions/onlyoffice-{room,creation,upload}-block/` — Preact blocks on the order page; shared code in `extensions/shared/src` (alias `@shared/*`).
- `app/locales/*.json`, `extensions/*/locales/*.json` — 18 languages; add every new key to **all** files.
- `prisma/schema.prisma` — MySQL; no migrations, schema applied with `prisma db push`.

## Conventions
- Services are singleton factories `getXxxService()`. API responses go through `json()/cors()` from `app/utils/http.ts`.
- DocSpace calls from routes go through `docSpaceService.resolveContext(request)` + `withAutoRefresh`.
- UI text only via i18n, no hard-coded strings.
- Style: Prettier/EditorConfig, 2 spaces, TS strict in `app/`, JS + JSDoc in extensions.

## Don'ts
- Do not change the room tag format `order-<id>` (`app/utils/order.ts`) — existing rooms would lose their link to orders.
- Do not change/rotate `ENCRYPTION_KEY` or the algorithm in `encryption.ts` without a data migration.
- Do not remove `export { getUserIdFromRequest }` from `app/entry.server.tsx` (used by `server.mjs`).
- Never write secrets to files, commits or logs; `.env` is not committed.
- Never run `prisma db push --accept-data-loss` against the production DB.
- Do not run `shopify app deploy`/`release` or a production deploy unless explicitly asked.
- The server is designed for a single instance (in-memory events via `globalThis.__wss`).
