import { Bot } from 'lucide-react';
import ChatMessage from '../ChatMessage/ChatMessage';
import styles from './MessageList.module.css';

export default function MessageList({
  conversations,
  isLoading,
  messagesEndRef,
  loadingText, // optional text next to the dots, e.g. while researching
  emptyTitle = 'What are you working on?', // shown in an empty chat
  emptyText, // optional second line, e.g. what the chosen app does
  onRegenerate, // new version of the last answer (only in a saved chat)
}) {
  const lastIndex = conversations.length - 1;

  return (
    <div className={styles.messages}>
      {conversations.length === 0 ? (
        <div className={styles.empty}>
          <span>{emptyTitle}</span>
          {emptyText && <span className={styles.emptyText}>{emptyText}</span>}
        </div>
      ) : (
        conversations.map((msg, index) => (
          <ChatMessage
            key={msg.id}
            role={msg.role}
            content={msg.content}
            attachments={msg.attachments}
            // error notes are not saved, so they get no buttons
            showActions={!msg.isError}
            onRegenerate={
              index === lastIndex &&
              msg.role === 'assistant' &&
              !msg.isError &&
              !isLoading
                ? onRegenerate
                : undefined
            }
          />
        ))
      )}

      {isLoading && (
        <div className={styles.loadingContainer}>
          <div className={styles.loadingAvatar}>
            <Bot size={18} color='white' />
          </div>
          <div className={styles.loading}>
            <div className={styles.loadingDot}></div>
            <div className={styles.loadingDot}></div>
            <div className={styles.loadingDot}></div>
          </div>
          {loadingText && <span className={styles.loadingText}>{loadingText}</span>}
        </div>
      )}
      <div ref={messagesEndRef} />
    </div>
  );
}
