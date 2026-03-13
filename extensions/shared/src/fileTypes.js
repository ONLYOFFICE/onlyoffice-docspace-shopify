/**
 * @param {string} ext
 * @returns {string}
 */
function normalizeExt(ext) {
  return (ext || '').toLowerCase().replace(/^\./, '');
}

/**
 * @param {string} ext - File extension (with or without dot)
 * @returns {{ tone: 'info' | 'success' | 'critical', label: string }}
 */
export function getFileBadge(ext) {
  const e = normalizeExt(ext);

  switch (e) {
    case 'ppt':
    case 'pptx':
    case 'odp':
    case 'otp':
    case 'key':
      return { tone: 'critical', label: 'presentation' };
    case 'xls':
    case 'xlsx':
    case 'xlsm':
    case 'ods':
    case 'csv':
    case 'tsv':
      return { tone: 'success', label: 'spreadsheet' };
    case 'doc':
    case 'docx':
    case 'docm':
    case 'odt':
    case 'rtf':
    case 'txt':
    case 'md':
    case 'html':
    case 'htm':
      return { tone: 'info', label: 'document' };
    case 'pdf':
      return { tone: 'info', label: 'pdf' };
    default:
      return { tone: 'info', label: e || 'file' };
  }
}