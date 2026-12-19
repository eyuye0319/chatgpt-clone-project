import {
  SquarePen,
  Search,
  Image as ImageIcon,
  LayoutGrid,
  Microscope,
  Code2,
  FolderKanban,
  PanelLeftClose,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import ChatItem from '../ChatItem/ChatItem';
import ConfirmDialog from '../ConfirmDialog/ConfirmDialog';
import SearchChats from '../SearchChats/SearchChats';
import styles from './Sidebar.module.css';

const UNAVAILABLE_ITEMS = [
  { label: 'Apps', icon: <LayoutGrid size={18} /> },
  { label: 'Deep research', icon: <Microscope size={18} /> },
  { label: 'Codex', icon: <Code2 size={18} /> },
  { label: 'Projects', icon: <FolderKanban size={18} /> },
];

export default function Sidebar({
  chats,
  activeChatId,
  onSelectChat,
  onNewChat,
  onRenameChat,
  onDeleteChat,
  activeView, // 'chat' or 'images'
  onOpenImages,
  isBusy,
}) {
  const isChatView = activeView === 'chat';
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [chatToDelete, setChatToDelete] = useState(null); // asks "Delete chat?"

  // Chats cannot be switched while an answer is loading, so search waits too
  const openSearch = () => {
    if (!isBusy) setIsSearchOpen(true);
  };

  // Ctrl+K (Cmd+K on Mac) opens "Search chats", like ChatGPT
  useEffect(() => {
    const handleKeyDown = e => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (!isBusy) setIsSearchOpen(true);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isBusy]);

  return (
    <aside className={`${styles.sidebar} ${isBusy ? styles.busy : ''}`}>
      <div className={styles.header}>
        <div className={styles.logo}>
          <div className={styles.iconBtn}>
            <PanelLeftClose size={20} />
          </div>
        </div>
        <button
          className={styles.iconBtn}
          title='New chat'
          onClick={onNewChat}
        >
          <SquarePen size={20} />
        </button>
      </div>

      <nav className={styles.nav}>
        <a
          href='#'
          className={`${styles.item} ${isChatView && activeChatId === null ? styles.active : ''}`}
          onClick={e => {
            e.preventDefault();
            onNewChat();
          }}
        >
          <SquarePen size={18} />
          <span>New chat</span>
        </a>
        <a
          href='#'
          className={styles.item}
          title='Search chats (Ctrl+K)'
          onClick={e => {
            e.preventDefault();
            openSearch();
          }}
        >
          <Search size={18} />
          <span>Search chats</span>
        </a>
        <a
          href='#'
          className={`${styles.item} ${activeView === 'images' ? styles.active : ''}`}
          title='All images attached in your chats'
          onClick={e => {
            e.preventDefault();
            onOpenImages();
          }}
        >
          <ImageIcon size={18} />
          <span>Images</span>
        </a>

        {/* ChatGPT features this project does not have: shown, but clearly unavailable */}
        {UNAVAILABLE_ITEMS.map(({ label, icon }) => (
          <span
            key={label}
            className={`${styles.item} ${styles.unavailable}`}
            title='Not available in this project'
            aria-disabled='true'
          >
            {icon}
            <span>{label}</span>
          </span>
        ))}
      </nav>

      {chats.length > 0 && (
        <div className={styles.recents}>
          <p className={styles.recentsTitle}>Recents</p>
          {chats.map(chat => (
            <ChatItem
              key={chat.id}
              chat={chat}
              isActive={isChatView && chat.id === activeChatId}
              isBusy={isBusy}
              onSelect={onSelectChat}
              onRename={onRenameChat}
              onDelete={setChatToDelete}
            />
          ))}
        </div>
      )}

      {isSearchOpen && (
        <SearchChats
          chats={chats}
          onSelectChat={onSelectChat}
          onNewChat={onNewChat}
          onClose={() => setIsSearchOpen(false)}
        />
      )}

      {chatToDelete && (
        <ConfirmDialog
          title='Delete chat?'
          message={`This will delete "${chatToDelete.title}" with all its messages and files.`}
          confirmLabel='Delete'
          onCancel={() => setChatToDelete(null)}
          onConfirm={() => {
            onDeleteChat(chatToDelete.id);
            setChatToDelete(null);
          }}
        />
      )}
    </aside>
  );
}
