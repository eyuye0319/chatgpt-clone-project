const express = require("express");

// Import the controller functions
const {
  createConversationStream,
  createGuestStream,
  importGuestChat,
  deleteChat,
  getApps,
  getModels,
  regenerateAnswer,
  switchVersion,
  shareChat,
  unshareChat,
  getSharedChat,
  getImages,
  getAttachment,
  getChats,
  updateChat,
  getConversations,
  createConversation,
} = require("../controllers/chatController");
const {
  getProjects,
  createProject,
  renameProject,
  deleteProject,
} = require("../controllers/projectController");

const { requireAuth } = require("../middleware/auth");

// Create a router (a mini-app for chat-related URLs)
const router = express.Router();

const { rateLimit } = require("../middleware/rateLimit");

// Guests use the free Gemini quota too: at most 20 questions per IP per hour
const guestLimit = rateLimit({
  max: 20,
  windowMinutes: 60,
  message: "You've reached the limit for guests. Log in or sign up for free to keep chatting.",
});

// Public: no login needed
router.get("/share/:token", getSharedChat); // read-only shared chat
router.get("/attachments/:id", getAttachment); // needs the file's ?key=
router.get("/apps", getApps);
router.get("/models", getModels);
router.post("/guest/stream", guestLimit, createGuestStream); // chat without an account (not saved)

// Everything below needs a logged-in user and works with their own chats
router.use(requireAuth);

// Connect each URL + method to its controller
router.get("/chats", getChats);
router.post("/chats/import", importGuestChat); // the guest chat, after logging in
router.patch("/chats/:id", updateChat); // rename and/or move to a project
router.delete("/chats/:id", deleteChat);
router.post("/chats/:id/regenerate", regenerateAnswer);
router.post("/chats/:id/versions", switchVersion); // "< 2/3 >"
router.post("/chats/:id/share", shareChat); // create or update the link
router.delete("/chats/:id/share", unshareChat);
router.get("/images", getImages);
router.get("/projects", getProjects);
router.post("/projects", createProject);
router.patch("/projects/:id", renameProject);
router.delete("/projects/:id", deleteProject);
router.get("/conversations", getConversations);
router.post("/conversations", createConversation);
router.post("/conversations/stream", createConversationStream); // word by word

module.exports = router;
