import { useEffect, useRef, useState } from 'react';
import { MessageCircle, SquarePen, X } from 'lucide-react';
import { searchChats } from '../../api/chatApi';
import styles from './SearchChats.module.css';

const SEARCH_DELAY_MS = 300; // wait until the user stops typing

// "Search chats" window, like ChatGPT: type to find chats by title or message text.
// It is only rendered while open, so it starts empty every time.
export default function SearchChats({ chats, onSelectChat, onNewChat, onClose }) {
  const [query, setQuery] = useState('');
  // Latest server answer, remembered together with the text it belongs to
  const [result, setResult] = useState(null);
  const inputRef = useRef(null);

  const text = query.trim();

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  // Escape closes the window
  useEffect(() => {
    const handleKeyDown = e => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  // Ask the backend after a short pause in typing
  useEffect(() => {
    if (!text) return;

    let cancelled = false; // ignore answers for text the user already changed
    const timer = setTimeout(async () => {
      try {
        const found = await searchChats(text);
        if (!cancelled) setResult({ text, chats: found, error: false });
      } catch {
        if (!cancelled) setResult({ text, chats: [], error: true });
      }
    }, SEARCH_DELAY_MS);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [text]);

  // Empty box → show all chats; otherwise the answer for the current text
  const current = result && result.text === text ? result : null;
  const shownChats = text ? current?.chats : chats;
  const isSearching = Boolean(text) && !current;

  const choose = action => {
    action();
    onClose();
  };

  return (
    <div className={styles.overlay} onMouseDown={onClose}>
      <div
        className={styles.dialog}
        role='dialog'
        aria-modal='true'
        aria-label='Search chats'
        onMouseDown={e => e.stopPropagation()} // clicks inside do not close it
      >
        <div className={styles.searchRow}>
          <input
            ref={inputRef}
            className={styles.input}
            type='text'
            placeholder='Search chats...'
            value={query}
            maxLength={100}
            onChange={e => setQuery(e.target.value)}
          />
          <button className={styles.closeBtn} title='Close' onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <div className={styles.results}>
          {!text && (
            <button className={styles.item} onClick={() => choose(onNewChat)}>
              <SquarePen size={18} />
              <span className={styles.title}>New chat</span>
            </button>
          )}

          {isSearching && <p className={styles.note}>Searching...</p>}

          {current?.error && (
            <p className={styles.note}>
              Could not search. Make sure the backend is running.
            </p>
          )}

          {current && !current.error && current.chats.length === 0 && (
            <p className={styles.note}>No chats found.</p>
          )}

          {shownChats?.length > 0 && (
            <>
              <p className={styles.groupTitle}>{text ? 'Results' : 'Recent chats'}</p>
              {shownChats.map(chat => (
                <button
                  key={chat.id}
                  className={styles.item}
                  title={chat.title}
                  onClick={() => choose(() => onSelectChat(chat.id))}
                >
                  <MessageCircle size={18} />
                  <span className={styles.title}>{chat.title}</span>
                </button>
              ))}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
