import { useState, useEffect, useCallback, useRef } from 'preact/hooks';

import { getFiles } from '@shared/api.js';
import { useWebSocket } from '@shared/hooks/useWebSocket.js';
import { PAGE_SIZE, FETCH_LIMIT } from '@shared/constants.js';
import { extractOrderId, stripVersionParam } from '@shared/helpers.js';

function extractExtension(title) {
  if (!title) return '';
  const parts = title.split('.');
  return parts.length > 1 ? '.' + parts.pop() : '';
}

function buildEditorUrl(fileId, files, tenantUrl) {
  const existing = files.find((f) => f.webUrl);
  if (existing?.webUrl) {
    try {
      return `${new URL(existing.webUrl).origin}/doceditor?fileid=${fileId}`;
    } catch {
    }
  }
  
  return tenantUrl ? `${tenantUrl}/doceditor?fileid=${fileId}` : null;
}

function normalizeFile(payload, files, tenantUrl) {
  return {
    id: payload.id,
    title: payload.title,
    fileExst: payload.fileExst || extractExtension(payload.title),
    contentLength: payload.contentLength || payload.pureContentLength,
    webUrl: stripVersionParam(payload.webUrl) || buildEditorUrl(payload.id, files, tenantUrl),
    updated: payload.modifiedOn || payload.created || new Date().toISOString(),
  };
}

function addNewFile(files, file) {
  return files.some((f) => f.id === file.id) ? files : [file, ...files];
}

function updateListedFile(files, payload, tenantUrl) {
  return files.map((file) =>
    file.id === payload.id
      ? {
          ...file,
          title: payload.title || file.title,
          contentLength: payload.contentLength || payload.pureContentLength || file.contentLength,
          webUrl: stripVersionParam(payload.webUrl) || buildEditorUrl(payload.id, files, tenantUrl) || file.webUrl,
          updated: payload.modifiedOn || new Date().toISOString(),
        }
      : file
  );
}

export function useFiles({ data, hasTokens, checking, onAuthChange }) {
  const [loading, setLoading] = useState(true);
  const [tenantUrl, setTenantUrl] = useState(null);
  const [room, setRoom] = useState(null);
  const [allFiles, setAllFiles] = useState([]);
  const [files, setFiles] = useState([]);
  const [page, setPage] = useState(0);
  const [pagination, setPagination] = useState({ total: 0, totalPages: 0 });

  const tenantUrlRef = useRef(tenantUrl);
  tenantUrlRef.current = tenantUrl;

  const fetchFiles = useCallback(async () => {
    if (!hasTokens || checking) {
      setLoading(false);
      return;
    }

    const orderId = extractOrderId(data);
    if (!orderId) {
      setAllFiles([]);
      setFiles([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const result = await getFiles(orderId, { page: 0, count: FETCH_LIMIT });
      setAllFiles(result.files || []);
      setRoom({ exists: result.roomExists, id: result.roomId, tag: result.roomTag });
      if (result.tenantUrl) setTenantUrl(result.tenantUrl);
    } catch {
      setAllFiles([]);
    } finally {
      setLoading(false);
    }
  }, [data, hasTokens, checking]);

  useEffect(() => setPage(0), [data, hasTokens, checking]);
  useEffect(() => { fetchFiles(); }, [fetchFiles]);

  useEffect(() => {
    const start = page * PAGE_SIZE;
    setFiles(allFiles.slice(start, start + PAGE_SIZE));
    setPagination({
      total: allFiles.length,
      totalPages: Math.max(1, Math.ceil(allFiles.length / PAGE_SIZE)),
    });
  }, [allFiles, page]);

  const handleEvents = useCallback(
    (events) => {
      for (const { trigger, payload } of events) {
        const currentTenantUrl = tenantUrlRef.current;

        switch (trigger) {
          case 'file.created':
          case 'file.uploaded':
          case 'file.restored':
            setAllFiles((prev) => {
              const file = normalizeFile(payload, prev, currentTenantUrl);
              return addNewFile(prev, file);
            });
            break;

          case 'file.updated':
            setAllFiles((prev) => updateListedFile(prev, payload, currentTenantUrl));
            break;

          case 'file.deleted':
          case 'file.trashed':
            setAllFiles((prev) => prev.filter((f) => f.id !== payload.id));
            break;

          case 'room.created':
            if (payload.roomId) {
              setRoom({ exists: true, id: payload.roomId, tag: payload.roomTag });
            }
            setAllFiles([]);
            break;

          case 'room.archived':
          case 'room.deleted':
            setRoom((prev) => (prev ? { ...prev, exists: false } : prev));
            setAllFiles([]);
            break;

          case 'room.restored':
            if (payload.roomId) {
              setRoom((prev) =>
                prev
                  ? { ...prev, exists: true }
                  : { exists: true, id: payload.roomId, tag: payload.roomTag }
              );
            }
            setAllFiles([]);
            break;
        }
      }
    },
    []
  );

  useWebSocket({
    onEvents: handleEvents,
    onAuthChange,
    enabled: hasTokens && !checking,
  });

  return {
    files,
    allFiles,
    setAllFiles,
    loading,
    room,
    setRoom,
    tenantUrl,
    page,
    setPage,
    pagination,
    fetchFiles,
  };
}
