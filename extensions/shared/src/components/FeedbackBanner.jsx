/** @jsxImportSource preact */

export function FeedbackBanner({ type, message, onDismiss }) {
  if (!message) return null;

  const tone = type === 'error' ? 'critical' : 'success';

  return (
    <s-banner tone={tone} dismissible={true} onDismiss={onDismiss}>
      {message}
    </s-banner>
  );
}

export function ErrorBanner({ message, onDismiss }) {
  return <FeedbackBanner type="error" message={message} onDismiss={onDismiss} />;
}

export function SuccessBanner({ message, onDismiss }) {
  return <FeedbackBanner type="success" message={message} onDismiss={onDismiss} />;
}