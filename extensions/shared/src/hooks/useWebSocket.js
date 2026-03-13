import { useEffect, useRef } from 'preact/hooks';

import { WS_URL } from '../constants.js';

/**
 * @param {object} opts
 * @param {(events: object[]) => void} opts.onEvents - called for non-auth events
 * @param {() => void} opts.onAuthChange - called when an auth.* event arrives
 * @param {boolean} opts.enabled - gate: only process non-auth events when true
 */
export function useWebSocket({ onEvents, onAuthChange, enabled }) {
  const onEventsRef = useRef(onEvents);
  onEventsRef.current = onEvents;

  const onAuthRef = useRef(onAuthChange);
  onAuthRef.current = onAuthChange;

  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;

  useEffect(() => {
    let ws;
    let reconnectTimer;
    let stopped = false;

    function connect() {
      if (stopped) return;
      ws = new WebSocket(WS_URL);

      ws.onmessage = (msg) => {
        try {
          const event = JSON.parse(msg.data);
          if (event.trigger?.startsWith('auth.')) {
            onAuthRef.current?.();
          } else if (enabledRef.current) {
            onEventsRef.current?.([event]);
          }
        } catch {
        }
      };

      ws.onclose = () => {
        if (!stopped) reconnectTimer = setTimeout(connect, 3000);
      };

      ws.onerror = () => {};
    }

    connect();

    return () => {
      stopped = true;
      clearTimeout(reconnectTimer);
      ws?.close();
    };
  }, []);
}