import { useEffect, useState } from 'react';
import dialogStyles from '../ConfirmDialog/ConfirmDialog.module.css';
import styles from './NameDialog.module.css';

const MAX_NAME_LENGTH = 100; // same limit as the backend

// Asks for a name, e.g. "New project". Enter saves, Escape or a click outside cancels.
export default function NameDialog({
  title,
  placeholder,
  confirmLabel,
  onSubmit,
  onCancel,
}) {
  const [name, setName] = useState('');
  const cleanName = name.replace(/\s+/g, ' ').trim();

  useEffect(() => {
    const handleKey = event => {
      if (event.key === 'Escape') onCancel();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [onCancel]);

  const handleSubmit = e => {
    e.preventDefault();
    if (cleanName) onSubmit(cleanName);
  };

  return (
    <div className={dialogStyles.overlay} onMouseDown={onCancel}>
      <form
        className={dialogStyles.dialog}
        role='dialog'
        aria-modal='true'
        aria-labelledby='name-dialog-title'
        onMouseDown={e => e.stopPropagation()} // clicks inside do not close it
        onSubmit={handleSubmit}
      >
        <h2 id='name-dialog-title' className={dialogStyles.title}>
          {title}
        </h2>
        <input
          className={styles.input}
          value={name}
          placeholder={placeholder}
          maxLength={MAX_NAME_LENGTH}
          aria-label={title}
          autoFocus
          onChange={e => setName(e.target.value)}
        />
        <div className={dialogStyles.actions}>
          <button type='button' className={dialogStyles.cancel} onClick={onCancel}>
            Cancel
          </button>
          <button type='submit' className={styles.primary} disabled={!cleanName}>
            {confirmLabel}
          </button>
        </div>
      </form>
    </div>
  );
}
