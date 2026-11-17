// GET /api/chat/conversations
// Returns all saved messages (we'll add the real logic in Step 5)
const getConversations = async (req, res) => {
  res.status(200).json({
    success: true,
    message: "GET conversations route works (logic coming soon)",
  });
};

// POST /api/chat/conversations
// Receives a question, asks Gemini, saves both messages (logic in Step 4)
const createConversation = async (req, res) => {
  res.status(200).json({
    success: true,
    message: "POST conversations route works (logic coming soon)",
    receivedBody: req.body, // temporary: lets us see what Postman sent
  });
};

// Export both functions so the routes file can use them
module.exports = {
  getConversations,
  createConversation,
};
