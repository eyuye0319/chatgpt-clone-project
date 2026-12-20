import { useCallback, useEffect, useState } from 'react';
import App from './App.jsx';
import AuthPage from './components/AuthPage/AuthPage.jsx';
import { AUTH_EXPIRED_EVENT, getMe, hasToken, logout } from './api/chatApi';

// Shows the app. Logging in is optional, like ChatGPT: guests can chat
// right away (nothing is saved); the Log in / Sign up window opens over it.
// user: undefined while checking a saved login, null for a guest.
// The link in a "Forgot password?" email: /reset-password#token=...
// Read once, then removed from the address bar and history.
const readResetToken = () => {
  if (window.location.pathname !== '/reset-password') return '';
  const token = new URLSearchParams(window.location.hash.slice(1)).get('token') || '';
  window.history.replaceState(null, '', '/');
  return token;
};
const initialResetToken = readResetToken();

export default function Root() {
  const [user, setUser] = useState(() => (hasToken() ? undefined : null));
  // null, 'login', 'signup' or 'reset' (the emailed link)
  const [authMode, setAuthMode] = useState(initialResetToken ? 'reset' : null);
  const [notice, setNotice] = useState('');

  // A saved login: ask the backend who it belongs to (and if it still works)
  useEffect(() => {
    if (user !== undefined) return;
    let cancelled = false;
    getMe()
      .then(me => {
        if (!cancelled) setUser(me); // null: the login ended, chat as a guest
      })
      .catch(() => {
        if (cancelled) return;
        setNotice('Cannot reach the server right now. Please log in again in a minute.');
        setAuthMode('login');
        setUser(null);
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  // Any request answered "Please log in" (401): back to guest mode, and
  // the Log in window explains why
  useEffect(() => {
    const handleExpired = () => {
      setNotice('Your login has ended. Please log in again.');
      setAuthMode('login');
      setUser(null);
    };
    window.addEventListener(AUTH_EXPIRED_EVENT, handleExpired);
    return () => window.removeEventListener(AUTH_EXPIRED_EVENT, handleExpired);
  }, []);

  const handleLogout = async () => {
    await logout().catch(() => {}); // logged out here even if the server is unreachable
    setUser(null);
  };

  // Settings → Delete account: the account is gone, back to guest mode
  const handleAccountDeleted = () => setUser(null);

  const openAuth = useCallback(mode => {
    setNotice('');
    setAuthMode(mode);
  }, []);
  const closeAuth = useCallback(() => setAuthMode(null), []);

  if (user === undefined) {
    // The free backend can take up to a minute to wake up
    return <div className='appLoading'>Loading…</div>;
  }

  return (
    <>
      {/* key: a different user (or a guest) gets a fresh app */}
      <App
        key={user ? user.id : 'guest'}
        user={user}
        onLogout={handleLogout}
        onAccountDeleted={handleAccountDeleted}
        onOpenAuth={openAuth}
      />
      {authMode && (
        <AuthPage
          key={authMode}
          initialMode={authMode}
          resetToken={initialResetToken}
          notice={notice}
          onClose={closeAuth}
          onLoggedIn={loggedIn => {
            setAuthMode(null);
            setNotice('');
            setUser(loggedIn);
          }}
        />
      )}
    </>
  );
}
