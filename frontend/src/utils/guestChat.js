// A guest's chat is kept in this browser tab (sessionStorage), so it is
// still there after a page reload, and it is saved into the account right
// after logging in or signing up (App.jsx). Only the text is kept: a guest's
// files exist only as local previews.
const KEY = 'guestChat';
const MAX_MESSAGES = 40; // the backend's limit for one imported chat

// { messages: [{ id, role, content }], appId } or null
export const loadGuestChat = () => {
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY));
    return saved && Array.isArray(saved.messages) && saved.messages.length > 0
      ? saved
      : null;
  } catch {
    return null;
  }
};

// conversations: the messages on screen (errors and the answer still being
// written are left out)
export const saveGuestChat = (conversations, appId) => {
  const messages = conversations
    .filter(msg => !msg.isError && !msg.isStreaming && msg.content?.trim())
    .slice(-MAX_MESSAGES)
    .map(({ id, role, content }) => ({ id, role, content }));
  // a saved chat starts with a question
  while (messages.length > 0 && messages[0].role !== 'user') messages.shift();

  if (messages.length === 0) sessionStorage.removeItem(KEY);
  else sessionStorage.setItem(KEY, JSON.stringify({ messages, appId }));
};

// Takes the guest chat out of the tab (it is saved only once). The same
// promise is returned while it is being saved, so React StrictMode (which
// runs effects twice in development) does not save it twice.
let pending = null;
export const takeGuestChat = save => {
  if (!pending) {
    const saved = loadGuestChat();
    sessionStorage.removeItem(KEY);
    pending = (saved ? save(saved) : Promise.resolve()).finally(() => {
      pending = null;
    });
  }
  return pending;
};
