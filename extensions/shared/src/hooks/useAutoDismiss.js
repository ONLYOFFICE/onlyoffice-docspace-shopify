import { useRef, useEffect, useCallback } from 'preact/hooks';

/**
 * Hook for auto-dismissing messages after a timeout.
 *
 * @param {(value: any) => void} setState - State setter function
 * @param {number} timeout - Timeout in milliseconds (default: 5000)
 * @returns {{ show: (msg: any) => void, dismiss: () => void, timerRef: { current: any } }}
 */
export function useAutoDismiss(setState, timeout = 5000) {
  const timerRef = useRef(null);

  const show = useCallback(
    (msg) => {
      if (timerRef.current) clearTimeout(timerRef.current);
      setState(msg);
      timerRef.current = setTimeout(() => setState(null), timeout);
    },
    [setState, timeout]
  );

  const dismiss = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setState(null);
  }, [setState]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  return { show, dismiss, timerRef };
}