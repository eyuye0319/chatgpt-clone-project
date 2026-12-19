import { useEffect, useRef } from 'react';
import {
  Paperclip,
  Brain,
  Microscope,
  Image as ImageIcon,
  Globe,
  Check,
} from 'lucide-react';
import styles from './PlusMenu.module.css';

// The menu that opens from the "+" button in the chat input.
// "Add photos & files", "Thinking" and "Deep research" work on the Gemini
// free tier; the other two are shown disabled so nothing pretends to work.
export default function PlusMenu({
  onAddFiles,
  thinking,
  onToggleThinking,
  deepResearch,
  onToggleDeepResearch,
  onClose,
  toggleButtonRef, // the "+" button: it opens/closes the menu by itself
}) {
  const menuRef = useRef(null);

  // Close when clicking outside the menu or pressing Escape
  useEffect(() => {
    const handleClick = event => {
      const insideMenu = menuRef.current?.contains(event.target);
      const onToggleButton = toggleButtonRef?.current?.contains(event.target);
      if (!insideMenu && !onToggleButton) onClose();
    };
    const handleKey = event => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('mousedown', handleClick);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClick);
      document.removeEventListener('keydown', handleKey);
    };
  }, [onClose, toggleButtonRef]);

  return (
    <div className={styles.menu} ref={menuRef} role='menu'>
      <button type='button' className={styles.item} role='menuitem' onClick={onAddFiles}>
        <Paperclip size={18} />
        <span className={styles.label}>Add photos &amp; files</span>
        <span className={styles.description}>Images or PDFs, up to 3</span>
      </button>

      <button
        type='button'
        className={styles.item}
        role='menuitemcheckbox'
        aria-checked={thinking}
        onClick={onToggleThinking}
      >
        <Brain size={18} />
        <span className={styles.label}>Thinking</span>
        <span className={styles.description}>For detailed answers</span>
        {thinking && <Check size={16} className={styles.check} />}
      </button>

      <button
        type='button'
        className={styles.item}
        role='menuitemcheckbox'
        aria-checked={deepResearch}
        onClick={onToggleDeepResearch}
      >
        <Microscope size={18} />
        <span className={styles.label}>Deep research</span>
        <span className={styles.description}>Long report, no web search</span>
        {deepResearch && <Check size={16} className={styles.check} />}
      </button>

      <div className={styles.divider} />

      <button type='button' className={styles.item} role='menuitem' disabled>
        <ImageIcon size={18} />
        <span className={styles.label}>Create image</span>
        <span className={styles.description}>Needs a paid Gemini plan</span>
      </button>

      <button type='button' className={styles.item} role='menuitem' disabled>
        <Globe size={18} />
        <span className={styles.label}>Web search</span>
        <span className={styles.description}>Needs a paid Gemini plan</span>
      </button>
    </div>
  );
}
