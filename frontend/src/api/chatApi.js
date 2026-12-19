// All HTTP calls to the Express backend live in this file.
// Components call these functions instead of using axios directly.
import axios from 'axios';

const API_BASE_URL = 'http://localhost:3777/api';

// GET /api/chat/chats → array of chats, most recently used first
export const getChats = async () => {
  const response = await axios.get(`${API_BASE_URL}/chat/chats`);
  return response.data.data.chats;
};

// GET /api/chat/chats?search=docker → chats whose title or messages contain the text
export const searchChats = async text => {
  const response = await axios.get(`${API_BASE_URL}/chat/chats`, {
    params: { search: text },
  });
  return response.data.data.chats;
};

// PATCH /api/chat/chats/5 → returns { id, title } with the saved title
export const renameChat = async (chatId, title) => {
  const response = await axios.patch(`${API_BASE_URL}/chat/chats/${chatId}`, {
    title,
  });
  return response.data.data.chat;
};

// PATCH /api/chat/chats/5 with { projectId } → move a chat into a project,
// or out of it with projectId null. Returns { id, title, project_id }
export const moveChatToProject = async (chatId, projectId) => {
  const response = await axios.patch(`${API_BASE_URL}/chat/chats/${chatId}`, {
    projectId,
  });
  return response.data.data.chat;
};

// DELETE /api/chat/chats/5 → deletes the chat with its messages and files
export const deleteChat = async chatId => {
  await axios.delete(`${API_BASE_URL}/chat/chats/${chatId}`);
};

// GET /api/chat/conversations?chatId=5 → messages of one chat
export const getConversations = async chatId => {
  const response = await axios.get(`${API_BASE_URL}/chat/conversations`, {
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
  const response = await axios.post(`${API_BASE_URL}/chat/conversations`, {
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
  const response = await axios.get(`${API_BASE_URL}/chat/images`);
  return response.data.data.images;
};

// POST /api/chat/chats/5/regenerate → a new version of the chat's last answer
export const regenerateAnswer = async (chatId, model = 'flash') => {
  const response = await axios.post(
    `${API_BASE_URL}/chat/chats/${chatId}/regenerate`,
    { model },
  );
  return response.data.data.assistantConversation;
};

// GET /api/chat/models → [{ id, name, description, model }] for the header picker
export const getModels = async () => {
  const response = await axios.get(`${API_BASE_URL}/chat/models`);
  return response.data.data.models;
};

// GET /api/chat/apps → [{ id, name, description, icon, starter }]
export const getApps = async () => {
  const response = await axios.get(`${API_BASE_URL}/chat/apps`);
  return response.data.data.apps;
};

// ---- Projects (folders that group chats) ----

// GET /api/chat/projects → [{ id, name, created_at, chat_count }], newest first
export const getProjects = async () => {
  const response = await axios.get(`${API_BASE_URL}/chat/projects`);
  return response.data.data.projects;
};

// POST /api/chat/projects → the new project { id, name, chat_count }
export const createProject = async name => {
  const response = await axios.post(`${API_BASE_URL}/chat/projects`, { name });
  return response.data.data.project;
};

// PATCH /api/chat/projects/3 → { id, name } with the saved name
export const renameProject = async (projectId, name) => {
  const response = await axios.patch(`${API_BASE_URL}/chat/projects/${projectId}`, {
    name,
  });
  return response.data.data.project;
};

// DELETE /api/chat/projects/3 → the project is deleted, its chats are kept
export const deleteProject = async projectId => {
  await axios.delete(`${API_BASE_URL}/chat/projects/${projectId}`);
};

// URL of a saved file, usable in <img src> or a link
export const attachmentUrl = id => `${API_BASE_URL}/chat/attachments/${id}`;
