import { render } from 'preact';
import { useState, useRef, useCallback } from 'preact/hooks';

import {
  LoadingSpinner,
  NoTokensBanner,
  NoRoomBanner,
  RateLimitBanner,
  ErrorBanner,
  SuccessBanner,
} from './components/index.js';
import { uploadFile } from '@shared/api.js';
import { useAuth, useRoom, useTranslations } from './hooks/index.js';

export default async () => render(<UploadBlock />, document.body);

function UploadBlock() {
  const { data } = shopify;
  const t = useTranslations();

  const { hasTokens, checking, checkTokens, tenantUrl, rateLimitExceeded } = useAuth();
  const { roomId, roomExists, loadingRoom } = useRoom({
    data,
    hasTokens,
    checking,
    onAuthChange: checkTokens,
  });

  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const dropZoneRef = useRef(null);

  const handleFileChange = useCallback(
    async (event) => {
      const files = event.currentTarget?.files;
      if (!files || files.length === 0 || !roomId) return;

      const file = files[0];
      setUploading(true);
      setError(null);
      setSuccess(null);

      try {
        const result = await uploadFile(roomId, file);
        setSuccess(t('messages.uploaded', { title: result.file?.title || 'file' }));
        setTimeout(() => setSuccess(null), 5000);

        if (dropZoneRef.current) {
          dropZoneRef.current.value = '';
        }
      } catch (e) {
        setError(e.message || t('messages.uploadFailed'));
      } finally {
        setUploading(false);
      }
    },
    [roomId, t]
  );

  if (checking || loadingRoom) {
    return (
      <s-admin-block heading={t('heading')}>
        <LoadingSpinner wrapper={false} />
      </s-admin-block>
    );
  }

  if (rateLimitExceeded) {
    return (
      <s-admin-block heading={t('heading')}>
        <RateLimitBanner wrapper={false} />
      </s-admin-block>
    );
  }

  if (!hasTokens) {
    return (
      <s-admin-block heading={t('heading')}>
        <NoTokensBanner wrapper={false} />
      </s-admin-block>
    );
  }

  if (!roomExists) {
    return (
      <s-admin-block heading={t('heading')}>
        <NoRoomBanner wrapper={false} tenantUrl={tenantUrl} />
      </s-admin-block>
    );
  }

  return (
    <s-admin-block heading={t('heading')}>
      <s-stack direction="block" gap="small-200">
        <s-drop-zone
          ref={dropZoneRef}
          labelAccessibilityVisibility="exclusive"
          accessibilityLabel={t('dropZoneLabel')}
          disabled={uploading}
          onInput={handleFileChange}
        />

        {uploading && (
          <s-stack direction="inline" gap="small-200">
            <s-spinner size="base" accessibilityLabel={t('uploading')} />
            <s-text>{t('uploadingText')}</s-text>
          </s-stack>
        )}

        <ErrorBanner message={error} onDismiss={() => setError(null)} />
        <SuccessBanner message={success} onDismiss={() => setSuccess(null)} />
      </s-stack>
    </s-admin-block>
  );
}