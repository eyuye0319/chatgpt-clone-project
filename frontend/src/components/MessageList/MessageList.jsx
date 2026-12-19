import { Bot } from 'lucide-react';
import ChatMessage from '../ChatMessage/ChatMessage';
import styles from './MessageList.module.css';

export default function MessageList({
  conversations,
  isLoading,
  messagesEndRef,
  loadingText, // optional text next to the dots, e.g. while researching
  emptyTitle = 'What’s on your mind today?', // shown in an empty chat
  emptyText, // optional second line, e.g. what the chosen app does
  onRegenerate, // new version of the last answer (only in a saved chat)
  onEdit, // (messageId, newText): edit one of your saved questions
  onSwitchVersion, // (messageId): "< 2/3 >" show another version
}) {
  const lastIndex = conversations.length - 1;
  const last = conversations[lastIndex];
  // The typing dots show until the first words of the answer arrive
  const showDots = isLoading && !(last?.isStreaming && last.content);

  return (
    <div
      className={`${styles.messages} ${
        conversations.length === 0 && !isLoading ? styles.messagesEmpty : ''
      }`}
    >
      {conversations.length === 0 ? (
        <div className={styles.empty}>
          <span>{emptyTitle}</span>
          {emptyText && <span className={styles.emptyText}>{emptyText}</span>}
        </div>
      ) : (
        conversations.map((msg, index) =>
          // an answer with no words yet is shown as the typing dots below
          msg.isStreaming && !msg.content ? null : (
            <ChatMessage
              key={msg.id}
              role={msg.role}
              content={msg.content}
              attachments={msg.attachments}
              // error notes are not saved, so they get no buttons
              showActions={!msg.isError && !msg.isStreaming}
              isStreaming={msg.isStreaming}
              versions={msg.versions}
              onSwitchVersion={!isLoading ? onSwitchVersion : undefined}
              // saved questions only (not the one still being sent)
              onEdit={
                onEdit && msg.role === 'user' && !msg.isTemp && !isLoading
                  ? text => onEdit(msg.id, text)
                  : undefined
              }
              onRegenerate={
                index === lastIndex &&
                msg.role === 'assistant' &&
                !msg.isError &&
                !isLoading
                  ? onRegenerate
                  : undefined
              }
            />
          ),
        )
      )}

      {showDots && (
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
