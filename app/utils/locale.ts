import { i18nConfig } from "../i18n";

export function detectLocale(request: Request): string {
  const url = new URL(request.url);
  const param = url.searchParams.get("locale");
  if (param && i18nConfig.supportedLngs.includes(param)) return param;

  const acceptLang = request.headers.get("Accept-Language") ?? "";
  for (const raw of acceptLang.split(",")) {
    const tag = raw.split(";")[0].trim();
    if (i18nConfig.supportedLngs.includes(tag)) return tag;
    
    const base = tag.split("-")[0];
    const match = i18nConfig.supportedLngs.find((l) => l.split("-")[0] === base);
    if (match) return match;
  }

  return i18nConfig.fallbackLng;
}