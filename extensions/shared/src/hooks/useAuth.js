import { useState, useEffect, useCallback } from 'preact/hooks';

import { checkAuthentication, isRateLimitError } from '../api.js';

/**
 * @returns {{ hasTokens: boolean, checking: boolean, checkTokens: () => Promise<void>, tenantUrl: string | null, rateLimitExceeded: boolean }}
 */
export function useAuth() {
  const [tenantUrl, setTenantUrl] = useState(null);
  const [checking, setChecking] = useState(true);
  const [hasTokens, setHasTokens] = useState(false);
  const [rateLimitExceeded, setRateLimitExceeded] = useState(false);

  const checkTokens = useCallback(async () => {
    setRateLimitExceeded(false);
    try {
      const result = await checkAuthentication();
      setHasTokens(result.hasTokens);
      setTenantUrl(result.tenantUrl ?? null);
    } catch (e) {
      setHasTokens(false);
      setTenantUrl(null);
      setRateLimitExceeded(isRateLimitError(e));
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    checkTokens();
  }, [checkTokens]);

  return { hasTokens, checking, checkTokens, tenantUrl, rateLimitExceeded };
}