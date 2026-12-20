import { useEffect, useState } from 'react';
import { Eye, EyeOff, X } from 'lucide-react';
import { login, signup } from '../../api/chatApi';
import styles from './AuthPage.module.css';

// Log in / Sign up, like ChatGPT's: one card that switches between the two.
// It opens over the chat (logging in is optional: guests can chat too).
// onLoggedIn(user) is called when it worked (the token is already saved);
// onClose closes it (the X button, Escape or a click outside the card).
export default function AuthPage({
  onLoggedIn,
  onClose,
  initialMode = 'login',
  notice = '',
}) {
  const [mode, setMode] = useState(initialMode); // 'login' or 'signup'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isSending, setIsSending] = useState(false);

  const isSignup = mode === 'signup';

  useEffect(() => {
    const handleKey = event => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const switchMode = () => {
    setMode(isSignup ? 'login' : 'signup');
    setError('');
  };

  const handleSubmit = async event => {
    event.preventDefault();
    setError('');
    setIsSending(true);
    try {
      const user = isSignup
        ? await signup({ name, email, password })
        : await login({ email, password });
      onLoggedIn(user);
    } catch (err) {
      setError(err.userMessage || 'Something went wrong. Please try again.');
      setIsSending(false);
    }
  };

  return (
    <div
      className={styles.page}
      onMouseDown={event => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <form className={styles.card} onSubmit={handleSubmit}>
        <button
          type='button'
          className={styles.close}
          title='Close'
          aria-label='Close'
          onClick={onClose}
        >
          <X size={18} />
        </button>
        {/* The app icon (same as public/favicon.svg), in the text color */}
        <svg className={styles.logo} viewBox='0 0 32 32' aria-hidden='true'>
          <polygon
            points='16,3.5 26.83,9.75 26.83,22.25 16,28.5 5.17,22.25 5.17,9.75'
            fill='none'
            stroke='currentColor'
            strokeWidth='2.6'
            strokeLinejoin='round'
          />
          <circle cx='10.6' cy='16' r='1.9' fill='currentColor' />
          <circle cx='16' cy='16' r='1.9' fill='currentColor' />
          <circle cx='21.4' cy='16' r='1.9' fill='currentColor' />
        </svg>
        <h1 className={styles.title}>{isSignup ? 'Create an account' : 'Welcome back'}</h1>
        <p className={styles.subtitle}>
          {isSignup
            ? 'Sign up for free to save your chats and see them on every device.'
            : 'Log in to see your saved chats.'}
        </p>

        {notice && !error && <p className={styles.notice}>{notice}</p>}

        {isSignup && (
          <label className={styles.field}>
            <span>Name</span>
            <input
              type='text'
              value={name}
              onChange={e => setName(e.target.value)}
              autoComplete='name'
              maxLength={50}
              required
              autoFocus
            />
          </label>
        )}

        <label className={styles.field}>
          <span>Email</span>
          <input
            type='email'
            value={email}
            onChange={e => setEmail(e.target.value)}
            autoComplete='email'
            maxLength={254}
            required
            autoFocus={!isSignup}
          />
        </label>

        <label className={styles.field}>
          <span>Password</span>
          <div className={styles.passwordBox}>
            <input
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={e => setPassword(e.target.value)}
              autoComplete={isSignup ? 'new-password' : 'current-password'}
              minLength={isSignup ? 8 : undefined}
              maxLength={128}
              required
            />
            <button
              type='button'
              className={styles.eye}
              title={showPassword ? 'Hide password' : 'Show password'}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              onClick={() => setShowPassword(shown => !shown)}
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
          {isSignup && (
            <small className={styles.hint}>At least 8 characters, with a letter and a number.</small>
          )}
        </label>

        {error && (
          <p className={styles.error} role='alert'>
            {error}
          </p>
        )}

        <button type='submit' className={styles.submit} disabled={isSending}>
          {isSending ? 'Please wait…' : isSignup ? 'Sign up' : 'Log in'}
        </button>

        <p className={styles.switch}>
          {isSignup ? 'Already have an account?' : 'Don’t have an account?'}{' '}
          <button type='button' onClick={switchMode}>
            {isSignup ? 'Log in' : 'Sign up'}
          </button>
        </p>
      </form>
    </div>
  );
}
