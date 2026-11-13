// Single entry point: vite-node reports node:test results only for the first file it is given.
await import("./unit.test");
await import("./http.test");
export {};
