import { useEffect, useState } from 'react';
import ChatMessage from '../ChatMessage/ChatMessage';
import { getSharedChat } from '../../api/chatApi';
import styles from './SharedChat.module.css';

// The page a shared link opens (/share/<token>): the chat, read-only,
// without the sidebar or the input. Shows only what was shared.
export default function SharedChat({ token }) {
  const [chat, setChat] = useState(null); // { title, conversations }
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    getSharedChat(token)
      .then(data => {
        if (cancelled) return;
        setChat(data);
        document.title = `${data.title} · ChatGPT Clone`;
      })
      .catch(err => {
        if (cancelled) return;
        setError(
          err.response?.status === 404
            ? 'This shared link does not exist or was deleted.'
            : 'Could not load this shared chat. Please try again.',
        );
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <a href='/' className={styles.brand}>
          ChatGPT Clone
        </a>
        <a href='/' className={styles.start}>
          Start your own chat
        </a>
      </header>

      <main className={styles.main}>
        {error && <p className={styles.notice}>{error}</p>}
        {!error && !chat && <p className={styles.notice}>Loading…</p>}
        {chat && (
          <>
            <h1 className={styles.title}>{chat.title}</h1>
            <p className={styles.subtitle}>Shared chat · read-only</p>
            <div className={styles.messages}>
              {chat.conversations.map(message => (
                <ChatMessage
                  key={message.id}
                  role={message.role}
                  content={message.content}
                  attachments={message.attachments}
                  showActions={message.role === 'assistant'} // Copy / Read aloud
                />
              ))}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
