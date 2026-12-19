// All HTTP calls to the Express backend live in this file.
// Components call these functions instead of using axios directly.
import axios from 'axios';

const API_BASE_URL = 'http://localhost:3777/api';

// GET /api/chat/chats → array of chats, most recently used first
export const getChats = async () => {
  const response = await axios.get(`${API_BASE_URL}/chat/chats`);
  return response.data.data.chats;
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
// returns { chat, userConversation, assistantConversation }
export const sendQuestion = async (question, chatId = null) => {
  const response = await axios.post(`${API_BASE_URL}/chat/conversations`, {
    question,
    chatId,
  });
  return response.data.data;
};
