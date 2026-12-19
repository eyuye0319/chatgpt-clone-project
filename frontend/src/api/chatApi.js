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
// returns { chat, userConversation, assistantConversation }
export const sendQuestion = async (
  question,
  chatId = null,
  { attachments = [], thinking = false } = {},
) => {
  const response = await axios.post(`${API_BASE_URL}/chat/conversations`, {
    question,
    chatId,
    attachments,
    thinking,
  });
  return response.data.data;
};

// GET /api/chat/images → every attached image, newest first:
// [{ id, name, mimeType, createdAt, chatId, chatTitle }]
export const getImages = async () => {
  const response = await axios.get(`${API_BASE_URL}/chat/images`);
  return response.data.data.images;
};

// URL of a saved file, usable in <img src> or a link
export const attachmentUrl = id => `${API_BASE_URL}/chat/attachments/${id}`;
