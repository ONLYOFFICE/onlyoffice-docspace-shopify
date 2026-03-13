import { isbot } from "isbot";
import { resolve } from "node:path";
import { PassThrough } from "stream";

import { createInstance } from "i18next";
import { ServerRouter } from "react-router";
import Backend from "i18next-fs-backend/cjs";
import { type EntryContext } from "react-router";
import { renderToPipeableStream } from "react-dom/server";
import { I18nextProvider, initReactI18next } from "react-i18next";
import { createReadableStreamFromReadable } from "@react-router/node";

import { i18nConfig } from "./i18n";
import { i18next } from "./i18n.server";
import { logger } from "./logger.server";
export { getUserIdFromRequest } from "./limiter.server";
import { addDocumentResponseHeaders } from "./shopify.server";

export const streamTimeout = 5000;

export default async function handleRequest(
  request: Request,
  responseStatusCode: number,
  responseHeaders: Headers,
  reactRouterContext: EntryContext
) {
  addDocumentResponseHeaders(request, responseHeaders);

  const instance = createInstance();
  const lng = await i18next.getLocale(request);

  await instance
    .use(initReactI18next)
    .use(Backend)
    .init({
      ...i18nConfig,
      lng,
      backend: {
        loadPath: resolve("./app/locales/{{lng}}.json"),
      },
    });

  const userAgent = request.headers.get("user-agent");
  const callbackName = isbot(userAgent ?? "") ? "onAllReady" : "onShellReady";

  return new Promise((resolvePromise: (value: Response) => void, reject) => {
    const { pipe, abort } = renderToPipeableStream(
      <I18nextProvider i18n={instance}>
        <ServerRouter context={reactRouterContext} url={request.url} />
      </I18nextProvider>,
      {
        [callbackName]: () => {
          const body = new PassThrough();
          const stream = createReadableStreamFromReadable(body);

          responseHeaders.set("Content-Type", "text/html");
          resolvePromise(
            new Response(stream, {
              headers: responseHeaders,
              status: responseStatusCode,
            })
          );
          pipe(body);
        },
        onShellError(error) {
          reject(error);
        },
        onError(error) {
          responseStatusCode = 500;
          logger.error({ err: error, url: request.url }, "SSR render error");
        },
      }
    );

    setTimeout(abort, streamTimeout + 1000);
  });
}
