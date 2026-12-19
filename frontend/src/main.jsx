import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import SharedChat from './components/SharedChat/SharedChat.jsx';
import { applyTheme } from './theme.js';
import './App.css';

// Set the saved theme before the first paint (no dark/light flash)
applyTheme();

// A shared link (/share/<token>) opens the read-only page, everything else the app
const shareMatch = window.location.pathname.match(/^\/share\/([A-Za-z0-9_-]+)\/?$/);

createRoot(document.getElementById('root')).render(
  <StrictMode>{shareMatch ? <SharedChat token={shareMatch[1]} /> : <App />}</StrictMode>,
);
