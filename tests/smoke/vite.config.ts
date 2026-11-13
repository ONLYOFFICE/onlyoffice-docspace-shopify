// Minimal Vite config for running smoke tests with vite-node.
// Deliberately does NOT reuse the root vite.config.ts: that one starts
// Redis rate limiting, the WebSocket server and the React Router plugin.
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const root = fileURLToPath(new URL("../..", import.meta.url));

export default defineConfig({
  root,
  resolve: {
    alias: {
      app: `${root}app`,
      "@shared": `${root}extensions/shared/src`,
    },
  },
});
