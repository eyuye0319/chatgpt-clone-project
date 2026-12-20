import { useEffect, useState } from 'react';
import { Eye, EyeOff, X } from 'lucide-react';
import { forgotPassword, login, resetPassword, signup } from '../../api/chatApi';
import { loadGuestChat } from '../../utils/guestChat';
import styles from './AuthPage.module.css';

const TEXTS = {
  login: {
    title: 'Welcome back',
    subtitle: 'Log in to see your saved chats.',
    submit: 'Log in',
  },
  signup: {
    title: 'Create an account',
    subtitle: 'Sign up for free to save your chats and see them on every device.',
    submit: 'Sign up',
  },
  forgot: {
    title: 'Reset your password',
    subtitle: 'Enter your email and we’ll send you a link to choose a new password.',
    submit: 'Send reset link',
  },
  reset: {
    title: 'Choose a new password',
    subtitle: 'After this you are logged in here, and logged out everywhere else.',
    submit: 'Save new password',
  },
};

// Log in / Sign up, like ChatGPT's: one card that switches between them.
// It opens over the chat (logging in is optional: guests can chat too).
// Also "Forgot password?" (mode 'forgot') and the page of the emailed link
// (mode 'reset', with its resetToken).
// onLoggedIn(user) is called when it worked (the token is already saved);
// onClose closes it (the X button, Escape or a click outside the card).
export default function AuthPage({
  onLoggedIn,
  onClose,
  initialMode = 'login',
  resetToken = '',
  notice = '',
}) {
  const [mode, setMode] = useState(initialMode); // 'login', 'signup', 'forgot' or 'reset'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [sentMessage, setSentMessage] = useState(''); // after "Send reset link"
  const [isSending, setIsSending] = useState(false);

  const isSignup = mode === 'signup';
  const newPassword = isSignup || mode === 'reset'; // the password rules apply
  const text = TEXTS[mode];
  // Chatted as a guest: that chat is saved into the account (App.jsx)
  const [hasGuestChat] = useState(() => Boolean(loadGuestChat()));

  useEffect(() => {
    const handleKey = event => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const switchMode = next => {
    setMode(next);
    setError('');
    setSentMessage('');
  };

  const handleSubmit = async event => {
    event.preventDefault();
    setError('');
    setIsSending(true);
    try {
      if (mode === 'forgot') {
        setSentMessage(await forgotPassword(email));
        setIsSending(false);
        return;
      }
      const user =
        mode === 'signup'
          ? await signup({ name, email, password })
          : mode === 'reset'
            ? await resetPassword(resetToken, password)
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
        <h1 className={styles.title}>{text.title}</h1>
        <p className={styles.subtitle}>{text.subtitle}</p>

        {hasGuestChat && (mode === 'login' || mode === 'signup') && (
          <p className={styles.guestNote}>Your current chat will be saved to your account.</p>
        )}

        {notice && !error && !sentMessage && <p className={styles.notice}>{notice}</p>}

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

        {mode !== 'reset' && (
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
        )}

        {mode !== 'forgot' && (
          <label className={styles.field}>
            <span>{mode === 'reset' ? 'New password' : 'Password'}</span>
            <div className={styles.passwordBox}>
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={e => setPassword(e.target.value)}
                autoComplete={newPassword ? 'new-password' : 'current-password'}
                minLength={newPassword ? 8 : undefined}
                maxLength={128}
                required
                autoFocus={mode === 'reset'}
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
            {newPassword && (
              <small className={styles.hint}>
                At least 8 characters, with a letter and a number.
              </small>
            )}
          </label>
        )}

        {mode === 'login' && (
          <button
            type='button'
            className={styles.forgotLink}
            onClick={() => switchMode('forgot')}
          >
            Forgot password?
          </button>
        )}

        {sentMessage && (
          <p className={styles.notice} role='status'>
            {sentMessage} Check your inbox (and spam folder). The link works for 30
            minutes.
          </p>
        )}

        {error && (
          <p className={styles.error} role='alert'>
            {error}
          </p>
        )}

        <button type='submit' className={styles.submit} disabled={isSending}>
          {isSending ? 'Please wait…' : sentMessage ? 'Send again' : text.submit}
        </button>

        <p className={styles.switch}>
          {mode === 'login' && (
            <>
              Don’t have an account?{' '}
              <button type='button' onClick={() => switchMode('signup')}>
                Sign up
              </button>
            </>
          )}
          {mode === 'signup' && (
            <>
              Already have an account?{' '}
              <button type='button' onClick={() => switchMode('login')}>
                Log in
              </button>
            </>
          )}
          {(mode === 'forgot' || mode === 'reset') && (
            <button type='button' onClick={() => switchMode(mode === 'reset' ? 'forgot' : 'login')}>
              {mode === 'reset' ? 'Ask for a new link' : 'Back to log in'}
            </button>
          )}
        </p>
      </form>
    </div>
  );
}
