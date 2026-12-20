// All HTTP calls to the Express backend live in this file.
// Components call these functions instead of using axios directly.
import axios from 'axios';

// Online (Vercel) the backend address comes from VITE_API_URL;
// on your computer it falls back to the local backend.
const API_BASE_URL =
  import.meta.env.VITE_API_URL || 'http://localhost:3777/api';

// Private chats without accounts: this browser gets a random id once, saved
// in localStorage, and sends it with every request. The backend shows each
// browser only its own chats, projects and images.
const CLIENT_ID_KEY = 'clientId';
const getClientId = () => {
  let id = localStorage.getItem(CLIENT_ID_KEY);
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(id || '')) {
    // 16 random bytes as hex (crypto.randomUUID only works on https/localhost)
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    id = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
    localStorage.setItem(CLIENT_ID_KEY, id);
  }
  return id;
};
const clientHeaders = () => ({ 'X-Client-Id': getClientId() });

// axios with the X-Client-Id header on every request
const api = axios.create();
api.interceptors.request.use(config => {
  config.headers.set(clientHeaders());
  return config;
});

// GET /api/chat/chats → array of chats, most recently used first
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
    headers: { 'Content-Type': 'application/json', ...clientHeaders() },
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

  // A bad request (e.g. too long) gets a normal JSON error instead of a stream
  if (!response.ok) {
    const error = new Error(`HTTP ${response.status}`);
    error.userMessage = (await response.json().catch(() => null))?.message;
    throw error;
  }

  // The answer is NDJSON: one JSON event per line, and a piece of the
  // response may end in the middle of a line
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
