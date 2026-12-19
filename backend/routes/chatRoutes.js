const express = require("express");

// Import the controller functions
const {
  createConversationStream,
  deleteChat,
  getApps,
  getModels,
  regenerateAnswer,
  switchVersion,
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

// Create a router (a mini-app for chat-related URLs)
const router = express.Router();

// Connect each URL + method to its controller
router.get("/chats", getChats);
router.patch("/chats/:id", updateChat); // rename and/or move to a project
router.delete("/chats/:id", deleteChat);
router.post("/chats/:id/regenerate", regenerateAnswer);
router.post("/chats/:id/versions", switchVersion); // "< 2/3 >"
router.get("/attachments/:id", getAttachment);
router.get("/images", getImages);
router.get("/apps", getApps);
router.get("/models", getModels);
router.get("/projects", getProjects);
router.post("/projects", createProject);
router.patch("/projects/:id", renameProject);
router.delete("/projects/:id", deleteProject);
router.get("/conversations", getConversations);
router.post("/conversations", createConversation);
router.post("/conversations/stream", createConversationStream); // word by word

module.exports = router;
