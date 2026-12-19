const express = require("express");

// Import the controller functions
const {
  getAttachment,
  getChats,
  getConversations,
  createConversation,
} = require("../controllers/chatController");

// Create a router (a mini-app for chat-related URLs)
const router = express.Router();

// Connect each URL + method to its controller
router.get("/chats", getChats);
router.get("/attachments/:id", getAttachment);
router.get("/conversations", getConversations);
router.post("/conversations", createConversation);

module.exports = router;
