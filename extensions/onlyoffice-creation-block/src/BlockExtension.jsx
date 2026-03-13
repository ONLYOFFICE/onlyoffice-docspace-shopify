import { render } from 'preact';
import { useState, useEffect } from 'preact/hooks';

import {
  LoadingSpinner,
  NoTokensBanner,
  NoRoomBanner,
  RateLimitBanner,
  ErrorBanner,
  SuccessBanner,
} from './components/index.js';

import { createFile } from '@shared/api.js';
import { useAuth, useRoom, useTranslations } from './hooks/index.js';
import { sanitizeFilename } from './utils/index.js';

export default async () => render(<CreationBlock />, document.body);

function CreationBlock() {
  const { data } = shopify;
  const t = useTranslations();

  const { hasTokens, checking, checkTokens, tenantUrl, rateLimitExceeded } = useAuth();
  const { roomId, roomExists, loadingRoom } = useRoom({
    data,
    hasTokens,
    checking,
    onAuthChange: checkTokens,
  });

  const [fileName, setFileName] = useState('');
  const [selectedType, setSelectedType] = useState('docx');
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  useEffect(() => {
    if (!success) return;
    const timer = setTimeout(() => setSuccess(null), 5000);
    return () => clearTimeout(timer);
  }, [success]);

  const handleCreate = async () => {
    if (!selectedType || !fileName.trim() || !roomId) return;
    setCreating(true);
    setError(null);
    setSuccess(null);

    const sanitized = sanitizeFilename(fileName.trim());
    const title = sanitized.endsWith(`.${selectedType}`)
      ? sanitized
      : `${sanitized}.${selectedType}`;

    try {
      const result = await createFile(roomId, title);
      if (result.file?.webUrl) window.open(result.file.webUrl, '_blank', 'noopener,noreferrer');
      setFileName('');
      setSuccess(t('messages.created', { title }));
    } catch (e) {
      setError(e.message || t('messages.failedCreate'));
    } finally {
      setCreating(false);
    }
  };

  if (checking || loadingRoom) {
    return <LoadingSpinner />;
  }

  if (rateLimitExceeded) {
    return <RateLimitBanner />;
  }

  if (!hasTokens) {
    return <NoTokensBanner />;
  }

  if (!roomExists) {
    return <NoRoomBanner tenantUrl={tenantUrl} />;
  }

  return (
    <s-stack direction="block" gap="small-200">
      <s-select
        label={t('fileType.label')}
        value={selectedType}
        onChange={(e) => {
          setSelectedType(/** @type {HTMLSelectElement} */ (e.target).value);
          setSuccess(null);
        }}
      >
        <s-option value="docx">{t('fileType.document')}</s-option>
        <s-option value="xlsx">{t('fileType.spreadsheet')}</s-option>
        <s-option value="pptx">{t('fileType.presentation')}</s-option>
      </s-select>

      <s-text-field
        label={t('fileName.label')}
        value={fileName}
        onInput={(e) => {
          setFileName(/** @type {HTMLInputElement} */ (e.target).value);
          setSuccess(null);
        }}
        placeholder={t('fileName.placeholder')}
      />

      <s-button
        variant="primary"
        onClick={handleCreate}
        disabled={!fileName.trim() || creating}
        loading={creating}
      >
        {t('createAndOpen')}
      </s-button>

      <ErrorBanner message={error} onDismiss={() => setError(null)} />
      <SuccessBanner message={success} onDismiss={() => setSuccess(null)} />
    </s-stack>
  );
}
