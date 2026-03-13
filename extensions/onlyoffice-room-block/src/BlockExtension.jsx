import { render } from 'preact';
import { useState, useCallback } from 'preact/hooks';

import {
  LoadingSpinner,
  NoTokensBanner,
  NoRoomBanner,
  RateLimitBanner,
  ErrorBanner,
  FileTable,
} from './components/index.js';
import { extractOrderId } from './utils/helpers.js';
import { useAuth, useFiles, useAutoDismiss, useTranslations } from './hooks/index.js';
import { createRoom as createRoomAPI, deleteFile as deleteFileAPI } from '@shared/api.js';

export default async () => render(<RoomBlock />, document.body);

function RoomBlock() {
  const { data } = shopify;
  const t = useTranslations();

  const [error, setError] = useState(null);
  const [creatingRoom, setCreatingRoom] = useState(false);
  const [deletingFileId, setDeletingFileId] = useState(null);

  const { hasTokens, checking, checkTokens, tenantUrl: authTenantUrl, rateLimitExceeded } = useAuth();
  const {
    files, setAllFiles,
    loading, room, setRoom,
    tenantUrl, page, setPage, pagination,
  } = useFiles({ data, hasTokens, checking, onAuthChange: checkTokens });
  const { show: showError, dismiss: dismissError, timerRef: errorTimerRef } = useAutoDismiss(setError);

  const createRoom = useCallback(async () => {
    const orderId = extractOrderId(data);
    if (!orderId) return;
    setCreatingRoom(true);
    setError(null);
    try {
      const result = await createRoomAPI(orderId);
      if (result.roomId) {
        setRoom({ exists: true, id: result.roomId, tag: result.roomTag });
        setAllFiles([]);
        setPage(0);
      }
    } catch (e) {
      showError(e.message || t('messages.failedCreateRoom'));
    } finally {
      setCreatingRoom(false);
    }
  }, [data, setRoom, setAllFiles, setPage, showError, t]);

  const deleteFile = useCallback(async (fileId) => {
    setDeletingFileId(fileId);
    setError(null);
    try {
      await deleteFileAPI(fileId);
      setAllFiles((prev) => prev.filter((f) => f.id !== fileId));
    } catch (e) {
      showError(e.message || t('messages.failedDeleteFile'));
    } finally {
      setDeletingFileId(null);
    }
  }, [setAllFiles, showError, t]);

  const openFile = useCallback(
    (file) => file.webUrl && window.open(file.webUrl, '_blank', 'noopener,noreferrer'),
    [],
  );

  const handleNextPage = useCallback(() => setPage((p) => p + 1), [setPage]);
  const handlePreviousPage = useCallback(() => setPage((p) => Math.max(0, p - 1)), [setPage]);

  const handleDismissError = useCallback(() => {
    if (errorTimerRef.current) clearTimeout(errorTimerRef.current);
    dismissError();
  }, [errorTimerRef, dismissError]);

  const roomUrl = tenantUrl && room?.id
    ? `${tenantUrl}/rooms/shared/${room.id}/filter?folder=${room.id}`
    : null;

  const openRoomUrl = useCallback(
    () => roomUrl && window.open(roomUrl, '_blank', 'noopener,noreferrer'),
    [roomUrl],
  );

  if (checking) return (
    <s-admin-block heading={t('heading')}>
      <LoadingSpinner wrapper={false} />
    </s-admin-block>
  );

  if (rateLimitExceeded) return (
    <s-admin-block heading={t('heading')}>
      <RateLimitBanner wrapper={false} />
    </s-admin-block>
  );

  if (!hasTokens) return (
    <s-admin-block heading={t('heading')}>
      <NoTokensBanner wrapper={false} />
    </s-admin-block>
  );

  return (
    <s-admin-block heading={t('heading')}>
      <s-stack direction="block" gap="small-200">
        <ErrorBanner message={error} onDismiss={handleDismissError} />

        {loading ? (
          <LoadingSpinner label={t('loadingFiles')} wrapper={false} />
        ) : room?.exists ? (
          files.length > 0 ? (
            <s-stack direction="block" gap="small-200">
              <FileTable
                files={files}
                pagination={pagination}
                page={page}
                onNextPage={handleNextPage}
                onPreviousPage={handlePreviousPage}
                onOpenFile={openFile}
                onDeleteFile={deleteFile}
                deletingFileId={deletingFileId}
              />
              <s-stack direction="inline" gap="small-200">
                <s-tooltip id="file-count-tooltip">
                  {t('fileCount', { count: pagination.total })}
                </s-tooltip>
                <s-button interestFor="file-count-tooltip" accessibilityLabel={t('fileCountLabel')}>
                  <s-icon type="info" tone="neutral" />
                </s-button>
                {roomUrl && (
                  <s-button variant="tertiary" accessibilityLabel={t('openInDocSpace')} onClick={openRoomUrl}>
                    <s-icon type="domain-redirect" />
                  </s-button>
                )}
              </s-stack>
            </s-stack>
          ) : (
            <s-text color="subdued">{t('noFiles')}</s-text>
          )
        ) : room ? (
          <s-stack direction="block" gap="small-200">
            <NoRoomBanner wrapper={false} tenantUrl={authTenantUrl} />
            <s-button variant="primary" onClick={createRoom} loading={creatingRoom}>
              {t('createRoom')}
            </s-button>
          </s-stack>
        ) : (
          <s-text color="subdued">{t('noFilesFound')}</s-text>
        )}
      </s-stack>
    </s-admin-block>
  );
}
