import pino from "pino";

const isDev = process.env.NODE_ENV !== "production";
const level = process.env.LOG_LEVEL ?? (isDev ? "debug" : "info");

const _origWrite = process.stdout.write.bind(process.stdout);
if (!isDev) {
  process.stdout.write = (chunk, ...rest) => {
    const s = typeof chunk === "string" ? chunk : chunk.toString();
    if (s.trimStart().startsWith("{") || s === "\n") return _origWrite(chunk, ...rest);
    return true;
  };
}

export const logger = pino(
  isDev
    ? {
        level,
        transport: {
          target: "pino-pretty",
          options: {
            colorize: true,
            translateTime: "SYS:HH:MM:ss",
            ignore: "pid,hostname",
          },
        },
      }
    : { level }
);
