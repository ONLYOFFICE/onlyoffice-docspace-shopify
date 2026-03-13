/** @jsxImportSource preact */

import { useTranslations } from '../hooks/useTranslations.js';

function tenantHost(url) {
  if (!url) return null;
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
}

export function WarningBanner({ children, wrapper = true }) {
  const banner = <s-banner tone="warning">{children}</s-banner>;

  if (!wrapper) return banner;

  return (
    <s-stack direction="block" gap="small-200">
      {banner}
    </s-stack>
  );
}

export function NoTokensBanner({ wrapper = true }) {
  const t = useTranslations();
  return (
    <WarningBanner wrapper={wrapper}>
      {t('warnings.noTokens')}
    </WarningBanner>
  );
}

export function RateLimitBanner({ wrapper = true }) {
  const t = useTranslations();
  return <WarningBanner wrapper={wrapper}>{t('warnings.rateLimit')}</WarningBanner>;
}

export function NoRoomBanner({ wrapper = true, tenantUrl = null }) {
  const t = useTranslations();
  const host = tenantHost(tenantUrl);
  const message = host
    ? t('warnings.noRoomOnTenant', { host })
    : t('warnings.noRoom');
  return (
    <WarningBanner wrapper={wrapper}>
      {message} {t('warnings.reconnect')}
    </WarningBanner>
  );
}