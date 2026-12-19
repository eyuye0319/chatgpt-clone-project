// All HTTP calls to the Express backend live in this file.
// Components call these functions instead of using axios directly.
import axios from 'axios';

const API_BASE_URL = 'http://localhost:3777/api';

// GET /api/chat/conversations → array of messages
export const getConversations = async () => {
  const response = await axios.get(`${API_BASE_URL}/chat/conversations`);
  return response.data.data.conversations;
};

// POST /api/chat/conversations → { userConversation, assistantConversation }
export const sendQuestion = async question => {
  const response = await axios.post(`${API_BASE_URL}/chat/conversations`, {
    question,
  });
  return response.data.data;
};
