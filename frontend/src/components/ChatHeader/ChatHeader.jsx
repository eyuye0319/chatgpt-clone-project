import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, PanelLeftOpen, Share, SquarePen } from 'lucide-react';
import styles from './ChatHeader.module.css';
import { initials } from '../../utils/initials';

// Top bar: the model picker (like ChatGPT's "ChatGPT ˅" menu) and,
// when the sidebar is hidden, buttons to open it and to start a new chat.
// On the right: Share (when a chat is open) and the avatar, which opens Settings,
// or for a guest: Log in and Sign up for free.
export default function ChatHeader({
  models, // [{ id, name, description, model }] from the backend; null while loading
  modelId,
  onModelChange,
  isSidebarOpen,
  onOpenSidebar,
  onNewChat,
  onShare, // only passed while a saved chat is open
  onOpenSettings, // only passed while the sidebar (with the profile row) is closed
  user, // the logged-in user: their initials in the avatar; null = guest
  onOpenAuth, // ('login' or 'signup') open the Log in / Sign up window
}) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const pickerRef = useRef(null);

  // Close the menu when clicking outside it or pressing Escape
  useEffect(() => {
    if (!isMenuOpen) return;
    const handleClick = event => {
      if (!pickerRef.current?.contains(event.target)) setIsMenuOpen(false);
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

  const selected = models?.find(model => model.id === modelId);

  return (
    <header className={styles.header}>
      <div className={styles.left}>
        {!isSidebarOpen && (
          <>
            <button
              type='button'
              className={styles.iconBtn}
              title='Open sidebar'
              onClick={onOpenSidebar}
            >
              <PanelLeftOpen size={18} />
            </button>
            <button
              type='button'
              className={styles.iconBtn}
              title='New chat'
              onClick={onNewChat}
            >
              <SquarePen size={18} />
            </button>
          </>
        )}

        <div className={styles.picker} ref={pickerRef}>
          <button
            type='button'
            className={styles.pickerBtn}
            aria-haspopup='menu'
            aria-expanded={isMenuOpen}
            onClick={() => setIsMenuOpen(open => !open)}
          >
            <span>{selected ? selected.name : 'ChatGPT Clone'}</span>
            <ChevronDown size={16} />
          </button>

          {isMenuOpen && models && (
            <div className={styles.menu} role='menu'>
              <p className={styles.menuTitle}>Model</p>
              {models.map(model => (
                <button
                  key={model.id}
                  type='button'
                  className={styles.menuItem}
                  role='menuitemradio'
                  aria-checked={model.id === modelId}
                  onClick={() => {
                    onModelChange(model.id);
                    setIsMenuOpen(false);
                  }}
                >
                  <span className={styles.menuText}>
                    <span className={styles.menuName}>{model.name}</span>
                    <span className={styles.menuDescription}>
                      {model.description} · {model.model}
                    </span>
                  </span>
                  {model.id === modelId && <Check size={16} />}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className={styles.right}>
        {onShare && (
          <button type='button' className={styles.shareBtn} onClick={onShare}>
            <Share size={16} />
            <span>Share</span>
          </button>
        )}
        {!user && (
          <>
            <button
              type='button'
              className={styles.loginBtn}
              onClick={() => onOpenAuth('login')}
            >
              Log in
            </button>
            <button
              type='button'
              className={`${styles.shareBtn} ${styles.signupBtn}`}
              onClick={() => onOpenAuth('signup')}
            >
              Sign up for free
            </button>
          </>
        )}
        {user && onOpenSettings && (
          <button
            type='button'
            className={styles.avatar}
            title='Settings'
            aria-label='Settings'
            onClick={onOpenSettings}
          >
            {initials(user?.name)}
          </button>
        )}
      </div>
    </header>
  );
}
