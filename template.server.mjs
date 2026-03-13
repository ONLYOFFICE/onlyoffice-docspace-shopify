import escapeHtml from "escape-html";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const cache = new Map();

export function loadTemplate(name) {
  let template = cache.get(name);
  if (!template) {
    template = readFileSync(join(__dirname, "app/templates", name), "utf-8");
    cache.set(name, template);
  }

  return template;
}

export function renderTemplate(name, vars) {
  return loadTemplate(name).replace(
    /\{\{(\w+)\}\}/g,
    (_, key) => (vars[key] !== undefined ? escapeHtml(vars[key]) : "")
  );
}
