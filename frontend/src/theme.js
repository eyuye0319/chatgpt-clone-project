// Light / dark theme (Settings → Theme), remembered in localStorage.
// "system" follows the computer's setting, like ChatGPT.
// The colors themselves are CSS variables in App.css; this only sets
// <html data-theme="light"> or "dark".

const STORAGE_KEY = 'theme';
export const THEMES = ['system', 'dark', 'light'];

const systemQuery = window.matchMedia('(prefers-color-scheme: light)');
let stopFollowingSystem = null;

// The saved choice: 'system', 'dark' (the default) or 'light'
export const getThemeChoice = () => {
  const saved = localStorage.getItem(STORAGE_KEY);
  return THEMES.includes(saved) ? saved : 'dark';
};

// Show the theme and remember the choice
export const applyTheme = (choice = getThemeChoice()) => {
  localStorage.setItem(STORAGE_KEY, choice);

  const show = () => {
    const light = choice === 'light' || (choice === 'system' && systemQuery.matches);
    document.documentElement.dataset.theme = light ? 'light' : 'dark';
  };
  show();

  // "System": change along with the computer's setting
  stopFollowingSystem?.();
  stopFollowingSystem = null;
  if (choice === 'system') {
    systemQuery.addEventListener('change', show);
    stopFollowingSystem = () => systemQuery.removeEventListener('change', show);
  }
};
