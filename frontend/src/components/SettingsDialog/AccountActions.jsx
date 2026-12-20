import { useState } from 'react';
import { KeyRound, Trash2 } from 'lucide-react';
import { changePassword, deleteAccount } from '../../api/chatApi';
import styles from './SettingsDialog.module.css';

// Settings → Account: "Change password" and "Delete account". Each opens a
// small form here. onAccountDeleted() is called after the account is gone.
export default function AccountActions({ onAccountDeleted }) {
  const [open, setOpen] = useState(null); // null, 'password' or 'delete'
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(''); // success message
  const [isSending, setIsSending] = useState(false);

  const toggle = form => {
    setOpen(open === form ? null : form);
    setCurrentPassword('');
    setNewPassword('');
    setError('');
    setDone('');
  };

  const handleChangePassword = async event => {
    event.preventDefault();
    setError('');
    setIsSending(true);
    try {
      await changePassword(currentPassword, newPassword);
      setOpen(null);
      setDone('Password changed. You were logged out on your other devices.');
    } catch (err) {
      setError(err.userMessage);
    } finally {
      setIsSending(false);
    }
  };

  const handleDelete = async event => {
    event.preventDefault();
    setError('');
    setIsSending(true);
    try {
      await deleteAccount(currentPassword);
      onAccountDeleted();
    } catch (err) {
      setError(err.userMessage);
      setIsSending(false);
    }
  };

  return (
    <div className={styles.accountActions}>
      <div className={styles.actionButtons}>
        <button
          type='button'
          className={styles.logoutBtn}
          aria-expanded={open === 'password'}
          onClick={() => toggle('password')}
        >
          <KeyRound size={16} />
          Change password
        </button>
        <button
          type='button'
          className={`${styles.logoutBtn} ${styles.dangerBtn}`}
          aria-expanded={open === 'delete'}
          onClick={() => toggle('delete')}
        >
          <Trash2 size={16} />
          Delete account
        </button>
      </div>

      {done && (
        <p className={styles.formNote} role='status'>
          {done}
        </p>
      )}

      {open === 'password' && (
        <form className={styles.accountForm} onSubmit={handleChangePassword}>
          <label className={styles.formField}>
            <span>Current password</span>
            <input
              type='password'
              value={currentPassword}
              onChange={e => setCurrentPassword(e.target.value)}
              autoComplete='current-password'
              maxLength={128}
              required
              autoFocus
            />
          </label>
          <label className={styles.formField}>
            <span>New password</span>
            <input
              type='password'
              value={newPassword}
              onChange={e => setNewPassword(e.target.value)}
              autoComplete='new-password'
              minLength={8}
              maxLength={128}
              required
            />
            <small>At least 8 characters, with a letter and a number.</small>
          </label>
          {error && (
            <p className={styles.formError} role='alert'>
              {error}
            </p>
          )}
          <button type='submit' className={styles.formSubmit} disabled={isSending}>
            {isSending ? 'Please wait…' : 'Save new password'}
          </button>
        </form>
      )}

      {open === 'delete' && (
        <form className={styles.accountForm} onSubmit={handleDelete}>
          <p className={styles.formWarning}>
            This deletes your account with all its chats, files and projects. It cannot be
            undone.
          </p>
          <label className={styles.formField}>
            <span>Enter your password to confirm</span>
            <input
              type='password'
              value={currentPassword}
              onChange={e => setCurrentPassword(e.target.value)}
              autoComplete='current-password'
              maxLength={128}
              required
              autoFocus
            />
          </label>
          {error && (
            <p className={styles.formError} role='alert'>
              {error}
            </p>
          )}
          <button
            type='submit'
            className={`${styles.formSubmit} ${styles.formDanger}`}
            disabled={isSending}
          >
            {isSending ? 'Deleting…' : 'Delete my account'}
          </button>
        </form>
      )}
    </div>
  );
}
