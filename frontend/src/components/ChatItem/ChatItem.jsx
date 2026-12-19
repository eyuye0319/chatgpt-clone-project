import { useEffect, useRef, useState } from 'react';
import { MoreHorizontal, Pencil, Trash2 } from 'lucide-react';
import styles from './ChatItem.module.css';

const MAX_TITLE_LENGTH = 100; // same limit as the backend

// One chat in the sidebar "Recents" list, with a "..." menu like ChatGPT:
// Rename (edit the title in place) and Delete (asks first, in the Sidebar).
export default function ChatItem({
  chat,
  isActive,
  isBusy, // an answer is loading: the menu is hidden
  onSelect,
  onRename,
  onDelete,
}) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const menuRef = useRef(null);
  const menuButtonRef = useRef(null);
  const cancelEditRef = useRef(false); // Escape: leave without saving

  // Close the menu when clicking outside it or pressing Escape
  useEffect(() => {
    if (!isMenuOpen) return;

    const handleClick = event => {
      const insideMenu = menuRef.current?.contains(event.target);
      const onButton = menuButtonRef.current?.contains(event.target);
      if (!insideMenu && !onButton) setIsMenuOpen(false);
    };
    const handleKey = event => {
      if (event.key === 'Escape') setIsMenuOpen(false);
    };
    document.addEventListener('mousedown', handleClick);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClick);
      document.removeEventListener('keydown', handleKey);
    };
  }, [isMenuOpen]);

  const startRename = () => {
    setIsMenuOpen(false);
    setDraft(chat.title);
    cancelEditRef.current = false;
    setIsEditing(true);
  };

  // Runs when the input loses focus: Enter and Escape both end up here
  const finishRename = () => {
    setIsEditing(false);
    if (cancelEditRef.current) return;

    const title = draft.replace(/\s+/g, ' ').trim();
    if (title && title !== chat.title) onRename(chat.id, title);
  };

  if (isEditing) {
    return (
      <div className={`${styles.row} ${styles.active}`}>
        <input
          className={styles.input}
          value={draft}
          maxLength={MAX_TITLE_LENGTH}
          aria-label='Chat title'
          autoFocus
          onFocus={e => e.target.select()}
          onChange={e => setDraft(e.target.value)}
          onBlur={finishRename}
          onKeyDown={e => {
            if (e.key === 'Enter') e.currentTarget.blur();
            if (e.key === 'Escape') {
              cancelEditRef.current = true;
              e.currentTarget.blur();
            }
          }}
        />
      </div>
    );
  }

  return (
    <div
      className={`${styles.row} ${isActive ? styles.active : ''} ${
        isMenuOpen ? styles.menuOpen : ''
      }`}
    >
      <a
        href='#'
        title={chat.title}
        className={styles.link}
        onClick={e => {
          e.preventDefault(); // stop the browser from jumping to "#"
          onSelect(chat.id);
        }}
      >
        <span className={styles.title}>{chat.title}</span>
      </a>

      {!isBusy && (
        <button
          ref={menuButtonRef}
          type='button'
          className={styles.moreBtn}
          title='Options'
          aria-haspopup='menu'
          aria-expanded={isMenuOpen}
          onClick={() => setIsMenuOpen(open => !open)}
        >
          <MoreHorizontal size={18} />
        </button>
      )}

      {isMenuOpen && (
        <div className={styles.menu} ref={menuRef} role='menu'>
          <button type='button' className={styles.menuItem} role='menuitem' onClick={startRename}>
            <Pencil size={16} />
            <span>Rename</span>
          </button>
          <button
            type='button'
            className={`${styles.menuItem} ${styles.danger}`}
            role='menuitem'
            onClick={() => {
              setIsMenuOpen(false);
              onDelete(chat);
            }}
          >
            <Trash2 size={16} />
            <span>Delete</span>
          </button>
        </div>
      )}
    </div>
  );
}
