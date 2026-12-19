const express = require("express");

// Import the controller functions
const {
  deleteChat,
  getApps,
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
router.get("/attachments/:id", getAttachment);
router.get("/images", getImages);
router.get("/apps", getApps);
router.get("/projects", getProjects);
router.post("/projects", createProject);
router.patch("/projects/:id", renameProject);
router.delete("/projects/:id", deleteProject);
router.get("/conversations", getConversations);
router.post("/conversations", createConversation);

module.exports = router;
