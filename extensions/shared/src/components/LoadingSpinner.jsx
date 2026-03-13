/** @jsxImportSource preact */

import { useTranslations } from '../hooks/useTranslations.js';

export function LoadingSpinner({ label = undefined, wrapper = true }) {
  const t = useTranslations();
  const spinner = <s-spinner size="base" accessibilityLabel={label ?? t('loading')} />;

  if (!wrapper) return spinner;

  return (
    <s-stack direction="block" gap="small-200">
      {spinner}
    </s-stack>
  );
}