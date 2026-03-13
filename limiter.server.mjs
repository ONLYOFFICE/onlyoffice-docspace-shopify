import Redis from "ioredis";
import { resolve } from "node:path";
import { readFileSync } from "node:fs";
import { RedisStore } from "rate-limit-redis";
import { rateLimit } from "express-rate-limit";

import { renderTemplate } from "./template.server.mjs";
import { logger as rootLogger } from "./logger.server.mjs";

const logger = rootLogger.child({ module: "rate-limit" });

const DEFAULT_REDIS_URL = "redis://localhost:6379";

const SUPPORTED_LNGS = [
  "cs","da","de","en","es","fi","fr","fr-CA","it","ja","ko",
  "nl","pl","pt-BR","pt-PT","sv","zh-CN","zh-TW",
];

export const RATE_LIMIT_TEXTS = {
  title: "Too Many Requests",
  message: "Too many requests. Please try again in a few minutes.",
  action: "Try Again",
};

function detectLocale(req) {
  const url = req.url ?? "";
  const match = url.match(/[?&]locale=([^&]+)/);
  if (match) {
    const param = decodeURIComponent(match[1]);
    if (SUPPORTED_LNGS.includes(param)) return param;
  }

  const accept = req.headers?.["accept-language"] ?? "";
  for (const part of accept.split(",")) {
    const tag = part.split(";")[0].trim();
    if (SUPPORTED_LNGS.includes(tag)) return tag;
    const base = tag.split("-")[0];
    const found = SUPPORTED_LNGS.find((l) => l === base || l.startsWith(base + "-"));
    if (found) return found;
  }

  return "en";
}

function loadRateLimitTexts(locale) {
  try {
    const data = JSON.parse(readFileSync(resolve(`./app/locales/${locale}.json`), "utf-8"));
    const rl = data.rateLimit ?? {};
    return {
      title:   rl.title   ?? RATE_LIMIT_TEXTS.title,
      message: rl.message ?? RATE_LIMIT_TEXTS.message,
      action:  rl.action  ?? RATE_LIMIT_TEXTS.action,
    };
  } catch {
    return RATE_LIMIT_TEXTS;
  }
}

export const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Access-Control-Allow-Credentials": "true",
  "Access-Control-Max-Age": "86400",
};

export function ipFromReq(req) {
  if (req.ip) return req.ip;
  if (req.socket?.remoteAddress) return req.socket.remoteAddress;

  const xff = req.headers?.["x-forwarded-for"];
  if (typeof xff === "string") return xff.split(",")[0].trim();

  if (Array.isArray(xff)) return xff[0];
  return xff ?? "unknown";
}

export function setCorsHeaders(res) {
  Object.entries(CORS_HEADERS).forEach(([k, v]) => res.setHeader(k, v));
}

export function handleLimitedHtml(req) {
  const locale = req ? detectLocale(req) : "en";
  return renderTemplate("limited.html", loadRateLimitTexts(locale));
}

export function createRateLimiter({ redisUrl = DEFAULT_REDIS_URL, keyGenerator, handler, max = 2 }) {
  const redisClient = new Redis(redisUrl);
  redisClient.on("error", (err) =>
    logger.error({ err }, "Redis connection error")
  );

  return rateLimit({
    windowMs: 15 * 60 * 1000,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    validate: { ip: false, xForwardedForHeader: false },
    keyGenerator,
    handler,
    store: new RedisStore({
      sendCommand: (command, ...args) => redisClient.call(command, ...args),
    }),
  });
}
