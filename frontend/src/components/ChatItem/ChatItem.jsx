import { useEffect, useRef, useState } from 'react';
import {
  Archive,
  ChevronLeft,
  ChevronRight,
  FolderClosed,
  FolderInput,
  FolderMinus,
  MoreHorizontal,
  Pencil,
  Share,
  Trash2,
} from 'lucide-react';
import styles from './ChatItem.module.css';

const MAX_TITLE_LENGTH = 100; // same limit as the backend

// One row in the sidebar with a "..." menu like ChatGPT:
// Share and Archive (chats only), Rename (edit the title in place),
// Move to project (chats only), and Delete (asks first, in the Sidebar).
// Used for chats ({ id, title, project_id }) and for projects ({ id, title }).
export default function ChatItem({
  chat,
  icon, // optional icon before the title (the folder of a project)
  isActive,
  isBusy, // an answer is loading: the menu is hidden
  onSelect,
  onRename,
  onDelete,
  projects, // chats only: the projects it can be moved to
  onMove, // chats only: (chatId, projectId or null)
  onShare, // chats only: (chat) opens the Share window
  onArchive, // chats only: (chatId) hide it from Recents
}) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [menuPage, setMenuPage] = useState('main'); // 'main' or 'move'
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

  // Projects this chat can move to (not the one it is already in)
  const otherProjects = (projects || []).filter(p => p.id !== chat.project_id);

  const moveTo = projectId => {
    setIsMenuOpen(false);
    onMove(chat.id, projectId);
  };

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
        {icon}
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
          onClick={() => {
            setMenuPage('main');
            setIsMenuOpen(open => !open);
          }}
        >
          <MoreHorizontal size={18} />
        </button>
      )}

      {isMenuOpen && menuPage === 'move' && (
        <div className={styles.menu} ref={menuRef} role='menu'>
          <button
            type='button'
            className={`${styles.menuItem} ${styles.menuBack}`}
            onClick={() => setMenuPage('main')}
          >
            <ChevronLeft size={16} />
            <span>Move to project</span>
          </button>
          {otherProjects.map(project => (
            <button
              key={project.id}
              type='button'
              className={styles.menuItem}
              role='menuitem'
              onClick={() => moveTo(project.id)}
            >
              <FolderClosed size={16} />
              <span className={styles.menuLabel}>{project.name}</span>
            </button>
          ))}
          {otherProjects.length === 0 && (
            <p className={styles.menuNote}>No other projects. Create one under Projects.</p>
          )}
          {chat.project_id && (
            <button
              type='button'
              className={styles.menuItem}
              role='menuitem'
              onClick={() => moveTo(null)}
            >
              <FolderMinus size={16} />
              <span>Remove from project</span>
            </button>
          )}
        </div>
      )}

      {isMenuOpen && menuPage === 'main' && (
        <div className={styles.menu} ref={menuRef} role='menu'>
          {onShare && (
            <button
              type='button'
              className={styles.menuItem}
              role='menuitem'
              onClick={() => {
                setIsMenuOpen(false);
                onShare(chat);
              }}
            >
              <Share size={16} />
              <span>Share</span>
            </button>
          )}
          <button type='button' className={styles.menuItem} role='menuitem' onClick={startRename}>
            <Pencil size={16} />
            <span>Rename</span>
          </button>
          {onMove && (
            <button
              type='button'
              className={styles.menuItem}
              role='menuitem'
              onClick={() => setMenuPage('move')}
            >
              <FolderInput size={16} />
              <span>Move to project</span>
              <ChevronRight size={16} className={styles.menuArrow} />
            </button>
          )}
          {onArchive && (
            <button
              type='button'
              className={styles.menuItem}
              role='menuitem'
              onClick={() => {
                setIsMenuOpen(false);
                onArchive(chat.id);
              }}
            >
              <Archive size={16} />
              <span>Archive</span>
            </button>
          )}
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
