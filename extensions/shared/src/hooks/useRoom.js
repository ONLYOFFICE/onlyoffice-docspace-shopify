import { useState, useEffect, useCallback } from 'preact/hooks';

import { useWebSocket } from './useWebSocket.js';
import { extractOrderId } from '../helpers.js';
import { getFiles } from '../api.js';

/**
 * Hook to manage room state for an order.
 * Fetches room existence and handles WebSocket events for room lifecycle.
 *
 * @param {object} opts
 * @param {any} opts.data - Shopify data object containing order info
 * @param {boolean} opts.hasTokens - Whether auth tokens are available
 * @param {boolean} opts.checking - Whether auth check is in progress
 * @param {() => void} opts.onAuthChange - Callback when auth state changes
 * @returns {{ roomId: string|null, roomExists: boolean, loadingRoom: boolean, fetchRoom: () => Promise<void> }}
 */
export function useRoom({ data, hasTokens, checking, onAuthChange }) {
  const [roomId, setRoomId] = useState(null);
  const [roomExists, setRoomExists] = useState(false);
  const [loadingRoom, setLoadingRoom] = useState(true);

  const fetchRoom = useCallback(async () => {
    if (!hasTokens || checking) {
      setLoadingRoom(false);
      return;
    }

    const orderId = extractOrderId(data);
    if (!orderId) {
      setLoadingRoom(false);
      return;
    }

    setLoadingRoom(true);
    try {
      const result = await getFiles(orderId, { page: 0, count: 1 });
      setRoomExists(!!result.roomExists);
      setRoomId(result.roomId || null);
    } catch {
    } finally {
      setLoadingRoom(false);
    }
  }, [data, hasTokens, checking]);

  useEffect(() => {
    fetchRoom();
  }, [fetchRoom]);

  const handleEvents = useCallback(
    (events) => {
      for (const { trigger } of events) {
        switch (trigger) {
          case 'room.archived':
          case 'room.deleted':
            setRoomExists(false);
            setRoomId(null);
            break;
          case 'room.restored':
          case 'room.created':
            fetchRoom();
            break;
        }
      }
    },
    [fetchRoom]
  );

  useWebSocket({
    onEvents: handleEvents,
    onAuthChange,
    enabled: hasTokens && !checking,
  });

  return { roomId, roomExists, loadingRoom, fetchRoom };
}