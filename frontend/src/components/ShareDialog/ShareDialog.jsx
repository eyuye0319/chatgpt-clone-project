import { useState } from 'react';
import { Check, Copy, Link2, RefreshCw, Trash2 } from 'lucide-react';
import Modal from '../Modal/Modal';
import useCopy from '../../hooks/useCopy';
import { shareChat, shareUrl, unshareChat } from '../../api/chatApi';
import styles from './ShareDialog.module.css';

// "Share" a chat: a read-only link like ChatGPT's.
// The link shows the chat as it is when the link is created or updated.
// chat: { id, title, share_token }; onChange(chatId, token or null)
export default function ShareDialog({ chat, onChange, onClose }) {
  const [token, setToken] = useState(chat.share_token || null);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState('');
  const [copied, copy] = useCopy();

  const run = async action => {
    setIsBusy(true);
    setError('');
    try {
      await action();
    } catch (err) {
      console.error('Share error:', err);
      setError(err.response?.data?.message || 'Something went wrong. Please try again.');
    } finally {
      setIsBusy(false);
    }
  };

  // Create the link, or update it to include the newest messages
  const handleShare = () =>
    run(async () => {
      const newToken = await shareChat(chat.id);
      setToken(newToken);
      onChange(chat.id, newToken);
      copy(shareUrl(newToken)); // ready to paste, like ChatGPT
    });

  const handleDelete = () =>
    run(async () => {
      await unshareChat(chat.id);
      setToken(null);
      onChange(chat.id, null);
    });

  return (
    <Modal title={`Share "${chat.title}"`} onClose={onClose}>
      <p className={styles.note}>
        Anyone with the link can read this chat. Messages you send after creating
        the link are not shared until you update it.
      </p>

      {token ? (
        <>
          <div className={styles.linkRow}>
            <input
              className={styles.link}
              value={shareUrl(token)}
              readOnly
              aria-label='Shared link'
              onFocus={e => e.target.select()}
            />
            <button
              type='button'
              className={styles.primary}
              onClick={() => copy(shareUrl(token))}
            >
              {copied ? <Check size={16} /> : <Copy size={16} />}
              {copied ? 'Copied' : 'Copy link'}
            </button>
          </div>
          <div className={styles.actions}>
            <button
              type='button'
              className={styles.secondary}
              disabled={isBusy}
              onClick={handleShare}
            >
              <RefreshCw size={16} /> Update link
            </button>
            <button
              type='button'
              className={`${styles.secondary} ${styles.danger}`}
              disabled={isBusy}
              onClick={handleDelete}
            >
              <Trash2 size={16} /> Delete link
            </button>
          </div>
        </>
      ) : (
        <button
          type='button'
          className={styles.primary}
          disabled={isBusy}
          onClick={handleShare}
        >
          <Link2 size={16} /> {isBusy ? 'Creating…' : 'Create link'}
        </button>
      )}

      {error && <p className={styles.error}>{error}</p>}
    </Modal>
  );
}
