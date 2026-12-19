import { useEffect, useRef } from 'react';
import styles from './ConfirmDialog.module.css';

// A small "Are you sure?" window, used before deleting a chat.
// Escape or a click outside counts as Cancel.
export default function ConfirmDialog({
  title,
  message,
  confirmLabel,
  onConfirm,
  onCancel,
}) {
  const cancelRef = useRef(null);

  // Focus "Cancel" first, so pressing Enter by accident deletes nothing
  useEffect(() => {
    cancelRef.current?.focus();
  }, []);

  useEffect(() => {
    const handleKey = event => {
      if (event.key === 'Escape') onCancel();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [onCancel]);

  return (
    <div className={styles.overlay} onMouseDown={onCancel}>
      <div
        className={styles.dialog}
        role='alertdialog'
        aria-modal='true'
        aria-labelledby='confirm-title'
        onMouseDown={e => e.stopPropagation()} // clicks inside do not close it
      >
        <h2 id='confirm-title' className={styles.title}>
          {title}
        </h2>
        <p className={styles.message}>{message}</p>
        <div className={styles.actions}>
          <button ref={cancelRef} type='button' className={styles.cancel} onClick={onCancel}>
            Cancel
          </button>
          <button type='button' className={styles.confirm} onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
