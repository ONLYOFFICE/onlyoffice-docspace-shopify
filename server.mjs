import express from "express";
import pinoHttp from "pino-http";
import { WebSocketServer } from "ws";
import { createServer } from "node:http";
import { createRequestHandler } from "@react-router/express";

import {
  createRateLimiter,
  setCorsHeaders,
  handleLimitedHtml,
  ipFromReq,
  RATE_LIMIT_TEXTS,
} from "./limiter.server.mjs";
import { logger } from "./logger.server.mjs";

const config = {
  mode: process.env.NODE_ENV || "production",
  port: Number(process.env.PORT || 3000),
  redisUrl: process.env.REDIS_URL || "redis://localhost:6379",
  staticMaxAge: "1h",
  assetsMaxAge: 31536000,
  wsPath: "/ws/events",
};

const getUserIdFromRequest = import("./build/server/index.js")
  .then((m) => m.getUserIdFromRequest ?? (() => null))
  .catch(() => () => null);

function handlePreflightRequest(req, res) {
  setCorsHeaders(res);
  res.status(204).end();
}

function handleRateLimitExceeded(req, res) {
  logger.warn({ ip: ipFromReq(req), path: req.path }, "Rate limit exceeded");
  setCorsHeaders(res);
  res.status(429);

  const isApi =
    req.path?.startsWith("/api") || req.accepts("json") === "json";

  if (isApi) {
    res.json({ error: "Too many requests", message: RATE_LIMIT_TEXTS.message });
  } else {
    res.type("html").end(handleLimitedHtml(req));
  }
}

async function getRateLimitKey(req) {
  const resolver = await getUserIdFromRequest;
  try {
    const userId = await resolver(req);
    if (userId) return userId;
  } catch {
  }

  return ipFromReq(req);
}

function createStaticMiddleware() {
  return express.static("build/client", {
    maxAge: config.staticMaxAge,
    immutable: true,
    setHeaders(res, path) {
      if (path.includes("/assets/")) {
        res.setHeader(
          "cache-control",
          `public, immutable, max-age=${config.assetsMaxAge}`
        );
      }
    },
  });
}

function createAppRequestHandler() {
  return createRequestHandler({
    build: () => import("./build/server/index.js"),
    mode: config.mode,
  });
}

function setupWebSocketServer(server) {
  const wss = new WebSocketServer({ noServer: true });
  globalThis.__wss = wss;

  server.on("upgrade", (req, socket, head) => {
    const { pathname } = new URL(req.url, `http://${req.headers.host}`);

    if (pathname === config.wsPath) {
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit("connection", ws, req);
      });
    } else {
      socket.destroy();
    }
  });

  wss.on("connection", (ws) => {
    ws.on("error", () => {});
  });

  return wss;
}

async function createApp() {
  const app = express();

  app.use(
    pinoHttp({
      logger,
      customLogLevel(req, res) {
        if (res.statusCode >= 500) return "error";
        if (res.statusCode >= 400) return "warn";
        return "debug";
      },
      customSuccessMessage(req, res) {
        return `${req.method} ${req.url} ${res.statusCode}`;
      },
      serializers: {
        req: (req) => ({
          method: req.method,
          url: req.url,
          remoteAddress: req.remoteAddress,
        }),
        res: (res) => ({ statusCode: res.statusCode }),
      },
      autoLogging: {
        ignore: (req) => req.url?.startsWith("/assets/") ?? false,
      },
    })
  );

  app.use((req, res, next) => {
    if (req.method === "OPTIONS") return handlePreflightRequest(req, res);
    next();
  });

  const limiter = await createRateLimiter({
    redisUrl: config.redisUrl,
    max: 100,
    keyGenerator: getRateLimitKey,
    handler: handleRateLimitExceeded,
  });

  app.use(limiter);
  app.use(createStaticMiddleware());
  app.use(createAppRequestHandler());

  return app;
}

async function start() {
  try {
    const app = await createApp();
    const server = createServer(app);

    setupWebSocketServer(server);

    server.listen(config.port, () => {
      logger.info({ port: config.port, mode: config.mode }, "Server started");
    });
  } catch (err) {
    logger.error({ err }, "Failed to start server");
    process.exit(1);
  }
}

start();
