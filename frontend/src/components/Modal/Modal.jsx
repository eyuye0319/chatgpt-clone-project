import { useEffect } from 'react';
import { X } from 'lucide-react';
import styles from './Modal.module.css';

// A pop-up window with a title and a close button (Share, Settings).
// Escape or a click outside closes it.
export default function Modal({ title, onClose, children, wide = false }) {
  useEffect(() => {
    const handleKey = event => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [onClose]);

  return (
    <div className={styles.overlay} onMouseDown={onClose}>
      <div
        className={`${styles.window} ${wide ? styles.wide : ''}`}
        role='dialog'
        aria-modal='true'
        aria-labelledby='modal-title'
        onMouseDown={e => e.stopPropagation()} // clicks inside do not close it
      >
        <div className={styles.header}>
          <h2 id='modal-title' className={styles.title}>
            {title}
          </h2>
          <button type='button' className={styles.close} title='Close' onClick={onClose}>
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
