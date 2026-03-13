import { APP_URL } from './constants.js';

class RateLimitError extends Error {
  constructor() {
    super('rate_limit');
    this.name = 'RateLimitError';
  }
}

export function isRateLimitError(e) {
  return e instanceof RateLimitError || e?.name === 'RateLimitError';
}

async function request(endpoint, options = {}) {
  const resp = await fetch(`${APP_URL}${endpoint}`, {
    credentials: 'include',
    ...options,
  });

  if (resp.status === 429) throw new RateLimitError();

  return resp;
}

async function jsonRequest(endpoint, options = {}) {
  return request(endpoint, {
    headers: { 'Content-Type': 'application/json', ...options.headers },
    ...options,
  });
}

/**
 * @returns {Promise<{ hasTokens: boolean; userId: string | null; tenantUrl: string | null }>}
 */
export async function checkAuthentication() {
  const resp = await request('/api/onlyoffice/authentication');
  if (!resp.ok) throw new Error('Failed to check authentication');
  return resp.json();
}

/**
 * @param {string} orderId
 * @param {{ page?: number, count?: number }} options
 */
export async function getFiles(orderId, { page = 0, count = 1 } = {}) {
  const params = new URLSearchParams({
    orderId,
    page: String(page),
    count: String(count),
  });

  const resp = await request(`/api/onlyoffice/files?${params}`);
  if (!resp.ok) throw new Error('Failed to fetch files');
  return resp.json();
}

/**
 * @param {string|number} roomId
 * @param {string} title
 */
export async function createFile(roomId, title) {
  const resp = await jsonRequest('/api/onlyoffice/create', {
    method: 'POST',
    body: JSON.stringify({ roomId, title }),
  });

  if (!resp.ok) {
    const err = await resp.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to create file');
  }

  return resp.json();
}

/**
 * @param {string|number} roomId
 * @param {File} file
 */
export async function uploadFile(roomId, file) {
  const fd = new FormData();
  fd.append('roomId', String(roomId));
  fd.append('file', file, file.name);

  const resp = await request('/api/onlyoffice/upload', {
    method: 'POST',
    body: fd,
  });

  const result = await resp.json();
  if (!resp.ok || !result.success) {
    throw new Error(result.error || 'Upload failed');
  }

  return result;
}

/**
 * @param {string} orderId
 */
export async function createRoom(orderId) {
  const resp = await jsonRequest('/api/onlyoffice/rooms', {
    method: 'POST',
    body: JSON.stringify({ orderId }),
  });

  if (!resp.ok) throw new Error('Failed to create room');
  return resp.json();
}

/**
 * @param {number} fileId
 */
export async function deleteFile(fileId) {
  const resp = await jsonRequest('/api/onlyoffice/files', {
    method: 'DELETE',
    body: JSON.stringify({ fileId: Number(fileId) }),
  });

  if (!resp.ok) {
    const d = await resp.json().catch(() => ({}));
    throw new Error(d.error || 'Failed to delete file');
  }

  return resp.json();
}