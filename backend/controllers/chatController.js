const Conversation = require("../models/conversationModel");
const Chat = require("../models/chatModel");
const { generateAnswer } = require("../services/geminiService");

const MAX_QUESTION_LENGTH = 4000; // protect against huge requests
const HISTORY_LIMIT = 10; // how many previous messages to send as context

// Load the most recent messages, oldest first, starting with a user message
const getRecentHistory = async () => {
  const history = await Conversation.findRecent(HISTORY_LIMIT);

  // Gemini expects the conversation to start with a user message
  while (history.length > 0 && history[0].role !== "user") {
    history.shift();
  }

  return history;
};

// GET /api/chat/chats
// Returns all chats, most recently used first (for the sidebar)
const getChats = async (req, res) => {
  const chats = await Chat.findAll();

  res.status(200).json({
    success: true,
    data: { chats },
  });
};

// GET /api/chat/conversations
// Returns all saved messages, oldest first, so the chat reads top to bottom
const getConversations = async (req, res) => {
  const conversations = await Conversation.findAll();

  res.status(200).json({
    success: true,
    data: { conversations },
  });
};

// POST /api/chat/conversations
const createConversation = async (req, res) => {
  // ---- 1. Validate the request ----
  const question = req.body?.question;

  if (question === undefined) {
    return res
      .status(400)
      .json({ success: false, message: "Question is required." });
  }

  if (typeof question !== "string") {
    return res
      .status(400)
      .json({ success: false, message: "Question must be text." });
  }

  const trimmedQuestion = question.trim();

  if (trimmedQuestion === "") {
    return res
      .status(400)
      .json({ success: false, message: "Question cannot be empty." });
  }

  if (trimmedQuestion.length > MAX_QUESTION_LENGTH) {
    return res.status(400).json({
      success: false,
      message: `Question is too long (maximum ${MAX_QUESTION_LENGTH} characters).`,
    });
  }

  // ---- 2. Load recent history (context for follow-up questions) ----
  const history = await getRecentHistory();

  // ---- 3. Ask Gemini ----
  let answer;
  try {
    answer = await generateAnswer(history, trimmedQuestion);
  } catch (error) {
    // Log the real reason for the developer, send a safe message to the user
    console.error(
      "Gemini API error:",
      error.response?.data?.error?.message || error.message
    );
    return res.status(502).json({
      success: false,
      message: "The AI service is not available right now. Please try again.",
    });
  }

  // ---- 4. Save both messages (only after Gemini succeeded) ----
  const userConversation = await Conversation.create("user", trimmedQuestion);
  const assistantConversation = await Conversation.create("assistant", answer);

  // ---- 5. Return both saved messages in the shape the frontend expects ----
  res.status(201).json({
    success: true,
    data: { userConversation, assistantConversation },
  });
};

// Export the functions so the routes file can use them
module.exports = {
  getChats,
  getConversations,
  createConversation,
};
