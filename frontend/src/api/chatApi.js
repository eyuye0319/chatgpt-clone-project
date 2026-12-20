// All HTTP calls to the Express backend live in this file.
// Components call these functions instead of using axios directly.
import axios from 'axios';

// Online (Vercel) the backend address comes from VITE_API_URL;
// on your computer it falls back to the local backend.
const API_BASE_URL =
  import.meta.env.VITE_API_URL || 'http://localhost:3777/api';

// ---- Accounts ----
// After logging in, the backend gives a token. It is kept in localStorage and
// sent with every request as  Authorization: Bearer <token>; the backend then
// shows only this user's chats. A 401 answer means the login has ended.
const TOKEN_KEY = 'authToken';
const getToken = () => localStorage.getItem(TOKEN_KEY);
const authHeaders = () => {
  const token = getToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
};

// The login ended (expired, or logged out elsewhere): main.jsx shows the login page
export const AUTH_EXPIRED_EVENT = 'auth:expired';
const loginEnded = () => {
  localStorage.removeItem(TOKEN_KEY);
  window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
};

// Before accounts existed, each browser had a random id (X-Client-Id) and its
// own chats. Sending it with sign-up/login moves those chats into the account.
const oldBrowserId = () => {
  const id = localStorage.getItem('clientId');
  return id ? { 'X-Client-Id': id } : {};
};

// axios with the login token on every request
const api = axios.create();
api.interceptors.request.use(config => {
  config.headers.set(authHeaders());
  return config;
});
api.interceptors.response.use(undefined, error => {
  if (error.response?.status === 401) loginEnded();
  return Promise.reject(error);
});

export const hasToken = () => Boolean(getToken());

// The message to show for a failed sign-up/login (from the backend when it sent one)
const authError = (error, fallback) => {
  const wrapped = new Error(error.message);
  wrapped.userMessage =
    error.response?.data?.message ||
    (error.response ? fallback : 'Cannot reach the server. Please try again in a minute.');
  return wrapped;
};

const saveLogin = data => {
  localStorage.setItem(TOKEN_KEY, data.token);
  localStorage.removeItem('clientId'); // its chats now belong to the account
  return data.user;
};

// POST /api/auth/signup → the new user (and they are logged in)
export const signup = async ({ name, email, password }) => {
  try {
    const response = await axios.post(
      `${API_BASE_URL}/auth/signup`,
      { name, email, password },
      { headers: oldBrowserId() },
    );
    return saveLogin(response.data.data);
  } catch (error) {
    throw authError(error, 'Could not create the account. Please try again.');
  }
};

// POST /api/auth/login → the user
export const login = async ({ email, password }) => {
  try {
    const response = await axios.post(
      `${API_BASE_URL}/auth/login`,
      { email, password },
      { headers: oldBrowserId() },
    );
    return saveLogin(response.data.data);
  } catch (error) {
    throw authError(error, 'Could not log in. Please try again.');
  }
};

// POST /api/auth/forgot-password → the message to show (the same whether
// or not the email has an account)
export const forgotPassword = async email => {
  try {
    const response = await axios.post(`${API_BASE_URL}/auth/forgot-password`, { email });
    return response.data.message;
  } catch (error) {
    throw authError(error, 'Could not send the email. Please try again.');
  }
};

// POST /api/auth/reset-password → the user (logged in with the new password)
export const resetPassword = async (token, password) => {
  try {
    const response = await axios.post(`${API_BASE_URL}/auth/reset-password`, {
      token,
      password,
    });
    return saveLogin(response.data.data);
  } catch (error) {
    throw authError(error, 'Could not change the password. Please try again.');
  }
};

// GET /api/auth/me → the logged-in user (null when the saved token is not valid)
export const getMe = async () => {
  try {
    const response = await axios.get(`${API_BASE_URL}/auth/me`, { headers: authHeaders() });
    return response.data.data.user;
  } catch (error) {
    if (error.response?.status === 401) {
      localStorage.removeItem(TOKEN_KEY);
      return null;
    }
    throw error;
  }
};

// POST /api/auth/logout → the token stops working; forget it here too
export const logout = async () => {
  try {
    await axios.post(`${API_BASE_URL}/auth/logout`, null, {
      headers: authHeaders(),
    });
  } finally {
    localStorage.removeItem(TOKEN_KEY);
  }
};

// Settings → Change password. A wrong current password is a 401 too, so
// these two use axios directly: that 401 must not end the login.
export const changePassword = async (currentPassword, newPassword) => {
  try {
    await axios.post(
      `${API_BASE_URL}/auth/change-password`,
      { currentPassword, newPassword },
      { headers: authHeaders() },
    );
  } catch (error) {
    throw authError(error, 'Could not change the password. Please try again.');
  }
};

// Settings → Delete account: the account and all its chats are deleted
export const deleteAccount = async password => {
  try {
    await axios.delete(`${API_BASE_URL}/auth/account`, {
      headers: authHeaders(),
      data: { password },
    });
    localStorage.removeItem(TOKEN_KEY);
  } catch (error) {
    throw authError(error, 'Could not delete the account. Please try again.');
  }
};

// POST /api/chat/chats/import: save the chat made as a guest (after
// logging in). messages: [{ role, content }]. Returns the new chat.
export const importGuestChat = async (messages, appId = null) => {
  const response = await api.post(`${API_BASE_URL}/chat/chats/import`, { messages, appId });
  return response.data.data.chat;
};

export const getChats = async () => {
  const response = await api.get(`${API_BASE_URL}/chat/chats`);
  return response.data.data.chats;
};

// GET /api/chat/chats?search=docker → chats whose title or messages contain the text
export const searchChats = async text => {
  const response = await api.get(`${API_BASE_URL}/chat/chats`, {
    params: { search: text },
  });
  return response.data.data.chats;
};

// PATCH /api/chat/chats/5 → returns { id, title } with the saved title
export const renameChat = async (chatId, title) => {
  const response = await api.patch(`${API_BASE_URL}/chat/chats/${chatId}`, {
    title,
  });
  return response.data.data.chat;
};

// PATCH /api/chat/chats/5 with { projectId } → move a chat into a project,
// or out of it with projectId null. Returns { id, title, project_id }
export const moveChatToProject = async (chatId, projectId) => {
  const response = await api.patch(`${API_BASE_URL}/chat/chats/${chatId}`, {
    projectId,
  });
  return response.data.data.chat;
};

// DELETE /api/chat/chats/5 → deletes the chat with its messages and files
export const deleteChat = async chatId => {
  await api.delete(`${API_BASE_URL}/chat/chats/${chatId}`);
};

// PATCH /api/chat/chats/5 with { archived } → archive a chat (hidden from
// Recents) or bring it back with archived false
export const setChatArchived = async (chatId, archived) => {
  await api.patch(`${API_BASE_URL}/chat/chats/${chatId}`, { archived });
};

// GET /api/chat/chats?archived=true → the archived chats (Settings)
export const getArchivedChats = async () => {
  const response = await api.get(`${API_BASE_URL}/chat/chats`, {
    params: { archived: true },
  });
  return response.data.data.chats;
};

// POST /api/chat/chats/5/share → create or update the shared link.
// Returns the link's token: the page is /share/<token>
export const shareChat = async chatId => {
  const response = await api.post(`${API_BASE_URL}/chat/chats/${chatId}/share`);
  return response.data.data.shareToken;
};

// DELETE /api/chat/chats/5/share → the shared link stops working
export const unshareChat = async chatId => {
  await api.delete(`${API_BASE_URL}/chat/chats/${chatId}/share`);
};

// GET /api/chat/share/<token> → { title, conversations } of a shared chat
export const getSharedChat = async token => {
  const response = await api.get(
    `${API_BASE_URL}/chat/share/${encodeURIComponent(token)}`,
  );
  return response.data.data;
};

// The full address of a shared link, e.g. http://localhost:5173/share/abc
export const shareUrl = token => `${window.location.origin}/share/${token}`;

// GET /api/chat/conversations?chatId=5 → messages of one chat
export const getConversations = async chatId => {
  const response = await api.get(`${API_BASE_URL}/chat/conversations`, {
    params: { chatId },
  });
  return response.data.data.conversations;
};

// POST /api/chat/conversations
// chatId null → the backend starts a new chat
// options.attachments: [{ name, mimeType, data (base64) }]
// options.thinking: true → the AI thinks longer before answering
// options.deepResearch: true → the AI writes a long, structured report
// options.projectId: start the new chat inside this project
// options.appId: start the new chat with an app (e.g. "sql-helper" or "codex")
// options.model: "flash" or "lite" (the header's model picker)
// returns { chat, userConversation, assistantConversation }
export const sendQuestion = async (
  question,
  chatId = null,
  {
    attachments = [],
    thinking = false,
    deepResearch = false,
    projectId = null,
    appId = null,
    model = 'flash',
  } = {},
) => {
  const response = await api.post(`${API_BASE_URL}/chat/conversations`, {
    question,
    chatId,
    attachments,
    thinking,
    deepResearch,
    projectId,
    appId,
    model,
  });
  return response.data.data;
};

// GET /api/chat/images → every attached image, newest first:
// [{ id, name, mimeType, createdAt, chatId, chatTitle }]
export const getImages = async () => {
  const response = await api.get(`${API_BASE_URL}/chat/images`);
  return response.data.data.images;
};

// Reads a streamed answer (NDJSON: one JSON event per line; a piece of the
// response may end in the middle of a line). Calls onStart(event) and
// onText(text); returns the "done" event, or throws for an "error" event.
const readAnswerStream = async (response, { onStart, onText }) => {
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let result = null;

  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    let lineEnd;
    while ((lineEnd = buffer.indexOf('\n')) !== -1) {
      const line = buffer.slice(0, lineEnd).trim();
      buffer = buffer.slice(lineEnd + 1);
      if (!line) continue;

      const event = JSON.parse(line);
      if (event.type === 'start') onStart?.(event);
      else if (event.type === 'text') onText?.(event.text);
      else if (event.type === 'done') result = event;
      else if (event.type === 'error') {
        const error = new Error(event.message);
        error.userMessage = event.message;
        error.chatRemoved = event.chatRemoved; // a new chat was undone
        throw error;
      }
    }
  }

  if (!result) throw new Error('The answer stopped unexpectedly.');
  return result;
};

// POST /api/chat/guest/stream: chat without an account. Nothing is saved:
// the earlier messages of the chat are sent as history for context.
// history: [{ role, content }]; options: attachments, thinking, deepResearch,
// appId, model. Returns { assistantConversation: { role, content } }.
export const streamGuestQuestion = async (
  question,
  history,
  {
    attachments = [],
    thinking = false,
    deepResearch = false,
    appId = null,
    model = 'flash',
  } = {},
  { onText, signal } = {},
) => {
  const response = await fetch(`${API_BASE_URL}/chat/guest/stream`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      question,
      history,
      attachments,
      thinking,
      deepResearch,
      appId,
      model,
    }),
    signal,
  });

  // A bad request, or the hourly limit for guests (429)
  if (!response.ok) {
    const error = new Error(`HTTP ${response.status}`);
    error.userMessage = (await response.json().catch(() => null))?.message;
    throw error;
  }

  return readAnswerStream(response, { onText });
};

// POST /api/chat/conversations/stream: the same request as sendQuestion, but
// the answer arrives in pieces while the AI writes it (word by word).
// axios cannot read a response while it is still arriving, so this uses fetch.
// handlers.onStart({ chat, userConversation }): the question is saved
// handlers.onText(text): the next piece of the answer
// handlers.signal: an AbortSignal; aborting it is the "Stop" button
// Returns { assistantConversation } when the answer is complete.
// Errors have a userMessage that is safe to show.
export const streamQuestion = async (
  question,
  chatId = null,
  {
    attachments = [],
    thinking = false,
    deepResearch = false,
    projectId = null,
    appId = null,
    model = 'flash',
    editMessageId = null, // "Edit": replace this question and what follows
  } = {},
  { onStart, onText, signal } = {},
) => {
  const response = await fetch(`${API_BASE_URL}/chat/conversations/stream`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify({
      question,
      chatId,
      attachments,
      thinking,
      deepResearch,
      projectId,
      appId,
      model,
      editMessageId,
    }),
    signal,
  });

  if (response.status === 401) loginEnded();

  // A bad request (e.g. too long) gets a normal JSON error instead of a stream
  if (!response.ok) {
    const error = new Error(`HTTP ${response.status}`);
    error.userMessage = (await response.json().catch(() => null))?.message;
    throw error;
  }

  return readAnswerStream(response, { onStart, onText });
};

// POST /api/chat/chats/5/regenerate → a new version of the chat's last answer.
// Returns the chat's messages, now showing the new answer ("< 2/2 >").
export const regenerateAnswer = async (chatId, model = 'flash') => {
  const response = await api.post(
    `${API_BASE_URL}/chat/chats/${chatId}/regenerate`,
    { model },
  );
  return response.data.data.conversations;
};

// POST /api/chat/chats/5/versions { messageId } → "< 2/3 >": show another
// version of a message. Returns the chat's messages in that version.
export const switchVersion = async (chatId, messageId) => {
  const response = await api.post(`${API_BASE_URL}/chat/chats/${chatId}/versions`, {
    messageId,
  });
  return response.data.data.conversations;
};

// GET /api/chat/models → [{ id, name, description, model }] for the header picker
export const getModels = async () => {
  const response = await api.get(`${API_BASE_URL}/chat/models`);
  return response.data.data.models;
};

// GET /api/chat/apps → [{ id, name, description, icon, starter }]
export const getApps = async () => {
  const response = await api.get(`${API_BASE_URL}/chat/apps`);
  return response.data.data.apps;
};

// ---- Projects (folders that group chats) ----

// GET /api/chat/projects → [{ id, name, created_at, chat_count }], newest first
export const getProjects = async () => {
  const response = await api.get(`${API_BASE_URL}/chat/projects`);
  return response.data.data.projects;
};

// POST /api/chat/projects → the new project { id, name, chat_count }
export const createProject = async name => {
  const response = await api.post(`${API_BASE_URL}/chat/projects`, { name });
  return response.data.data.project;
};

// PATCH /api/chat/projects/3 → { id, name } with the saved name
export const renameProject = async (projectId, name) => {
  const response = await api.patch(`${API_BASE_URL}/chat/projects/${projectId}`, {
    name,
  });
  return response.data.data.project;
};

// DELETE /api/chat/projects/3 → the project is deleted, its chats are kept
export const deleteProject = async projectId => {
  await api.delete(`${API_BASE_URL}/chat/projects/${projectId}`);
};

// URL of a saved file, usable in <img src> or a link.
// file: { id, key } from a message or the gallery; the key is the permission.
export const attachmentUrl = file =>
  `${API_BASE_URL}/chat/attachments/${file.id}?key=${encodeURIComponent(file.key || '')}`;
