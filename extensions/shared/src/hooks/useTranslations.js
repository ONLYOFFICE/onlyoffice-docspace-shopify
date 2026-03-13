/**
 * @returns {(key: string, options?: Record<string, string | number>) => string}
 */
export function useTranslations() {
  return (key, options) => {
    try {
      return shopify.i18n.translate(key, options);
    } catch (err) {
      return key;
    }
  };
}