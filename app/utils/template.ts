import { join } from "path";
import { readFileSync } from "fs";
import escapeHtml from "escape-html";

const cache = new Map<string, string>();

const loadTemplate = (name: string): string => {
  let template = cache.get(name);
  if (!template) {
    template = readFileSync(join(process.cwd(), "app", "templates", name), "utf-8");
    cache.set(name, template);
  }
  return template;
};

export const renderTemplate = (name: string, vars: Record<string, string>): string =>
  loadTemplate(name).replace(/\{\{(\w+)\}\}/g, (_, key) => (vars[key] !== undefined ? escapeHtml(vars[key]) : ""));

export const htmlResponse = (html: string, status = 200) =>
  new Response(html, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-cache, no-store, must-revalidate",
    },
  });
