// eslint-disable-next-line @typescript-eslint/no-explicit-any
const env = /** @type {any} */ (
  typeof process !== 'undefined' && process && process.env ? process.env : {}
);

export const APP_URL = env.ONLYOFFICE_APP_URL || 'https://stzmn.uk';
export const WS_URL = APP_URL.replace(/^http/, 'ws') + '/ws/events';
export const PAGE_SIZE = Number(env.ONLYOFFICE_PAGE_SIZE || 3);
export const FETCH_LIMIT = Number(env.ONLYOFFICE_FETCH_LIMIT || 100);