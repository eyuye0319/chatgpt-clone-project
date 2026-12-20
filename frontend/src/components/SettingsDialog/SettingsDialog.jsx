import { useEffect, useState } from 'react';
import { ArchiveRestore, LogIn, LogOut, MessageSquare, Trash2 } from 'lucide-react';
import Modal from '../Modal/Modal';
import ConfirmDialog from '../ConfirmDialog/ConfirmDialog';
import AccountActions from './AccountActions';
import { getArchivedChats } from '../../api/chatApi';
import { THEMES } from '../../theme';
import styles from './SettingsDialog.module.css';

const THEME_LABELS = { system: 'System', dark: 'Dark', light: 'Light' };

// Settings (opened from the profile row or the avatar), like ChatGPT's:
// the account (log out), the theme, and the archived chats (open, unarchive
// or delete them).
export default function SettingsDialog({
  theme,
  onThemeChange,
  onOpenChat, // (chatId) open an archived chat
  onUnarchive, // (chatId) back to Recents
  onDeleteChat, // (chatId)
  user, // the logged-in user { name, email }; null = guest (no account, no archive)
  onLogout,
  onAccountDeleted, // after Delete account
  onOpenAuth, // ('login' or 'signup') for a guest
  onClose,
}) {
  const [archived, setArchived] = useState(null); // null while loading
  const [error, setError] = useState('');
  const [chatToDelete, setChatToDelete] = useState(null);

  useEffect(() => {
    if (!user) return; // a guest has no saved chats
    let cancelled = false;
    getArchivedChats()
      .then(chats => {
        if (!cancelled) setArchived(chats);
      })
      .catch(err => {
        console.error('Error loading archived chats:', err);
        if (!cancelled) setError('Could not load the archived chats.');
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  const removeFromList = chatId =>
    setArchived(prev => prev.filter(chat => chat.id !== chatId));

  return (
    <Modal title='Settings' onClose={onClose} wide>
      <section className={styles.section}>
        <h3 className={styles.heading}>Account</h3>
        {user ? (
          <>
            <div className={styles.account}>
              <div className={styles.accountText}>
                <span className={styles.accountName}>{user.name}</span>
                <span className={styles.accountEmail}>{user.email}</span>
              </div>
              <button type='button' className={styles.logoutBtn} onClick={onLogout}>
                <LogOut size={16} />
                Log out
              </button>
            </div>
            <AccountActions onAccountDeleted={onAccountDeleted} />
          </>
        ) : (
          <div className={styles.account}>
            <div className={styles.accountText}>
              <span className={styles.accountName}>You are not logged in</span>
              <span className={styles.accountEmail}>
                Your chats are not saved. Log in to keep them.
              </span>
            </div>
            <button
              type='button'
              className={styles.logoutBtn}
              onClick={() => onOpenAuth('login')}
            >
              <LogIn size={16} />
              Log in
            </button>
          </div>
        )}
      </section>

      <section className={styles.section}>
        <h3 className={styles.heading}>Theme</h3>
        <div className={styles.segmented} role='radiogroup' aria-label='Theme'>
          {THEMES.map(choice => (
            <button
              key={choice}
              type='button'
              role='radio'
              aria-checked={theme === choice}
              className={`${styles.segment} ${theme === choice ? styles.selected : ''}`}
              onClick={() => onThemeChange(choice)}
            >
              {THEME_LABELS[choice]}
            </button>
          ))}
        </div>
      </section>

      {user && (
        <section className={styles.section}>
          <h3 className={styles.heading}>Archived chats</h3>
          {error && <p className={styles.empty}>{error}</p>}
          {!error && archived === null && <p className={styles.empty}>Loading…</p>}
          {archived?.length === 0 && (
            <p className={styles.empty}>
              No archived chats. Use “Archive” in a chat’s “...” menu to hide it from
              Recents.
            </p>
          )}
          {archived?.length > 0 && (
            <ul className={styles.list}>
              {archived.map(chat => (
                <li key={chat.id} className={styles.row}>
                  <button
                    type='button'
                    className={styles.chatLink}
                    title={chat.title}
                    onClick={() => onOpenChat(chat.id)}
                  >
                    <MessageSquare size={16} />
                    <span className={styles.chatTitle}>{chat.title}</span>
                  </button>
                  <button
                    type='button'
                    className={styles.iconBtn}
                    title='Unarchive'
                    onClick={async () => {
                      if (await onUnarchive(chat.id)) removeFromList(chat.id);
                    }}
                  >
                    <ArchiveRestore size={16} />
                  </button>
                  <button
                    type='button'
                    className={`${styles.iconBtn} ${styles.danger}`}
                    title='Delete'
                    onClick={() => setChatToDelete(chat)}
                  >
                    <Trash2 size={16} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {chatToDelete && (
        <ConfirmDialog
          title='Delete chat?'
          message={`This will delete "${chatToDelete.title}" and all its messages.`}
          confirmLabel='Delete'
          onCancel={() => setChatToDelete(null)}
          onConfirm={async () => {
            const { id } = chatToDelete;
            setChatToDelete(null);
            if (await onDeleteChat(id)) removeFromList(id);
          }}
        />
      )}
    </Modal>
  );
}
