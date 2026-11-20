const db = require("../config/db");

const MAX_QUESTION_LENGTH = 4000; // protect against huge requests
const HISTORY_LIMIT = 10; // how many previous messages to send as context

// Load the most recent messages, oldest first, starting with a user message
const getRecentHistory = async () => {
  // "?" is a placeholder: mysql2 inserts the value safely (no SQL injection)
  const [rows] = await db.query(
    "SELECT role, content FROM conversations ORDER BY id DESC LIMIT ?",
    [HISTORY_LIMIT]
  );
  const history = rows.reverse(); // newest-first → oldest-first

  // Gemini expects the conversation to start with a user message
  while (history.length > 0 && history[0].role !== "user") {
    history.shift();
  }

  return history;
};

// GET /api/chat/conversations
// Returns all saved messages (we'll add the real logic in Step 5)
const getConversations = async (req, res) => {
  res.status(200).json({
    success: true,
    message: "GET conversations route works (logic coming soon)",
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

  res.status(200).json({
    success: true,
    message: "Question is valid (AI answer coming soon)",
    question: trimmedQuestion,
  });
};

// Export both functions so the routes file can use them
module.exports = {
  getConversations,
  createConversation,
};
