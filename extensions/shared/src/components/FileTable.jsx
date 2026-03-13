/** @jsxImportSource preact */

import { getFileBadge } from '../fileTypes.js';
import { useTranslations } from '../hooks/useTranslations.js';

export function FileTable({
  files,
  pagination,
  page,
  onNextPage,
  onPreviousPage,
  onOpenFile,
  onDeleteFile,
  deletingFileId,
}) {
  const t = useTranslations();

  return (
    <s-section padding="none">
      <s-table
        paginate={pagination.totalPages > 1}
        hasNextPage={page + 1 < pagination.totalPages}
        hasPreviousPage={page > 0}
        onNextPage={onNextPage}
        onPreviousPage={onPreviousPage}
      >
        <s-table-header-row>
          <s-table-header listSlot="inline">{t('table.type')}</s-table-header>
          <s-table-header listSlot="primary">{t('table.name')}</s-table-header>
          <s-table-header>{t('table.actions')}</s-table-header>
        </s-table-header-row>
        <s-table-body>
          {files.map((file) => {
            const badge = getFileBadge(file.fileExst);
            const isDeleting = deletingFileId === file.id;
            return (
              <s-table-row key={file.id}>
                <s-table-cell>
                  <s-badge tone={badge.tone}>{badge.label}</s-badge>
                </s-table-cell>
                <s-table-cell>{file.title || t('table.untitled')}</s-table-cell>
                <s-table-cell>
                  <s-stack direction="inline" gap="small-100">
                    {file.webUrl && (
                      <>
                        <s-button
                          variant="tertiary"
                          accessibilityLabel={t('table.open', { title: file.title })}
                          onClick={() => onOpenFile(file)}
                        >
                          <s-icon type="edit" />
                        </s-button>
                        <s-button
                          variant="tertiary"
                          accessibilityLabel={t('table.deleteFile', { title: file.title })}
                          disabled={isDeleting}
                          onClick={() => onDeleteFile(file.id)}
                        >
                          {isDeleting ? (
                            <s-spinner size="base" accessibilityLabel={t('table.deleting')} />
                          ) : (
                            <s-icon type="delete" />
                          )}
                        </s-button>
                      </>
                    )}
                  </s-stack>
                </s-table-cell>
              </s-table-row>
            );
          })}
        </s-table-body>
      </s-table>
    </s-section>
  );
}