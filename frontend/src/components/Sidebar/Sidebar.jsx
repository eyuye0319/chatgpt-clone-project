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
import { initials } from '../../utils/initials';
import styles from './Sidebar.module.css';

export default function Sidebar({
  chats,
  activeChatId,
  onSelectChat,
  onNewChat,
  onRenameChat,
  onDeleteChat,
  onMoveChat,
  onShareChat, // (chat) open the Share window
  onArchiveChat, // (chatId)
  activeView, // 'chat', 'images', 'project', 'apps' or 'codex'
  onOpenImages,
  onStartDeepResearch,
  onOpenApps,
  onOpenCodex,
  onCloseSidebar,
  onOpenSettings, // the profile row at the bottom opens Settings
  projects,
  activeProjectId,
  onOpenProject,
  onCreateProject,
  onRenameProject,
  onDeleteProject,
  isBusy,
  user, // the logged-in user { name, email }, shown in the profile row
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
      {/* Top, like ChatGPT: the app name, Search and Close sidebar */}
      <div className={styles.header}>
        <span className={styles.brand}>ChatGPT Clone</span>
        <div className={styles.headerButtons}>
          <button
            type='button'
            className={styles.iconBtn}
            title='Search chats (Ctrl+K)'
            onClick={openSearch}
          >
            <Search size={18} />
          </button>
          <button
            type='button'
            className={styles.iconBtn}
            title='Close sidebar'
            onClick={onCloseSidebar}
          >
            <PanelLeftClose size={18} />
          </button>
        </div>
      </div>

      {/* Only the middle scrolls; the top and the profile row stay in place */}
      <div className={styles.scroll}>
        <nav className={styles.nav}>
          <a
            href='#'
            className={`${styles.item} ${isChatView && activeChatId === null ? styles.active : ''}`}
            onClick={e => {
              e.preventDefault();
              onNewChat();
            }}
          >
            <SquarePen size={16} />
            <span>New chat</span>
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
            <ImageIcon size={16} />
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
            <Microscope size={16} />
            <span>Deep research</span>
          </a>

          <a
            href='#'
            className={`${styles.item} ${activeView === 'apps' ? styles.active : ''}`}
            title='Ready-made helpers for developer tasks'
            onClick={e => {
              e.preventDefault();
              onOpenApps();
            }}
          >
            <LayoutGrid size={16} />
            <span>Apps</span>
          </a>
          <a
            href='#'
            className={`${styles.item} ${activeView === 'codex' ? styles.active : ''}`}
            title='Paste code to explain, fix, improve or test it'
            onClick={e => {
              e.preventDefault();
              onOpenCodex();
            }}
          >
            <Code2 size={16} />
            <span>Codex</span>
          </a>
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
            <FolderPlus size={16} />
            <span>New project</span>
          </a>
          {projects.map(project => (
            <ChatItem
              key={project.id}
              // ChatItem shows "title", so the project name is passed as title
              chat={{ id: project.id, title: project.name }}
              icon={<FolderClosed size={16} className={styles.folderIcon} />}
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
                onShare={onShareChat}
                onArchive={onArchiveChat}
              />
            ))}
          </div>
        )}
      </div>

      {/* Bottom: the profile row, like ChatGPT: the logged-in user. It opens
          Settings (theme, archived chats, log out). */}
      <button
        type='button'
        className={styles.profile}
        title='Settings'
        onClick={onOpenSettings}
      >
        <span className={styles.avatar}>{initials(user?.name)}</span>
        <span className={styles.profileText}>
          <span className={styles.profileName}>{user?.name}</span>
          <span className={styles.profilePlan}>{user?.email}</span>
        </span>
      </button>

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
