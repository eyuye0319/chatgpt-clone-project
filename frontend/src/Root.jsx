import { useEffect, useState } from 'react';
import App from './App.jsx';
import AuthPage from './components/AuthPage/AuthPage.jsx';
import { AUTH_EXPIRED_EVENT, getMe, hasToken, logout } from './api/chatApi';

// Shows the login page or the app, depending on whether someone is logged in.
// user: undefined while checking a saved login, null when logged out.
export default function Root() {
  const [user, setUser] = useState(() => (hasToken() ? undefined : null));
  const [notice, setNotice] = useState('');

  // A saved login: ask the backend who it belongs to (and if it still works)
  useEffect(() => {
    if (user !== undefined) return;
    let cancelled = false;
    getMe()
      .then(me => {
        if (!cancelled) setUser(me);
      })
      .catch(() => {
        if (cancelled) return;
        setNotice('Cannot reach the server right now. Please log in again in a minute.');
        setUser(null);
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  // Any request answered "Please log in" (401): back to the login page
  useEffect(() => {
    const handleExpired = () => {
      setNotice('Your login has ended. Please log in again.');
      setUser(null);
    };
    window.addEventListener(AUTH_EXPIRED_EVENT, handleExpired);
    return () => window.removeEventListener(AUTH_EXPIRED_EVENT, handleExpired);
  }, []);

  const handleLogout = async () => {
    await logout().catch(() => {}); // logged out here even if the server is unreachable
    setNotice('');
    setUser(null);
  };

  if (user === undefined) {
    // The free backend can take up to a minute to wake up
    return <div className='appLoading'>Loading…</div>;
  }

  if (!user) {
    return (
      <AuthPage
        notice={notice}
        onLoggedIn={loggedIn => {
          setNotice('');
          setUser(loggedIn);
        }}
      />
    );
  }

  // key: a different user gets a fresh app (no chats of the one before)
  return <App key={user.id} user={user} onLogout={handleLogout} />;
}
