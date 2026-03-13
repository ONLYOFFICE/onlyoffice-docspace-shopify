const INVALID_FILENAME_CHARS = /[/\\:*?"<>|\x00-\x1F\x7F]/g;
const LEADING_TRAILING_DOTS_SPACES = /^[\s.]+|[\s.]+$/g;
const MAX_FILENAME_LENGTH = 255;
const DEFAULT_FILENAME = 'Untitled';

const KB = 1024;
const MB = 1024 * KB;

/**
 * @param {any} data
 * @returns {string|null}
 */
export function extractOrderId(data) {
  if (!data) return null;
  return (
    data.selected?.[0]?.id ??
    data.selected?.order?.id ??
    data.order?.id ??
    data.id ??
    data[0]?.id ??
    null
  );
}

/**
 * @param {string} name
 * @returns {string}
 */
export function sanitizeFilename(name) {
  if (!name || typeof name !== 'string') return DEFAULT_FILENAME;

  const sanitized = name
    .replace(INVALID_FILENAME_CHARS, '')
    .replace(LEADING_TRAILING_DOTS_SPACES, '')
    .slice(0, MAX_FILENAME_LENGTH);

  return sanitized || DEFAULT_FILENAME;
}

/**
 * @param {string} url
 * @returns {string}
 */
export function stripVersionParam(url) {
  if (!url) return url;
  try {
    const parsed = new URL(url);
    parsed.searchParams.delete('version');
    return parsed.toString();
  } catch {
    return url;
  }
}

/**
 * @param {number|string} size
 * @returns {string}
 */
export function formatFileSize(size) {
  if (!size) return '';
  if (typeof size === 'string') return size;

  const bytes = Number(size);
  if (Number.isNaN(bytes)) return '';

  if (bytes < KB) return `${bytes} B`;
  if (bytes < MB) return `${(bytes / KB).toFixed(1)} KB`;
  return `${(bytes / MB).toFixed(1)} MB`;
}