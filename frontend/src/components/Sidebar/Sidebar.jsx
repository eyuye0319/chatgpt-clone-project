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
import SearchChats from '../SearchChats/SearchChats';
import styles from './Sidebar.module.css';

export default function Sidebar({
  chats,
  activeChatId,
  onSelectChat,
  onNewChat,
  isBusy,
}) {
  const [isSearchOpen, setIsSearchOpen] = useState(false);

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
          className={`${styles.item} ${activeChatId === null ? styles.active : ''}`}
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
        <a href='#' className={styles.item}>
          <ImageIcon size={18} />
          <span>Images</span>
        </a>
        <a href='#' className={styles.item}>
          <LayoutGrid size={18} />
          <span>Apps</span>
        </a>
        <a href='#' className={styles.item}>
          <Microscope size={18} />
          <span>Deep research</span>
        </a>
        <a href='#' className={styles.item}>
          <Code2 size={18} />
          <span>Codex</span>
        </a>
        <a href='#' className={styles.item}>
          <FolderKanban size={18} />
          <span>Projects</span>
        </a>
      </nav>

      {chats.length > 0 && (
        <div className={styles.recents}>
          <p className={styles.recentsTitle}>Recents</p>
          {chats.map(chat => (
            <a
              key={chat.id}
              href='#'
              title={chat.title}
              className={`${styles.item} ${styles.chatItem} ${
                chat.id === activeChatId ? styles.active : ''
              }`}
              onClick={e => {
                e.preventDefault(); // stop the browser from jumping to "#"
                onSelectChat(chat.id);
              }}
            >
              <span className={styles.chatTitle}>{chat.title}</span>
            </a>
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
    </aside>
  );
}
