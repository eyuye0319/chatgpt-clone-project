import { useState } from 'react';
import { FolderOpen, MessageCircle } from 'lucide-react';
import ChatItem from '../ChatItem/ChatItem';
import ConfirmDialog from '../ConfirmDialog/ConfirmDialog';
import styles from './ProjectView.module.css';

// Page of one project, like ChatGPT: its name, an input box that starts
// a new chat inside the project (passed in as children), and its chats.
// Each chat has the same "..." menu as in Recents (Rename, Move, Delete).
export default function ProjectView({
  project,
  chats,
  projects,
  onSelectChat,
  onRenameChat,
  onMoveChat,
  onShareChat, // (chat) open the Share window
  onArchiveChat, // (chatId)
  onDeleteChat,
  isBusy,
  children,
}) {
  const [chatToDelete, setChatToDelete] = useState(null); // asks "Delete chat?"

  return (
    <div className={styles.page}>
      <div className={styles.inner}>
        <h1 className={styles.heading}>
          <FolderOpen size={28} />
          <span className={styles.name}>{project.name}</span>
        </h1>

        {children}

        <h2 className={styles.listTitle}>Chats in this project</h2>

        {chats.length === 0 ? (
          <p className={styles.note}>
            No chats yet. Ask a question above to start the first chat in this
            project, or move a chat here with its <strong>...</strong> menu in
            Recents.
          </p>
        ) : (
          <div className={styles.list}>
            {chats.map(chat => (
              <ChatItem
                key={chat.id}
                chat={chat}
                icon={<MessageCircle size={18} className={styles.chatIcon} />}
                isActive={false}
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
    </div>
  );
}
