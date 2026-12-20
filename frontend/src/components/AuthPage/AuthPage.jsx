import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { login, signup } from '../../api/chatApi';
import styles from './AuthPage.module.css';

// Log in / Sign up, like ChatGPT's: one card that switches between the two.
// onLoggedIn(user) is called when it worked (the token is already saved).
export default function AuthPage({ onLoggedIn, notice = '' }) {
  const [mode, setMode] = useState('login'); // 'login' or 'signup'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isSending, setIsSending] = useState(false);

  const isSignup = mode === 'signup';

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
    <div className={styles.page}>
      <form className={styles.card} onSubmit={handleSubmit}>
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
            ? 'Your chats are saved to your account, on every device.'
            : 'Log in to see your chats.'}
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
