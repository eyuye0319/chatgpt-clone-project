import {
  SquarePen,
  Search,
  Image as ImageIcon,
  LayoutGrid,
  Microscope,
  Code2,
  FolderClosed,
  FolderPlus,
  PanelLeftClose,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import ChatItem from '../ChatItem/ChatItem';
import ConfirmDialog from '../ConfirmDialog/ConfirmDialog';
import NameDialog from '../NameDialog/NameDialog';
import SearchChats from '../SearchChats/SearchChats';
import styles from './Sidebar.module.css';

// They depend on OpenAI's own services, so they cannot work with Gemini
const UNAVAILABLE_ITEMS = [
  { label: 'Apps', icon: <LayoutGrid size={18} /> },
  { label: 'Codex', icon: <Code2 size={18} /> },
];

export default function Sidebar({
  chats,
  activeChatId,
  onSelectChat,
  onNewChat,
  onRenameChat,
  onDeleteChat,
  onMoveChat,
  activeView, // 'chat', 'images' or 'project'
  onOpenImages,
  onStartDeepResearch,
  projects,
  activeProjectId,
  onOpenProject,
  onCreateProject,
  onRenameProject,
  onDeleteProject,
  isBusy,
}) {
  const isChatView = activeView === 'chat';
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [chatToDelete, setChatToDelete] = useState(null); // asks "Delete chat?"
  const [projectToDelete, setProjectToDelete] = useState(null); // asks "Delete project?"
  const [isNewProjectOpen, setIsNewProjectOpen] = useState(false);

  // Chats inside a project are listed on the project's page, not in Recents
  const recentChats = chats.filter(chat => !chat.project_id);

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
        <a
          href='#'
          className={styles.item}
          title='New chat that answers with a long, structured report'
          onClick={e => {
            e.preventDefault();
            onStartDeepResearch();
          }}
        >
          <Microscope size={18} />
          <span>Deep research</span>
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

      <div className={styles.recents}>
        <p className={styles.recentsTitle}>Projects</p>
        <a
          href='#'
          className={`${styles.item} ${styles.sectionItem}`}
          onClick={e => {
            e.preventDefault();
            if (!isBusy) setIsNewProjectOpen(true);
          }}
        >
          <FolderPlus size={18} />
          <span>New project</span>
        </a>
        {projects.map(project => (
          <ChatItem
            key={project.id}
            // ChatItem shows "title", so the project name is passed as title
            chat={{ id: project.id, title: project.name }}
            icon={<FolderClosed size={18} className={styles.folderIcon} />}
            isActive={activeView === 'project' && project.id === activeProjectId}
            isBusy={isBusy}
            onSelect={onOpenProject}
            onRename={onRenameProject}
            onDelete={() => setProjectToDelete(project)}
          />
        ))}
      </div>

      {recentChats.length > 0 && (
        <div className={styles.recents}>
          <p className={styles.recentsTitle}>Recents</p>
          {recentChats.map(chat => (
            <ChatItem
              key={chat.id}
              chat={chat}
              isActive={isChatView && chat.id === activeChatId}
              isBusy={isBusy}
              onSelect={onSelectChat}
              onRename={onRenameChat}
              onDelete={setChatToDelete}
              projects={projects}
              onMove={onMoveChat}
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

      {projectToDelete && (
        <ConfirmDialog
          title='Delete project?'
          message={`This will delete the project "${projectToDelete.name}". Its chats are kept and move back to Recents.`}
          confirmLabel='Delete'
          onCancel={() => setProjectToDelete(null)}
          onConfirm={() => {
            onDeleteProject(projectToDelete.id);
            setProjectToDelete(null);
          }}
        />
      )}

      {isNewProjectOpen && (
        <NameDialog
          title='New project'
          placeholder='e.g. Final year project'
          confirmLabel='Create project'
          onCancel={() => setIsNewProjectOpen(false)}
          onSubmit={name => {
            onCreateProject(name);
            setIsNewProjectOpen(false);
          }}
        />
      )}
    </aside>
  );
}
