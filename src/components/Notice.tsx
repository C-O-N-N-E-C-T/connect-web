import { useEffect } from 'react';

/** Auto-hide delay for success notices; long enough to read twice. */
export const NOTICE_TIMEOUT_MS = 8000;

/**
 * Success notice (role="status") with a close button; it also closes itself after
 * NOTICE_TIMEOUT_MS. Only for confirmations whose content is still visible on the page afterwards
 * (the list / status already shows the change), never for errors.
 */
export function Notice({ text, onClose }: { text: string; onClose: () => void }) {
  useEffect(() => {
    const timer = window.setTimeout(onClose, NOTICE_TIMEOUT_MS);
    return () => window.clearTimeout(timer);
  }, [text, onClose]);
  return (
    <div className="banner-success notice">
      <p role="status">{text}</p>
      <button type="button" className="notice-close" aria-label="Bildirimi kapat" onClick={onClose}>
        ×
      </button>
    </div>
  );
}
