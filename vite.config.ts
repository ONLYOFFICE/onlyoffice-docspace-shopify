import { WebSocketServer } from "ws";
import tsconfigPaths from "vite-tsconfig-paths";
import { reactRouter } from "@react-router/dev/vite";
import { defineConfig, type UserConfig, type Plugin } from "vite";

import {
  createRateLimiter,
  setCorsHeaders,
  handleLimitedHtml,
  ipFromReq,
  RATE_LIMIT_TEXTS,
} from "./limiter.server.mjs";

const config = {
  redisUrl: process.env.REDIS_URL,
  port: Number(process.env.PORT || 3000),
  wsPath: "/ws/events",
  rateLimit: {
    max: Number(process.env.RATE_LIMIT_MAX || 500),
  },
  hmr: {
    localPort: Number(process.env.HMR_LOCAL_PORT || 64999),
    remotePort: Number(process.env.FRONTEND_PORT || 8002),
  },
};

// Related: https://github.com/remix-run/remix/issues/2835#issuecomment-1144102176
// Replace the HOST env var with SHOPIFY_APP_URL so that it doesn't break the Vite server.
// The CLI will eventually stop passing in HOST,
// so we can remove this workaround after the next major release.
if (
  process.env.HOST &&
  (!process.env.SHOPIFY_APP_URL ||
    process.env.SHOPIFY_APP_URL === process.env.HOST)
) {
  process.env.SHOPIFY_APP_URL = process.env.HOST;
  delete process.env.HOST;
}

const host = new URL(process.env.SHOPIFY_APP_URL || "http://localhost").hostname;
const isLocalhost = host === "localhost";

function getHmrConfig() {
  if (isLocalhost) {
    return {
      protocol: "ws" as const,
      host: "localhost",
      port: config.hmr.localPort,
      clientPort: config.hmr.localPort,
    };
  }

  return {
    protocol: "wss" as const,
    host,
    port: config.hmr.remotePort,
    clientPort: 443,
  };
}

function wsEventsPlugin(): Plugin {
  return {
    name: "ws-events",
    configureServer({ httpServer }) {
      if (!httpServer) return;

      const wss = new WebSocketServer({ noServer: true });
      (globalThis as any).__wss = wss;

      httpServer.on("upgrade", (req, socket, head) => {
        const { pathname } = new URL(req.url!, `http://${req.headers.host}`);

        if (pathname === config.wsPath) {
          wss.handleUpgrade(req, socket, head, (ws) => {
            wss.emit("connection", ws, req);
          });
        }
      });

      wss.on("connection", (ws) => {
        ws.on("error", () => {});
      });
    },
  };
}

function isApi(req: any): boolean {
  const url = String(req.url ?? "");
  const accept = String(req.headers?.accept ?? "");
  return url.startsWith("/api") || accept.includes("application/json");
}

function handleCorsPreflightRequest(req: any, res: any, next: () => void) {
  if (req.method === "OPTIONS") {
    setCorsHeaders(res);
    res.statusCode = 204;
    res.end();
    return;
  }

  next();
}

function handleRateLimitExceeded(req: any, res: any) {
  res.statusCode = 429;
  setCorsHeaders(res);

  if (isApi(req)) {
    res.setHeader("Content-Type", "application/json");
    res.end(
      JSON.stringify({
        error: "Too many requests",
        message: RATE_LIMIT_TEXTS.message,
      })
    );
  } else {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.end(handleLimitedHtml(req));
  }
}

function rateLimitPlugin(): Plugin {
  const getUserIdFromRequest = import("./app/limiter.server").then(
    (m) => m.getUserIdFromRequest
  );

  async function getRateLimitKey(req: any) {
    const resolver = await getUserIdFromRequest;
    const userId = await resolver(req);
    return userId ?? ipFromReq(req);
  }

  return {
    name: "rate-limit",
    configureServer({ middlewares }) {
      middlewares.use(handleCorsPreflightRequest);

      const limiter = createRateLimiter({
        redisUrl: config.redisUrl,
        max: config.rateLimit.max,
        keyGenerator: getRateLimitKey,
        handler: handleRateLimitExceeded,
      });

      middlewares.use(limiter as any);
    },
  };
}

export default defineConfig({
  server: {
    allowedHosts: [host],
    cors: { preflightContinue: true },
    port: config.port,
    hmr: getHmrConfig(),
    fs: { allow: ["app", "node_modules"] },
  },
  plugins: [
    wsEventsPlugin(),
    rateLimitPlugin(),
    reactRouter(),
    tsconfigPaths(),
  ],
  build: {
    assetsInlineLimit: 0,
  },
  optimizeDeps: {
    include: ["@shopify/app-bridge-react"],
    exclude: [
      "i18next-fs-backend",
      "i18next-fs-backend/cjs",
      "remix-i18next/server",
    ],
  },
  ssr: {
    external: ["i18next-fs-backend", "i18next-fs-backend/cjs"],
  },
}) satisfies UserConfig;
